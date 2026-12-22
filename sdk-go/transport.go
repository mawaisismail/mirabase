package mirabase

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync/atomic"
	"time"
)

const (
	defaultTimeout       = 60 * time.Second
	defaultMaxRetries    = 3
	defaultMaxRetryAfter = 60 * time.Second
	backoffBase          = 500 * time.Millisecond
	backoffCap           = 8 * time.Second
	maxErrorBody         = 1 << 20
)

// operation describes one API operation, as the specification declares it.
type operation struct {
	id     string
	method string
	path   string
	// idempotencyKey: the operation takes an Idempotency-Key, so the SDK sends one and may repeat it.
	idempotencyKey bool
}

// request is one logical call before it is sent.
type request struct {
	op          *operation
	pathParams  map[string]string
	query       url.Values
	header      http.Header
	body        []byte
	contentType string
	// repeatable marks an operation safe to repeat although it takes no Idempotency-Key.
	repeatable bool
	// notModifiedOK treats 304 as an answer (conditional reads).
	notModifiedOK bool
}

// RequestOption adjusts one call. Pass it as the last arguments of any method.
type RequestOption func(*requestConfig)

type requestConfig struct {
	timeout        time.Duration
	maxRetries     *int
	header         http.Header
	idempotencyKey string
}

// WithIdempotencyKey replaces the key the SDK generates for a write or for Search, Context, Answer and AnswerStream,
// for a retry that spans processes: the service replays a write, and does not charge a repeated billable read with
// the same key within 24 hours. A call that takes no Idempotency-Key ignores it.
func WithIdempotencyKey(key string) RequestOption {
	return func(c *requestConfig) { c.idempotencyKey = key }
}

// WithRequestTimeout sets the per-attempt timeout of this call.
func WithRequestTimeout(d time.Duration) RequestOption {
	return func(c *requestConfig) { c.timeout = d }
}

// WithRequestMaxRetries sets how many times this call is retried; 0 turns retries off.
func WithRequestMaxRetries(n int) RequestOption {
	return func(c *requestConfig) { c.maxRetries = &n }
}

// WithHeader adds a header to this call, such as `Prefer`. It cannot replace Authorization.
func WithHeader(name, value string) RequestOption {
	return func(c *requestConfig) {
		if c.header == nil {
			c.header = http.Header{}
		}
		c.header.Set(name, value)
	}
}

// response is a finished attempt: the body read in full, or (stream) left open for the caller.
type response struct {
	status int
	header http.Header
	body   []byte
	meta   ResponseMeta
	// stream is the open body of a streamed response; release must be called once.
	stream  io.ReadCloser
	release func()
	// resetIdle restarts the idle timer of a streamed response.
	resetIdle func()
}

type transport struct {
	key           secret
	baseURL       string
	http          *http.Client
	timeout       time.Duration
	maxRetries    int
	maxRetryAfter time.Duration
	userAgent     string
	hook          func(ResponseMeta)
	sleep         func(ctx context.Context, d time.Duration) error
	jitter        func() float64
	streamIdle    time.Duration
	// implicitDefault: baseURL is DefaultBaseURL only because neither WithBaseURL nor MIRABASE_API_URL gave one; a 401
	// then carries implicitDefaultHint.
	implicitDefault bool
	// refused is returned, before anything is sent, by every call that would send a request: set on the client of
	// Client.Space with an unusable id.
	refused error
}

func sleepContext(ctx context.Context, d time.Duration) error {
	if d <= 0 {
		return ctx.Err()
	}
	t := time.NewTimer(d)
	defer t.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-t.C:
		return nil
	}
}

func randomFloat() float64 {
	var b [8]byte
	if _, err := rand.Read(b[:]); err != nil {
		return 0.5
	}
	return float64(binary.BigEndian.Uint64(b[:])>>11) / (1 << 53)
}

// newUUID is a random (version 4) UUID.
func newUUID() string {
	var b [16]byte
	_, _ = rand.Read(b[:])
	b[6] = b[6]&0x0f | 0x40
	b[8] = b[8]&0x3f | 0x80
	h := hex.EncodeToString(b[:])
	return h[0:8] + "-" + h[8:12] + "-" + h[12:16] + "-" + h[16:20] + "-" + h[20:]
}

// backoff is full jitter: a burst of clients that failed together does not come back together.
func (t *transport) backoff(attempt int) time.Duration {
	ceiling := math.Min(float64(backoffCap), float64(backoffBase)*math.Pow(2, float64(attempt)))
	return time.Duration(t.jitter() * ceiling)
}

// isDecimalSeconds matches plain decimal digits with an optional fractional part (\d+(\.\d+)?),
// matching the TypeScript and Python SDKs.
func isDecimalSeconds(s string) bool {
	if s == "" {
		return false
	}
	dot := false
	digitsBefore := false
	digitsAfter := false
	for i := 0; i < len(s); i++ {
		c := s[i]
		if c >= '0' && c <= '9' {
			if dot {
				digitsAfter = true
			} else {
				digitsBefore = true
			}
			continue
		}
		if c == '.' && !dot && digitsBefore {
			dot = true
			continue
		}
		return false
	}
	return digitsBefore && (!dot || digitsAfter)
}

// parseRetryAfter reads seconds or an HTTP date. Absent and unparseable both mean the service said nothing.
func parseRetryAfter(value string, now time.Time) (time.Duration, bool) {
	v := strings.TrimSpace(value)
	if v == "" {
		return 0, false
	}
	if isDecimalSeconds(v) {
		seconds, err := strconv.ParseFloat(v, 64)
		if err != nil {
			if errors.Is(err, strconv.ErrRange) {
				return time.Duration(math.MaxInt64), true
			}
			return 0, false
		}
		ns := seconds * float64(time.Second)
		if math.IsInf(ns, 0) || ns >= float64(math.MaxInt64) {
			return time.Duration(math.MaxInt64), true
		}
		return time.Duration(ns), true
	}
	if at, err := http.ParseTime(v); err == nil {
		d := at.Sub(now)
		if d < 0 {
			d = 0
		}
		return d, true
	}
	return 0, false
}

// encodeComponent escapes like JavaScript's encodeURIComponent, so every SDK sends the same bytes.
func encodeComponent(s string) string {
	var b strings.Builder
	for i := 0; i < len(s); i++ {
		c := s[i]
		if c >= 'A' && c <= 'Z' || c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || strings.IndexByte("-_.!~*'()", c) >= 0 {
			b.WriteByte(c)
			continue
		}
		fmt.Fprintf(&b, "%%%02X", c)
	}
	return b.String()
}

func expandPath(template string, params map[string]string) (string, error) {
	var b strings.Builder
	for {
		open := strings.IndexByte(template, '{')
		if open < 0 {
			b.WriteString(template)
			return b.String(), nil
		}
		end := strings.IndexByte(template[open:], '}')
		if end < 0 {
			b.WriteString(template)
			return b.String(), nil
		}
		name := template[open+1 : open+end]
		value, ok := params[name]
		if !ok || value == "" {
			return "", configError("missing_path_parameter", "Missing path parameter "+name+".", "fix_request")
		}
		b.WriteString(template[:open])
		b.WriteString(encodeComponent(value))
		template = template[open+end+1:]
	}
}

func shouldRetry(e *Error, repeatable bool) bool {
	if e.Retryable != nil && !*e.Retryable {
		return false
	}
	// Prepaid tokens: nothing changes until someone tops up or raises a limit, whatever the body says.
	if e.Status == http.StatusPaymentRequired {
		return false
	}
	if e.Status == 429 {
		return true
	}
	if !repeatable {
		return false
	}
	return e.Status == 0 || e.Status >= 500 || e.Retryable != nil && *e.Retryable
}

// do sends one logical call. The idempotency key is fixed before the first attempt, so a retry after a lost
// response replays the result instead of writing again. With stream set, a successful response is returned with
// its body open and the per-attempt clock stopped at the headers.
func (t *transport) do(ctx context.Context, r *request, opts []RequestOption, stream bool) (*response, error) {
	if t.refused != nil {
		return nil, t.refused
	}
	cfg := requestConfig{}
	for _, o := range opts {
		if o != nil {
			o(&cfg)
		}
	}
	path, err := expandPath(r.op.path, r.pathParams)
	if err != nil {
		return nil, err
	}
	target := t.baseURL + path
	if len(r.query) > 0 {
		target += "?" + r.query.Encode()
	}
	header := http.Header{}
	header.Set("Authorization", "Bearer "+t.key())
	header.Set("User-Agent", t.userAgent)
	if stream {
		header.Set("Accept", "text/event-stream")
	} else {
		header.Set("Accept", "application/json")
	}
	for name, values := range r.header {
		for _, v := range values {
			header.Add(name, v)
		}
	}
	for name, values := range cfg.header {
		if strings.EqualFold(name, "Authorization") {
			continue
		}
		header[http.CanonicalHeaderKey(name)] = values
	}
	if r.body != nil {
		ct := r.contentType
		if ct == "" {
			ct = "application/json"
		}
		header.Set("Content-Type", ct)
	}
	if r.op.idempotencyKey && header.Get("Idempotency-Key") == "" {
		key := cfg.idempotencyKey
		if key == "" {
			key = newUUID()
		}
		header.Set("Idempotency-Key", key)
	}
	repeatable := r.op.method == http.MethodGet || r.op.method == http.MethodHead || r.op.idempotencyKey || r.repeatable
	timeout := t.timeout
	if cfg.timeout > 0 {
		timeout = cfg.timeout
	}
	maxRetries := t.maxRetries
	if cfg.maxRetries != nil {
		maxRetries = *cfg.maxRetries
	}
	for count := 0; ; count++ {
		res, err := t.attempt(ctx, r, target, header, timeout, stream)
		if err == nil {
			return res, nil
		}
		var apiErr *Error
		if !errors.As(err, &apiErr) || count >= maxRetries || !shouldRetry(apiErr, repeatable) {
			return nil, err
		}
		if apiErr.hasRetryAfter && apiErr.RetryAfter > t.maxRetryAfter {
			return nil, err
		}
		delay := t.backoff(count)
		if apiErr.hasRetryAfter {
			delay = apiErr.RetryAfter
		}
		if err := t.sleep(ctx, delay); err != nil {
			return nil, err
		}
	}
}

func (t *transport) attempt(ctx context.Context, r *request, target string, header http.Header, timeout time.Duration, stream bool) (*response, error) {
	attemptCtx, cancel := context.WithCancel(ctx)
	var timedOut atomic.Bool
	timer := time.AfterFunc(timeout, func() {
		timedOut.Store(true)
		cancel()
	})
	finish := func() {
		timer.Stop()
		cancel()
	}
	var body io.Reader
	if r.body != nil {
		body = bytes.NewReader(r.body)
	}
	req, err := http.NewRequestWithContext(attemptCtx, r.op.method, target, body)
	if err != nil {
		finish()
		return nil, configError(CodeInvalidBaseURL, "Could not build the request URL.", "check_base_url")
	}
	req.Header = header.Clone()
	resp, err := t.http.Do(req)
	if err != nil {
		finish()
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		return nil, connectionFailure(target, r.op, timedOut.Load(), timeout, err)
	}
	meta := metaFrom(r.op, resp)
	if t.hook != nil {
		t.hook(meta)
	}
	if resp.StatusCode >= 400 || resp.StatusCode == http.StatusNotModified && !r.notModifiedOK {
		var raw []byte
		if r.op.method != http.MethodHead {
			raw, _ = io.ReadAll(io.LimitReader(resp.Body, maxErrorBody))
			// Drain a little more so the connection goes back to the pool instead of being closed (a retried 429 or 5xx
			// would otherwise pay for a new TCP and TLS handshake).
			_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 64<<10))
		}
		resp.Body.Close()
		finish()
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		e := errorFromBody(resp.StatusCode, raw, r.op, resp.Header)
		if t.implicitDefault && e.Status == http.StatusUnauthorized {
			e.Message += " " + implicitDefaultHint
		}
		return nil, e
	}
	if stream {
		// A streamed answer may outlast any fixed limit, so the clock stops at the headers; an idle timer takes over.
		timer.Stop()
		var idle *time.Timer
		if t.streamIdle > 0 {
			idle = time.AfterFunc(t.streamIdle, func() {
				timedOut.Store(true)
				cancel()
			})
		}
		var released atomic.Bool
		return &response{
			status: resp.StatusCode, header: resp.Header, meta: meta, stream: resp.Body,
			release: func() {
				if released.Swap(true) {
					return
				}
				if idle != nil {
					idle.Stop()
				}
				resp.Body.Close()
				cancel()
			},
			resetIdle: func() {
				if idle != nil {
					idle.Reset(t.streamIdle)
				}
			},
		}, nil
	}
	payload, err := io.ReadAll(resp.Body)
	resp.Body.Close()
	finish()
	if err != nil {
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		return nil, connectionFailure(target, r.op, timedOut.Load(), timeout, err)
	}
	return &response{status: resp.StatusCode, header: resp.Header, body: payload, meta: meta}, nil
}

// connectionFailure says what could not be reached and why, in the caller's terms: origin, method and path.
// The query (which can carry a file path or a presigned signature) is left out.
func connectionFailure(target string, op *operation, timedOut bool, timeout time.Duration, cause error) *Error {
	where, path := target, op.path
	if u, err := url.Parse(target); err == nil {
		where = u.Scheme + "://" + u.Host
		if !strings.HasPrefix(op.path, "<") {
			path = u.Path
		}
	}
	call := op.method + " " + path
	t := true
	e := &Error{Code: CodeConnectionError, Action: "wait_and_retry", Retryable: &t, Operation: op.id, cause: cause}
	if timedOut {
		e.Message = fmt.Sprintf("%s timed out after %s.", call, timeout)
	} else {
		reason := cause.Error()
		var urlErr *url.Error
		if errors.As(cause, &urlErr) {
			reason = urlErr.Err.Error()
		}
		e.Message = fmt.Sprintf("Could not reach %s (%s): %s", where, call, reason)
	}
	return e
}

// call sends a JSON request and decodes a JSON response into out (when out is not nil), returning the meta.
func (t *transport) call(ctx context.Context, r *request, in any, out any, opts []RequestOption) (ResponseMeta, error) {
	if in != nil {
		data, err := json.Marshal(in)
		if err != nil {
			return ResponseMeta{}, configError("invalid_request_body", "The request body could not be encoded: "+err.Error(), "fix_request")
		}
		r.body = data
	}
	res, err := t.do(ctx, r, opts, false)
	if err != nil {
		return ResponseMeta{}, err
	}
	if out != nil && len(res.body) > 0 {
		if err := json.Unmarshal(res.body, out); err != nil {
			f := false
			return res.meta, &Error{Status: res.status, Code: "invalid_response", Message: "The response could not be decoded: " + err.Error(), Retryable: &f, Operation: r.op.id, RequestID: res.meta.RequestID}
		}
	}
	return res.meta, nil
}
