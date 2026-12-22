package mirabase

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"
)

// DefaultBaseURL is the hosted API.
const DefaultBaseURL = "https://api.mirabase.io"

// implicitDefaultHint is added to a 401 when the client fell back to DefaultBaseURL because no base URL was given: a key
// for a self-hosted deployment is refused there, and without it the error reads like a wrong key. The default stays,
// since the hosted service relies on it; a key does not say which deployment issued it, so nothing is refused before.
const implicitDefaultHint = "This request went to " + DefaultBaseURL + " (Mirabase Cloud) because neither WithBaseURL nor MIRABASE_API_URL is set; for a self-hosted deployment, set MIRABASE_API_URL to its address."

// secret returns the API key from a closure, so no printer, encoder or reflection-based logger that walks the
// client (or a struct holding it) can reach the key: fmt prints a func as an address.
type secret func() string

func newSecret(value string) secret { return func() string { return value } }

// Option configures a [Client].
type Option func(*clientConfig)

type clientConfig struct {
	apiKey        *string
	baseURL       *string
	httpClient    *http.Client
	timeout       time.Duration
	maxRetries    *int
	maxRetryAfter *time.Duration
	space         *string
	insecureHTTP  bool
	hook          func(ResponseMeta)
	userAgent     string
	sleep         func(context.Context, time.Duration) error
	jitter        func() float64
	streamIdle    time.Duration
}

// WithAPIKey sets the API key. Defaults to the MIRABASE_API_KEY environment variable.
func WithAPIKey(key string) Option { return func(c *clientConfig) { c.apiKey = &key } }

// WithBaseURL sets the API origin (an optional path prefix is kept). Defaults to MIRABASE_API_URL, then
// [DefaultBaseURL]. https anywhere; http only on hosts that stay private (loopback, private addresses, .localhost,
// .local, .internal, one-label service names); see [WithInsecureHTTP].
func WithBaseURL(u string) Option { return func(c *clientConfig) { c.baseURL = &u } }

// WithHTTPClient sends requests through this client (for proxies, custom TLS or instrumentation). The SDK uses a
// copy whose redirect policy additionally drops the Authorization header whenever a redirect leaves the base
// URL's origin; the client's own Timeout still applies on top of the per-attempt timeout.
func WithHTTPClient(hc *http.Client) Option { return func(c *clientConfig) { c.httpClient = hc } }

// WithTimeout sets the per-attempt timeout. Default 60 seconds. A streamed answer's clock stops at the headers.
func WithTimeout(d time.Duration) Option { return func(c *clientConfig) { c.timeout = d } }

// WithMaxRetries sets how many times a failed call is retried. Default 3; 0 turns retries off. Only calls that
// cannot apply twice are retried (reads, and writes that carry an Idempotency-Key); a 429 is always retried.
func WithMaxRetries(n int) Option { return func(c *clientConfig) { c.maxRetries = &n } }

// WithMaxRetryAfter caps the Retry-After the SDK waits out; a longer one is returned as the error. Default 60s.
func WithMaxRetryAfter(d time.Duration) Option { return func(c *clientConfig) { c.maxRetryAfter = &d } }

// WithSpace pins the client to a Space: calls that address a Space use it, and retrieval and list calls read only
// it unless a call names other Spaces. See also [Client.Space]. An empty or white-space-only spaceID makes
// [NewClient] fail with [CodeInvalidSpaceID]; leave the option out for an unpinned client.
func WithSpace(spaceID string) Option { return func(c *clientConfig) { c.space = &spaceID } }

// WithInsecureHTTP allows a plain-http base URL on a public host name. The API key then crosses the network
// unencrypted: never use it across the internet.
func WithInsecureHTTP() Option { return func(c *clientConfig) { c.insecureHTTP = true } }

// WithResponseHook calls fn with the [ResponseMeta] of every response, including errors and each page of a list:
// the place to meter prepaid tokens or watch the rate-limit bucket. fn must be safe for concurrent use and fast.
func WithResponseHook(fn func(ResponseMeta)) Option { return func(c *clientConfig) { c.hook = fn } }

// WithUserAgent appends a product token, such as `my-agent/1.2`, to the SDK's User-Agent.
func WithUserAgent(token string) Option { return func(c *clientConfig) { c.userAgent = token } }

// Client is the Mirabase Developer API client. It is safe for concurrent use; create one and share it.
type Client struct {
	t        *transport
	pinned   string
	defSpace *defaultSpace

	// Files reads and writes files by path in a Space.
	Files *FilesService
	// Tree lists directories.
	Tree *TreeService
	// Spaces manages Spaces.
	Spaces *SpacesService
	// Entries lists and reads Entries (files, conversations, ingested pages).
	Entries *EntriesService
	// Conversations stores chat history, from which memories are distilled.
	Conversations *ConversationsService
	// Memories reads and governs memories.
	Memories *MemoriesService
	// Keys reads API keys.
	Keys *KeysService
	// Jobs reads processing and tree jobs and waits for them.
	Jobs *JobsService
	// Billing reads the prepaid-token balance and ledger.
	Billing *BillingService
	// Usage reads usage figures and limits.
	Usage *UsageService
}

type defaultSpace struct {
	mu sync.Mutex
	id string
}

// NewClient creates a client. It refuses a missing or malformed API key and an unusable base URL before anything is
// sent; the error is an [*Error] matching [ErrConfig] and never contains the key.
func NewClient(opts ...Option) (*Client, error) {
	cfg := clientConfig{}
	for _, o := range opts {
		if o != nil {
			o(&cfg)
		}
	}
	given := os.Getenv("MIRABASE_API_KEY")
	if cfg.apiKey != nil {
		given = *cfg.apiKey
	}
	key, err := usableAPIKey(given)
	if err != nil {
		return nil, err
	}
	pinned := ""
	if cfg.space != nil {
		if err := usableSpaceID(*cfg.space); err != nil {
			return nil, err
		}
		pinned = *cfg.space
	}
	base := strings.TrimSpace(os.Getenv("MIRABASE_API_URL"))
	implicitDefault := base == "" && cfg.baseURL == nil
	if base == "" {
		base = DefaultBaseURL
	}
	if cfg.baseURL != nil {
		base = *cfg.baseURL
	}
	base, err = usableBaseURL(base, cfg.insecureHTTP)
	if err != nil {
		return nil, err
	}
	t := &transport{
		key:           newSecret(key),
		baseURL:       base,
		timeout:       defaultTimeout,
		maxRetries:    defaultMaxRetries,
		maxRetryAfter: defaultMaxRetryAfter,
		userAgent:     "mirabase-go/" + Version,
		hook:          cfg.hook,
		sleep:         sleepContext,
		jitter:        randomFloat,
		streamIdle:    answerStreamIdle,

		implicitDefault: implicitDefault,
	}
	if cfg.timeout > 0 {
		t.timeout = cfg.timeout
	}
	if cfg.maxRetries != nil && *cfg.maxRetries >= 0 {
		t.maxRetries = *cfg.maxRetries
	}
	if cfg.maxRetryAfter != nil {
		t.maxRetryAfter = *cfg.maxRetryAfter
	}
	if cfg.userAgent != "" {
		t.userAgent += " " + cfg.userAgent
	}
	if cfg.sleep != nil {
		t.sleep = cfg.sleep
	}
	if cfg.jitter != nil {
		t.jitter = cfg.jitter
	}
	if cfg.streamIdle != 0 {
		t.streamIdle = cfg.streamIdle
	}
	t.http = redirectSafe(cfg.httpClient)
	return newClient(t, pinned, &defaultSpace{}), nil
}

func newClient(t *transport, pinned string, def *defaultSpace) *Client {
	c := &Client{t: t, pinned: pinned, defSpace: def}
	c.Files = &FilesService{c: c}
	c.Tree = &TreeService{c: c}
	c.Spaces = &SpacesService{c: c}
	c.Entries = &EntriesService{c: c}
	c.Conversations = &ConversationsService{c: c}
	c.Memories = &MemoriesService{c: c}
	c.Keys = &KeysService{c: c}
	c.Jobs = &JobsService{c: c}
	c.Billing = &BillingService{c: c}
	c.Usage = &UsageService{c: c}
	return c
}

// String describes the client without its key.
func (c *Client) String() string {
	if c == nil {
		return "mirabase.Client(nil)"
	}
	s := "mirabase.Client{baseURL: " + c.t.baseURL + ", apiKey: [REDACTED]"
	if c.pinned != "" {
		s += ", space: " + c.pinned
	}
	return s + "}"
}

// GoString is String, so %#v never prints the key either.
func (c *Client) GoString() string { return c.String() }

// Format prints String for every verb, so %+v and %#v of the client never reach its fields.
func (c *Client) Format(f fmt.State, _ rune) { _, _ = f.Write([]byte(c.String())) }

// BaseURL is the API origin this client sends to.
func (c *Client) BaseURL() string { return c.t.baseURL }

// Space returns a client pinned to one Space, sharing this client's connection and settings. Its search, context,
// answer and list calls read that Space only unless a call names other Spaces. An empty or white-space-only spaceID
// returns a client that sends nothing: a call that would send a request returns [CodeInvalidSpaceID] instead.
func (c *Client) Space(spaceID string) *Client {
	t := c.t
	if err := usableSpaceID(spaceID); err != nil || t.refused != nil {
		// A copy, so the refusal stays with this client and a valid id pins a client that works again.
		copied := *t
		copied.refused = err
		t = &copied
	}
	if t.refused != nil {
		return newClient(t, "", c.defSpace)
	}
	return newClient(t, spaceID, c.defSpace)
}

// SpaceFor returns a client pinned to the Space that carries your own id for it (such as your user id), creating
// the Space when there is none. params may be nil; its Name and Description are used only on creation.
func (c *Client) SpaceFor(ctx context.Context, externalID string, params *EnsureSpaceParams, opts ...RequestOption) (*Client, error) {
	space, err := c.Spaces.Ensure(ctx, externalID, params, opts...)
	if err != nil {
		return nil, err
	}
	return c.Space(space.ID), nil
}

// SpaceID is the Space a call that names none is made in: the pinned one, else the default Space (looked up once).
func (c *Client) SpaceID(ctx context.Context) (string, error) { return c.spaceID(ctx, "") }

func (c *Client) spaceID(ctx context.Context, override string) (string, error) {
	// The client of Space with an unusable id: refused even when the default Space is already known.
	if c.t.refused != nil {
		return "", c.t.refused
	}
	if override != "" {
		// A call's Space field is a string, so "" can only mean "not given"; white space alone is a mistake.
		if err := usableSpaceID(override); err != nil {
			return "", err
		}
		return override, nil
	}
	if c.pinned != "" {
		return c.pinned, nil
	}
	d := c.defSpace
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.id != "" {
		return d.id, nil
	}
	// One request: the service resolves `default`, and a key narrowed to one Space gets that Space.
	space, err := c.Spaces.Get(ctx, "default")
	if err != nil {
		if errors.Is(err, ErrNotFound) {
			return "", configError(CodeSpaceRequired, "This key has no default Space. Name one with WithSpace or Client.Space.", "pass_space")
		}
		return "", err
	}
	d.id = space.ID
	return d.id, nil
}

// usableSpaceID refuses a Space id that is empty or only white space, as the TypeScript and Python SDKs do.
func usableSpaceID(spaceID string) error {
	if strings.TrimSpace(spaceID) == "" {
		return configError(CodeInvalidSpaceID, "The Space id must be a non-empty string.", "fix_request")
	}
	return nil
}

// Whoami describes the key the client uses: its tenant, principal and effective capabilities.
func (c *Client) Whoami(ctx context.Context, opts ...RequestOption) (*Whoami, error) {
	out := &Whoami{}
	meta, err := c.t.call(ctx, &request{op: opWhoami}, nil, out, opts)
	if err != nil {
		return nil, err
	}
	out.Meta = meta
	return out, nil
}

// usableAPIKey trims HTTP white space at the ends (a key read from a file usually ends in a line break) and
// refuses any character left that is not printable ASCII. The message says what kind of character and where, never
// the character or the key.
func usableAPIKey(given string) (string, error) {
	key := strings.Trim(given, " \t\r\n")
	if key == "" {
		return "", configError(CodeMissingAPIKey, "No API key. Pass WithAPIKey or set MIRABASE_API_KEY.", "check_api_key")
	}
	for i := 0; i < len(key); i++ {
		c := key[i]
		if c >= 0x21 && c <= 0x7e {
			continue
		}
		what := "a character that is not ASCII"
		switch {
		case c == '\n' || c == '\r':
			what = "a line break"
		case c == ' ' || c == '\t':
			what = "a space"
		case c < 0x20 || c == 0x7f:
			what = "a control character"
		}
		return "", configError(CodeInvalidAPIKey, fmt.Sprintf(
			"The API key has %s in it (at byte %d of %d), so it cannot be sent. A key is one line of letters, digits "+
				"and punctuation; this usually comes from reading it from a file or a secret that holds more than the key.",
			what, i+1, len(key)), "check_api_key")
	}
	return key, nil
}

// usableBaseURL accepts an http(s) origin with an optional path prefix, without credentials, query or fragment, the
// same rules as the TypeScript and Python SDKs: plain http only on hosts that stay private (loopback, private
// addresses, .localhost, .local, .internal and one-label service names) unless insecure is set, and never a
// link-local or unspecified address (cloud metadata services). The message never repeats the URL.
func usableBaseURL(raw string, insecure bool) (string, error) {
	invalid := func(why string) error {
		return configError(CodeInvalidBaseURL, "The base URL "+why+".", "check_base_url")
	}
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil {
		return "", invalid("is not a URL")
	}
	if u.Scheme != "https" && u.Scheme != "http" {
		return "", invalid("must start with https://")
	}
	if u.Host == "" || u.Hostname() == "" {
		return "", invalid("has no host")
	}
	if u.User != nil {
		return "", invalid("must not contain a user name or password")
	}
	if u.RawQuery != "" || u.ForceQuery || strings.Contains(raw, "#") {
		return "", invalid("must not have a query or a fragment")
	}
	host := strings.ToLower(strings.TrimSuffix(u.Hostname(), "."))
	if ip := literalIP(host); ip != nil && (ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsUnspecified()) {
		return "", invalid("points at a link-local or unspecified address")
	}
	if u.Scheme == "http" && !insecure && !privateHost(host) {
		return "", invalid("uses plain http on a public host, which would send the API key unencrypted; use https, or WithInsecureHTTP inside a private network")
	}
	// Numeric shorthand (127.1, 0x7f.1, 2130706433) is sent as the address it stands for: Go's own resolver, the
	// only one in a CGO_ENABLED=0 build, cannot look these names up.
	hostport := u.Host
	if !strings.Contains(u.Hostname(), ":") && net.ParseIP(u.Hostname()) == nil {
		if ip := literalIP(host); ip != nil {
			hostport = ip.String()
			if port := u.Port(); port != "" {
				hostport = net.JoinHostPort(hostport, port)
			}
		}
	}
	// Every operation path starts with /v2: an address copied with it (https://api.mirabase.io/v2) would send
	// /v2/v2/... and get a bare 404, so the API's own prefix is dropped.
	// url.URL escapes the % of an IPv6 zone again; u.Host holds it decoded.
	return (&url.URL{Scheme: u.Scheme, Host: hostport}).String() + strings.TrimRight(strings.TrimSuffix(strings.TrimRight(u.EscapedPath(), "/"), "/v2"), "/"), nil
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

var privateV4 = []*net.IPNet{
	mustCIDR("127.0.0.0/8"), mustCIDR("10.0.0.0/8"), mustCIDR("172.16.0.0/12"), mustCIDR("192.168.0.0/16"),
}

func mustCIDR(text string) *net.IPNet {
	_, network, err := net.ParseCIDR(text)
	if err != nil {
		panic(err)
	}
	return network
}

// privateHost reports whether plain http to host stays on the machine or a private network.
func privateHost(host string) bool {
	if ip := literalIP(host); ip != nil {
		if v4 := ip.To4(); v4 != nil {
			for _, network := range privateV4 {
				if network.Contains(v4) {
					return true
				}
			}
			return false
		}
		return ip.IsLoopback() || (len(ip) == net.IPv6len && ip[0]&0xfe == 0xfc)
	}
	if host == "localhost" || strings.HasSuffix(host, ".localhost") || strings.HasSuffix(host, ".local") ||
		strings.HasSuffix(host, ".internal") {
		return true
	}
	// One label, such as a service name on a container network (`http://mirabase:4379`).
	return !strings.Contains(host, ".")
}

var (
	sharedTransportOnce sync.Once
	sharedHTTPTransport *http.Transport
)

// sharedTransport is the connection pool of clients built without WithHTTPClient: one per process, so clients share
// warm connections. Go's default keeps only 2 idle connections per host, so an agent running a few calls at once
// opened a new TCP and TLS connection (over a second from far away) for most of them; this keeps 16 for 90 seconds.
func sharedTransport() *http.Transport {
	sharedTransportOnce.Do(func() {
		tr := http.DefaultTransport.(*http.Transport).Clone()
		tr.MaxIdleConns = 64
		tr.MaxIdleConnsPerHost = 16
		tr.IdleConnTimeout = 90 * time.Second
		sharedHTTPTransport = tr
	})
	return sharedHTTPTransport
}

// redirectSafe copies the given client (or a fresh one) and wraps its redirect policy: whenever a redirect leaves
// the origin of the original request (scheme, host or port), the Authorization header is dropped. Go's own policy
// only compares host names, so a redirect to another port on the same host would otherwise keep the key.
func redirectSafe(hc *http.Client) *http.Client {
	copied := &http.Client{Transport: sharedTransport()}
	if hc != nil {
		*copied = *hc
	}
	previous := copied.CheckRedirect
	copied.CheckRedirect = func(req *http.Request, via []*http.Request) error {
		if len(via) > 0 && !sameOrigin(req.URL, via[0].URL) {
			req.Header.Del("Authorization")
		}
		if previous != nil {
			return previous(req, via)
		}
		if len(via) >= 10 {
			return errors.New("stopped after 10 redirects")
		}
		return nil
	}
	return copied
}

func sameOrigin(a, b *url.URL) bool {
	return strings.EqualFold(a.Scheme, b.Scheme) && strings.EqualFold(a.Hostname(), b.Hostname()) && portOf(a) == portOf(b)
}

func portOf(u *url.URL) string {
	if p := u.Port(); p != "" {
		return p
	}
	if strings.EqualFold(u.Scheme, "https") {
		return "443"
	}
	return "80"
}
