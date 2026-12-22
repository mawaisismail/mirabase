package mirabase

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestAPIKeyFromEnvironmentAndValidation(t *testing.T) {
	t.Setenv("MIRABASE_API_KEY", "  "+testKey+"\n")
	t.Setenv("MIRABASE_API_URL", "")
	c, err := NewClient()
	if err != nil {
		t.Fatal(err)
	}
	if c.t.key() != testKey || c.BaseURL() != DefaultBaseURL {
		t.Fatalf("key not trimmed or base %q", c.BaseURL())
	}
	t.Setenv("MIRABASE_API_KEY", "")
	if _, err := NewClient(); !errors.Is(err, ErrConfig) || !strings.Contains(err.Error(), "MIRABASE_API_KEY") {
		t.Fatalf("missing key: %v", err)
	}
	cases := map[string]string{
		"mb_k3y_one\nmb_k3y_two": "a line break",
		"mb_k3y has space":       "a space",
		"mb_k3y\x01x":            "a control character",
		"mb_k3y_é":               "not ASCII",
	}
	for key, what := range cases {
		_, err := NewClient(WithAPIKey(key), WithBaseURL("https://api.example.test"))
		var apiErr *Error
		if !errors.As(err, &apiErr) || apiErr.Code != CodeInvalidAPIKey || !strings.Contains(apiErr.Message, what) {
			t.Fatalf("%q: %v", key, err)
		}
		if strings.Contains(apiErr.Message, "k3y") {
			t.Fatalf("message echoes the key: %q", apiErr.Message)
		}
	}
}

func TestClientNeverPrintsTheKey(t *testing.T) {
	c, err := NewClient(WithAPIKey(testKey), WithBaseURL("https://api.example.test"))
	if err != nil {
		t.Fatal(err)
	}
	holder := struct {
		Name   string
		Client *Client
	}{"app", c}
	var out bytes.Buffer
	for _, verb := range []string{"%v", "%+v", "%#v", "%s"} {
		fmt.Fprintf(&out, verb+"\n", c)
		fmt.Fprintf(&out, verb+"\n", holder)
		fmt.Fprintf(&out, verb+"\n", *c.t)
	}
	data, _ := json.Marshal(c)
	out.Write(data)
	if strings.Contains(out.String(), testKey) || strings.Contains(out.String(), "0123456789abcdef") {
		t.Fatalf("key leaked:\n%s", out.String())
	}
	if !strings.Contains(c.String(), "[REDACTED]") {
		t.Fatalf("String() = %q", c.String())
	}
}

func TestBaseURLValidation(t *testing.T) {
	ok := map[string]string{
		"https://api.mirabase.io":             "https://api.mirabase.io",
		"https://api.mirabase.io/":            "https://api.mirabase.io",
		"https://gw.example.com/mirabase//":   "https://gw.example.com/mirabase",
		"https://api.mirabase.io/v2":          "https://api.mirabase.io",
		"https://api.mirabase.io/v2/":         "https://api.mirabase.io",
		"https://gw.example.com/mirabase/v2":  "https://gw.example.com/mirabase",
		"https://gw.example.com/v20":          "https://gw.example.com/v20",
		"http://127.0.0.1:4379":               "http://127.0.0.1:4379",
		"http://localhost:4379":               "http://localhost:4379",
		"http://api.localhost":                "http://api.localhost",
		"http://[::1]:4379":                   "http://[::1]:4379",
		"http://10.0.0.5:4379":                "http://10.0.0.5:4379",
		"http://192.168.1.2":                  "http://192.168.1.2",
		"http://mirabase:4379":                "http://mirabase:4379",
		"http://host.docker.internal:4379":    "http://host.docker.internal:4379",
		"http://mb.default.svc.cluster.local": "http://mb.default.svc.cluster.local",
		// Numeric shorthand is rewritten to the address it stands for (see TestNumericHostShorthandReachesLoopback).
		"http://127.1:4379":      "http://127.0.0.1:4379",
		"http://0x7f.1":          "http://127.0.0.1",
		"http://2130706433:4379": "http://127.0.0.1:4379",
		"http://10.1/v2":         "http://10.0.0.1",
		// An IPv6 zone is kept, with and without a port.
		"https://[fd00::1%25en0]:4010": "https://[fd00::1%25en0]:4010",
		"https://[fd00::1%25en0]":      "https://[fd00::1%25en0]",
	}
	for in, want := range ok {
		got, err := usableBaseURL(in, false)
		if err != nil || got != want {
			t.Fatalf("%q -> %q, %v (want %q)", in, got, err, want)
		}
	}
	bad := []string{
		"ftp://api.mirabase.io", "file:///etc/passwd", "api.mirabase.io", "https://", "https://user:pass@api.mirabase.io",
		"https://api.mirabase.io?x=1", "https://api.mirabase.io#frag", "http://api.mirabase.io", "http://8.8.8.8",
		"http://169.254.169.254", "https://169.254.169.254", "http://2852039166", "http://0xa9.0xfe.0xa9.0xfe",
		"http://[fe80::1]", "http://0.0.0.0:4379", "javascript:alert(1)", "https://api.mirabase.io#", "https://api.mirabase.io/#",
		"https://api.mirabase.io?", "https://api.mirabase.io?#",
		// A link-local IPv6 address with a zone ID is still link-local.
		"http://[fe80::1%25en0]", "http://[fe80::1%25en0]:8080/",
	}
	for _, in := range bad {
		if _, err := usableBaseURL(in, false); !errors.Is(err, ErrConfig) {
			t.Fatalf("%q accepted", in)
		}
	}
	if got, err := usableBaseURL("http://api.example.com", true); err != nil || got != "http://api.example.com" {
		t.Fatalf("insecure opt-in: %q %v", got, err)
	}
	if _, err := usableBaseURL("https://169.254.169.254", true); err == nil {
		t.Fatal("link-local accepted with insecure http")
	}
	if _, err := usableBaseURL("https://user@x.test", true); err == nil {
		t.Fatal("credentials accepted with insecure http")
	}
	if _, err := NewClient(WithAPIKey(testKey), WithBaseURL("http://api.example.com")); !errors.Is(err, ErrConfig) {
		t.Fatalf("NewClient accepted plain http: %v", err)
	}
	_, plain := usableBaseURL("http://[fe80::1]", false)
	for _, in := range []string{"http://[fe80::1%25en0]", "http://[fe80::1%25en0]:8080/"} {
		_, err := usableBaseURL(in, false)
		if err == nil || plain == nil || err.Error() != plain.Error() {
			t.Fatalf("%q: %v, want the same refusal as http://[fe80::1]: %v", in, err, plain)
		}
		var mbErr *Error
		if !errors.As(err, &mbErr) || mbErr.Code != CodeInvalidBaseURL {
			t.Fatalf("%q: %v, want code %s", in, err, CodeInvalidBaseURL)
		}
	}
}

// Go's own resolver, the only one in a CGO_ENABLED=0 build, cannot look up `127.1`; the client sends the request to
// the address the shorthand stands for instead.
func TestNumericHostShorthandReachesLoopback(t *testing.T) {
	f := newFakeServer(t)
	f.route("GET", "/v2/spaces/spc_1", jsonReply(200, spaceJSON))
	_, port, err := net.SplitHostPort(strings.TrimPrefix(f.URL, "http://"))
	if err != nil {
		t.Fatal(err)
	}
	prev := net.DefaultResolver.PreferGo
	net.DefaultResolver.PreferGo = true
	defer func() { net.DefaultResolver.PreferGo = prev }()
	c, err := NewClient(WithAPIKey(testKey), WithBaseURL("http://127.1:"+port))
	if err != nil {
		t.Fatal(err)
	}
	if want := "http://127.0.0.1:" + port; c.BaseURL() != want {
		t.Fatalf("BaseURL = %q, want %q", c.BaseURL(), want)
	}
	if _, err := c.Spaces.Get(context.Background(), "spc_1"); err != nil {
		t.Fatalf("request through http://127.1: %v", err)
	}
}

func TestRedirectToAnotherOriginDropsAuthorization(t *testing.T) {
	var sawAuth []string
	other := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		sawAuth = append(sawAuth, r.Header.Get("Authorization"))
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(spaceJSON))
	}))
	defer other.Close()
	f := newFakeServer(t)
	// Same host, other port: Go's own redirect policy keeps the header for this one.
	f.route("GET", "/v2/spaces/spc_1", func(w http.ResponseWriter, r *recorded) {
		w.Header().Set("Location", other.URL+"/v2/spaces/spc_1")
		w.WriteHeader(http.StatusTemporaryRedirect)
	})
	f.route("GET", "/v2/spaces/spc_2", func(w http.ResponseWriter, r *recorded) {
		w.Header().Set("Location", "/v2/spaces/spc_3")
		w.WriteHeader(http.StatusFound)
	})
	f.route("GET", "/v2/spaces/spc_3", jsonReply(200, spaceJSON))
	c, _ := newTestClient(t, f)
	if _, err := c.Spaces.Get(context.Background(), "spc_1"); err != nil {
		t.Fatal(err)
	}
	if len(sawAuth) != 1 || sawAuth[0] != "" {
		t.Fatalf("other origin saw Authorization %q", sawAuth)
	}
	if _, err := c.Spaces.Get(context.Background(), "spc_2"); err != nil {
		t.Fatal(err)
	}
	if got := f.to("GET", "/v2/spaces/spc_3"); len(got) != 1 || got[0].Header.Get("Authorization") != "Bearer "+testKey {
		t.Fatal("same-origin redirect lost the key")
	}
}

func TestCustomHTTPClientIsCopiedNotMutated(t *testing.T) {
	hc := &http.Client{}
	if _, err := NewClient(WithAPIKey(testKey), WithBaseURL("https://api.example.test"), WithHTTPClient(hc)); err != nil {
		t.Fatal(err)
	}
	if hc.CheckRedirect != nil {
		t.Fatal("the caller's client was changed")
	}
}

func TestDefaultSpaceIsLookedUpOnceAndPinnedClientsSkipIt(t *testing.T) {
	f := newFakeServer(t).withDefaultSpace()
	f.route("PUT", "/v2/spaces/spc_default/files", jsonReply(200, `{"entry":{"id":"ent_1"},"version_id":"ver_1","version_created":true}`))
	f.route("PUT", "/v2/spaces/spc_user/files", jsonReply(200, `{"entry":{"id":"ent_2"},"version_id":"ver_2","version_created":true}`))
	c, _ := newTestClient(t, f)
	ctx := context.Background()
	for i := 0; i < 3; i++ {
		if _, err := c.Files.WriteString(ctx, "/a.md", "x", nil); err != nil {
			t.Fatal(err)
		}
	}
	if n := len(f.to("GET", "/v2/spaces/default")); n != 1 {
		t.Fatalf("default looked up %d times", n)
	}
	if _, err := c.Space("spc_user").Files.WriteString(ctx, "/a.md", "x", nil); err != nil {
		t.Fatal(err)
	}
	if n := len(f.to("PUT", "/v2/spaces/spc_user/files")); n != 1 {
		t.Fatal("pinned client wrote elsewhere")
	}
}

func TestNoDefaultSpaceIsSpaceRequired(t *testing.T) {
	f := newFakeServer(t)
	c, _ := newTestClient(t, f)
	_, err := c.Files.WriteString(context.Background(), "/a.md", "x", nil)
	var apiErr *Error
	if !errors.As(err, &apiErr) || apiErr.Code != CodeSpaceRequired {
		t.Fatalf("%v", err)
	}
}

func TestSpaceForEnsuresByExternalID(t *testing.T) {
	f := newFakeServer(t)
	f.route("PUT", "/v2/spaces/ext:user-42", jsonReply(200, strings.Replace(spaceJSON, "spc_default", "spc_u42", 1)))
	f.route("POST", "/v2/retrieval/search", jsonReply(200, `{"data":[],"trace_id":"t","partial":false}`))
	c, _ := newTestClient(t, f)
	user, err := c.SpaceFor(context.Background(), "user-42", &EnsureSpaceParams{Name: "Ada"})
	if err != nil {
		t.Fatal(err)
	}
	put := f.to("PUT", "/v2/spaces/ext:user-42")[0]
	if put.RawURI != "/v2/spaces/ext%3Auser-42" || string(put.Body) != `{"name":"Ada"}` || put.Header.Get("Idempotency-Key") != "" {
		t.Fatalf("ensure sent %q %s", put.RawURI, put.Body)
	}
	if _, err := user.Search(context.Background(), "prefs", nil); err != nil {
		t.Fatal(err)
	}
	if _, err := user.Search(context.Background(), "prefs", &SearchParams{RetrievalParams: RetrievalParams{AllSpaces: true}, IncludeMemory: true}); err != nil {
		t.Fatal(err)
	}
	searches := f.to("POST", "/v2/retrieval/search")
	if string(searches[0].Body) != `{"query":"prefs","space_ids":["spc_u42"]}` {
		t.Fatalf("pinned search body %s", searches[0].Body)
	}
	if string(searches[1].Body) != `{"query":"prefs","include":["memory"]}` {
		t.Fatalf("all-spaces search body %s", searches[1].Body)
	}
	if !strings.Contains(user.String(), "spc_u42") {
		t.Fatal(user.String())
	}
}

func TestConversationAdd(t *testing.T) {
	f := newFakeServer(t)
	f.route("POST", "/v2/spaces/spc_u/ingest", jsonReply(202, `{"entry_id":"ent_c","version_id":"ver_c","job_id":"job_1","knowledge":{"state":"readable"}}`))
	c, _ := newTestClient(t, f, WithSpace("spc_u"))
	receipt, err := c.Conversations.Add(context.Background(), []ConversationMessage{{Role: "user", Content: "I prefer tea"}},
		ConversationAddParams{SessionID: "chat-1", RedactSecrets: Bool(true), WaitSeconds: 5})
	if err != nil || receipt.JobID != "job_1" {
		t.Fatal(err)
	}
	req := f.requests[0]
	if string(req.Body) != `{"kind":"conversation","session_id":"chat-1","messages":[{"role":"user","content":"I prefer tea"}],"redact_secrets":true}` {
		t.Fatalf("body %s", req.Body)
	}
	if req.Header.Get("Prefer") != "wait=5" || req.Header.Get("Idempotency-Key") == "" {
		t.Fatalf("headers %v", req.Header)
	}
	if _, err := c.Conversations.Add(context.Background(), nil, ConversationAddParams{}); !errors.Is(err, ErrConfig) {
		t.Fatal("missing session id accepted")
	}
}

// refusingTransport answers every request with 401 and records where it went, so a test of the hosted default never
// leaves the process.
type refusingTransport struct{ hosts []string }

func (r *refusingTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	r.hosts = append(r.hosts, req.URL.Scheme+"://"+req.URL.Host)
	body := `{"error":{"code":"unauthorized","message":"invalid API key","status":401}}`
	return &http.Response{
		StatusCode: http.StatusUnauthorized, Header: http.Header{"Content-Type": []string{"application/json"}},
		Body: io.NopCloser(strings.NewReader(body)), Request: req,
	}, nil
}

func TestImplicitDefaultURLNamesItselfOn401(t *testing.T) {
	t.Setenv("MIRABASE_API_URL", "")
	rt := &refusingTransport{}
	mb, err := NewClient(WithAPIKey(testKey), WithHTTPClient(&http.Client{Transport: rt}), WithMaxRetries(0))
	if err != nil {
		t.Fatal(err)
	}
	_, err = mb.Whoami(context.Background())
	var e *Error
	if !errors.As(err, &e) || e.Status != 401 {
		t.Fatalf("want a 401 *Error, got %v", err)
	}
	if len(rt.hosts) != 1 || rt.hosts[0] != DefaultBaseURL {
		t.Fatalf("request went to %v", rt.hosts)
	}
	if !strings.Contains(e.Message, "Mirabase Cloud") || !strings.Contains(e.Message, "set MIRABASE_API_URL") {
		t.Fatalf("401 does not say the URL was the default: %q", e.Message)
	}

	for name, opts := range map[string][]Option{
		"explicit": {WithBaseURL(DefaultBaseURL)},
		"env":      nil,
	} {
		if name == "env" {
			t.Setenv("MIRABASE_API_URL", DefaultBaseURL)
		}
		mb, err := NewClient(append(opts, WithAPIKey(testKey), WithHTTPClient(&http.Client{Transport: &refusingTransport{}}), WithMaxRetries(0))...)
		if err != nil {
			t.Fatal(err)
		}
		_, err = mb.Whoami(context.Background())
		if !errors.As(err, &e) || strings.Contains(e.Message, "Mirabase Cloud") {
			t.Fatalf("%s: a URL that was given keeps the server's message, got %v", name, err)
		}
	}
}
