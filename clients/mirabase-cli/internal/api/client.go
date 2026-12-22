// Package api is a narrow client for /v2 that covers only the endpoints the CLI uses. The data types are generated from
// the OpenAPI document by scripts/gen-api-types.mjs (types_gen.go). The request methods are hand-written because
// retries, streaming and multipart upload are the CLI's own behaviour.
package api

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/mirabase/mirabase/clients/mirabase-cli/internal/logx"
)

// DefaultBaseURL is the default API URL; MIRABASE_API_URL overrides it.
const DefaultBaseURL = "https://api.mirabase.io"

// ImplicitDefaultHint is added to a 401 when the CLI used DefaultBaseURL because MIRABASE_API_URL is not set: a key for
// a self-hosted deployment is refused there, and without it the error reads like a wrong key. The default stays (the
// hosted service relies on it); a key does not say which deployment issued it, so nothing is refused before sending.
const ImplicitDefaultHint = "This request went to " + DefaultBaseURL + " (Mirabase Cloud) because MIRABASE_API_URL is not set; for a self-hosted deployment, set MIRABASE_API_URL to its address."

// Version is the CLI version sent in User-Agent; main sets it from the release build's version.
var Version = "dev"

// Client sends requests. The API key lives only in this struct and in the Authorization header.
type Client struct {
	BaseURL string
	// implicitDefault: BaseURL is DefaultBaseURL and MIRABASE_API_URL is unset; a 401 then carries ImplicitDefaultHint.
	implicitDefault bool
	key             string
	http            *http.Client
	// bare is used for presigned URLs: they are not Mirabase hosts and must never receive the API key.
	bare *http.Client
}

// FromEnv builds a Client from the API key and URL in the environment.
func FromEnv() (*Client, error) {
	key := EnvAPIKey()
	if key == "" {
		return nil, errors.New("MIRABASE_API_KEY is not set: export a key (Mirabase Cloud: https://console.mirabase.io; self-hosted: POST /v2/api-keys, see docs/mcp.md)")
	}
	base := EnvBaseURL()
	if base == "" {
		base = DefaultBaseURL
	}
	if err := checkBaseURL(base); err != nil {
		return nil, err
	}
	return New(base, key), nil
}

// EnvAPIKey returns MIRABASE_API_KEY without the white space at its ends: a key pasted or read from a file usually
// ends in a line break. It trims the same characters as the Go SDK.
func EnvAPIKey() string {
	return strings.Trim(os.Getenv("MIRABASE_API_KEY"), " \t\r\n")
}

// EnvBaseURL returns MIRABASE_API_URL without the white space at its ends, as the Go SDK reads it.
func EnvBaseURL() string {
	return strings.TrimSpace(os.Getenv("MIRABASE_API_URL"))
}

// checkBaseURL refuses an address that would send the key where it can be read: the rule of the SDKs. https anywhere;
// plain http only on hosts that stay private (loopback, private addresses, .localhost, .local, .internal and one-label
// service names); never a query, fragment, link-local, or unspecified address. The message never repeats the URL, which
// may hold a secret.
func checkBaseURL(raw string) error {
	invalid := func(why string) error {
		return errors.New("MIRABASE_API_URL " + why)
	}
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || u.Hostname() == "" {
		return invalid("is not an address such as https://mirabase.example.com or http://127.0.0.1:4010")
	}
	if u.Scheme != "https" && u.Scheme != "http" {
		return invalid("must start with https:// or http://")
	}
	if u.User != nil {
		return invalid("must not contain a user name or password; the key goes in MIRABASE_API_KEY")
	}
	if u.RawQuery != "" || u.ForceQuery || strings.Contains(raw, "#") {
		return invalid("must not contain a query or fragment")
	}
	host := strings.ToLower(strings.TrimSuffix(u.Hostname(), "."))
	if ip := literalIP(host); ip != nil && (ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsUnspecified()) {
		return invalid("points at a link-local or unspecified address")
	}
	if u.Scheme == "http" && !privateHost(host) {
		return invalid("uses plain http on a public host, which would send the API key and your files unencrypted; use https")
	}
	return nil
}

// literalIP parses an IP literal, including the forms the system resolver reads as IPv4 without a lookup
// (`2852039166`, `0xa9.0xfe.0xa9.0xfe`). Nil for a host name. A zone ID on an IPv6 literal (`fe80::1%en0`) is
// dropped first, since net.ParseIP does not read one and the address would otherwise skip the checks below.
func literalIP(host string) net.IP {
	if i := strings.IndexByte(host, '%'); i >= 0 && strings.Contains(host, ":") {
		host = host[:i]
	}
	if ip := net.ParseIP(host); ip != nil {
		return ip
	}
	parts := strings.Split(host, ".")
	if len(parts) > 4 {
		return nil
	}
	values := make([]uint64, len(parts))
	for i, part := range parts {
		base := 10
		digits := part
		switch {
		case strings.HasPrefix(part, "0x") || strings.HasPrefix(part, "0X"):
			base, digits = 16, part[2:]
		case len(part) > 1 && part[0] == '0':
			base, digits = 8, part[1:]
		}
		if digits == "" && base != 8 {
			return nil
		}
		if digits == "" {
			digits = "0"
		}
		value, err := strconv.ParseUint(digits, base, 32)
		if err != nil {
			return nil
		}
		values[i] = value
	}
	// a, a.b (b is 24 bits), a.b.c (c is 16 bits), a.b.c.d: inet_aton's forms.
	var n uint64
	last := len(values) - 1
	for i, value := range values[:last] {
		if value > 255 {
			return nil
		}
		n |= value << (24 - 8*uint(i))
	}
	if values[last] >= 1<<(8*uint(4-last)) {
		return nil
	}
	n |= values[last]
	return net.IPv4(byte(n>>24), byte(n>>16), byte(n>>8), byte(n))
}

// literalHostBase rewrites a numeric shorthand host (`127.1`, `0x7f.1`, `2130706433`) to the address it stands for.
// The release binaries are built without cgo, and Go's own resolver does not read these forms, so the original name
// fails with "no such host". Host names and ordinary IP literals are left as they are.
func literalHostBase(base string) string {
	u, err := url.Parse(base)
	if err != nil {
		return base
	}
	host := u.Hostname()
	// Only IPv4 has shorthand. An IPv6 literal stays as written: with a zone, net.ParseIP does not read it.
	if strings.Contains(host, ":") || net.ParseIP(host) != nil {
		return base
	}
	ip := literalIP(strings.ToLower(strings.TrimSuffix(host, ".")))
	if ip == nil {
		return base
	}
	if port := u.Port(); port != "" {
		u.Host = net.JoinHostPort(ip.String(), port)
	} else {
		u.Host = ip.String()
	}
	return u.String()
}

// privateHost reports whether plain http to host stays on this machine or a private network.
func privateHost(host string) bool {
	if ip := literalIP(host); ip != nil {
		return ip.IsLoopback() || ip.IsPrivate()
	}
	if strings.ContainsAny(host, ":%") {
		return false
	}
	if host == "localhost" || strings.HasSuffix(host, ".localhost") || strings.HasSuffix(host, ".local") ||
		strings.HasSuffix(host, ".internal") {
		return true
	}
	// One label, such as a service name on a container network (`http://mirabase:4010`).
	return !strings.Contains(host, ".")
}

// New builds a Client.
func New(base, key string) *Client {
	logx.AddSecret(key)
	tr := http.DefaultTransport.(*http.Transport).Clone()
	tr.MaxIdleConnsPerHost = 16
	// A long poll lasts at most 30 seconds. A hung server must be disconnected and retried, or the upload queue stalls
	// forever.
	tr.ResponseHeaderTimeout = 60 * time.Second
	base = literalHostBase(strings.TrimRight(base, "/"))
	return &Client{
		BaseURL:         base,
		implicitDefault: base == DefaultBaseURL && strings.TrimSpace(os.Getenv("MIRABASE_API_URL")) == "",
		key:             key,
		http:            &http.Client{Transport: tr},
		bare:            &http.Client{Transport: tr},
	}
}

// Error is the API error envelope.
type Error struct {
	Status           int    `json:"status"`
	Code             string `json:"code"`
	Message          string `json:"message"`
	RequestID        string `json:"request_id"`
	Retryable        bool   `json:"retryable"`
	CurrentVersionID string `json:"current_version_id"`
	RetryAfter       time.Duration
	Raw              json.RawMessage
}

func (e *Error) Error() string {
	// A response that did not come from the API (a proxy's plain-text error page) carries no request id.
	if e.RequestID == "" {
		return fmt.Sprintf("%d %s: %s", e.Status, e.Code, e.Message)
	}
	return fmt.Sprintf("%d %s: %s (request %s)", e.Status, e.Code, e.Message, e.RequestID)
}

// StatusOf returns the HTTP status of err, or 0 when it is not an API error.
func StatusOf(err error) int {
	var e *Error
	if errors.As(err, &e) {
		return e.Status
	}
	return 0
}

// CodeOf returns the API error code of err.
func CodeOf(err error) string {
	var e *Error
	if errors.As(err, &e) {
		return e.Code
	}
	return ""
}

// Retryable reports whether the failure is worth retrying after a wait.
func Retryable(err error) bool {
	if err == nil || errors.Is(err, context.Canceled) {
		return false
	}
	var e *Error
	if errors.As(err, &e) {
		switch {
		case e.Code == "quota_exceeded":
			return false
		case e.Status == 408, e.Status == 429, e.Status >= 500:
			return true
		case e.Code == "space_busy":
			return true
		}
		return e.Retryable
	}
	// Dropped connections, DNS failures and EOF end up here: anything that is not an API error is treated as a network
	// problem.
	return true
}

// RetryAfterOf returns the wait the server asked for.
func RetryAfterOf(err error) time.Duration {
	var e *Error
	if errors.As(err, &e) {
		return e.RetryAfter
	}
	return 0
}

// MaxRetryAfter is the longest Retry-After the CLI waits out, the SDKs' default. A server that asks for longer gets its
// error returned instead of a sleep that could last until the command is cancelled.
const MaxRetryAfter = 60 * time.Second

// RetryWait is how long to wait before trying err again: the server's Retry-After when it is longer than backoff, else
// backoff. ok is false when the server asked for more than MaxRetryAfter; the caller then returns err.
func RetryWait(err error, backoff time.Duration) (wait time.Duration, ok bool) {
	ra := RetryAfterOf(err)
	if ra > MaxRetryAfter {
		return 0, false
	}
	return max(ra, backoff), true
}

type reqOpts struct {
	query   url.Values
	headers map[string]string
	body    io.Reader
	size    int64
	ctype   string
}

func (c *Client) do(ctx context.Context, method, p string, o reqOpts) (*http.Response, error) {
	u := c.BaseURL + p
	if len(o.query) > 0 {
		u += "?" + o.query.Encode()
	}
	req, err := http.NewRequestWithContext(ctx, method, u, o.body)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+c.key)
	req.Header.Set("User-Agent", "mirabase-cli/"+Version)
	if o.ctype != "" {
		req.Header.Set("Content-Type", o.ctype)
	}
	if o.body != nil {
		req.ContentLength = o.size
	}
	for k, v := range o.headers {
		if v != "" {
			req.Header.Set(k, v)
		}
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return nil, scrub(err)
	}
	if resp.StatusCode >= 400 {
		defer resp.Body.Close()
		err := parseError(resp)
		var e *Error
		if c.implicitDefault && resp.StatusCode == http.StatusUnauthorized && errors.As(err, &e) {
			e.Message += " " + ImplicitDefaultHint
		}
		return nil, err
	}
	return resp, nil
}

// scrub removes the full URL from a url.Error: the query string contains the user's paths.
func scrub(err error) error {
	var ue *url.Error
	if errors.As(err, &ue) {
		return fmt.Errorf("%s: %w", strings.ToLower(ue.Op), ue.Err)
	}
	return err
}

func parseError(resp *http.Response) error {
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 64<<10))
	var env struct {
		Error Error `json:"error"`
	}
	e := &env.Error
	if json.Unmarshal(body, &env) != nil || e.Code == "" {
		e.Code = "http_error"
		e.Message = http.StatusText(resp.StatusCode)
	}
	e.Status = resp.StatusCode
	if ra := resp.Header.Get("Retry-After"); ra != "" {
		e.RetryAfter = parseRetryAfter(ra, time.Now())
	}
	e.Raw = body
	return e
}

// parseRetryAfter parses an RFC 9110 Retry-After value (non-negative decimal seconds such as "5" or "1.5",
// or an HTTP-date). Overflowing durations saturate at math.MaxInt64, matching sdk-go; negative, malformed,
// and past-date values return 0 so callers fall back to their normal backoff.
func parseRetryAfter(raw string, now time.Time) time.Duration {
	s := strings.TrimSpace(raw)
	if s == "" {
		return 0
	}
	if isDecimalSeconds(s) {
		seconds, err := strconv.ParseFloat(s, 64)
		if err != nil {
			if errors.Is(err, strconv.ErrRange) {
				return time.Duration(math.MaxInt64)
			}
			return 0
		}
		ns := seconds * float64(time.Second)
		if math.IsInf(ns, 0) || ns >= float64(math.MaxInt64) {
			return time.Duration(math.MaxInt64)
		}
		return time.Duration(ns)
	}
	if at, err := http.ParseTime(s); err == nil {
		if wait := at.Sub(now); wait > 0 {
			return wait
		}
	}
	return 0
}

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

func (c *Client) json(ctx context.Context, method, p string, q url.Values, idem string, in, out any) error {
	o := reqOpts{query: q}
	var payload []byte
	if in != nil {
		b, err := json.Marshal(in)
		if err != nil {
			return err
		}
		payload = b
		o.size = int64(len(b))
		o.ctype = "application/json"
	}
	if idem != "" {
		o.headers = map[string]string{"Idempotency-Key": idem}
	}
	var last error
	// Read requests are retried here a few times. Writes are tried once (the upload journal replays them), except when
	// the connection could not be opened: then nothing was sent, and trying again is safe for any method.
	const tries = 3
	for i := range tries {
		if i > 0 {
			wait, ok := RetryWait(last, time.Duration(i)*300*time.Millisecond)
			if !ok {
				return last
			}
			select {
			case <-ctx.Done():
				return ctx.Err()
			case <-time.After(wait):
			}
		}
		if payload != nil {
			o.body = bytes.NewReader(payload)
		}
		resp, err := c.do(ctx, method, p, o)
		if err != nil {
			last = err
			if !Retryable(err) || (method != http.MethodGet && !notSent(err)) {
				return err
			}
			continue
		}
		defer resp.Body.Close()
		if out == nil {
			io.Copy(io.Discard, resp.Body)
			return nil
		}
		return json.NewDecoder(resp.Body).Decode(out)
	}
	return last
}

// notSent reports whether err happened while opening the connection, before any of the request was sent.
func notSent(err error) bool {
	var op *net.OpError
	return errors.As(err, &op) && op.Op == "dial"
}

func spacePath(space string) string { return "/v2/spaces/" + url.PathEscape(space) }

func branchPath(space, branch string) string {
	return spacePath(space) + "/branches/" + url.PathEscape(branch)
}

func branchQuery(branch string) url.Values {
	q := url.Values{}
	if branch != "" {
		q.Set("branch", branch)
	}
	return q
}
