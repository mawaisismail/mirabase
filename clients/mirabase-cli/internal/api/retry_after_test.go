package api

import (
	"context"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// A Retry-After above MaxRetryAfter is not waited out: the error comes back instead, as in the SDKs.
func TestRetryWaitCapsRetryAfter(t *testing.T) {
	huge := []string{"Fri, 31 Dec 9999 23:59:59 GMT", "99999999999999999999", "61"}
	for _, raw := range huge {
		h := http.Header{}
		h.Set("Retry-After", raw)
		err := parseError(response(http.StatusServiceUnavailable, "later", h))
		if wait, ok := RetryWait(err, time.Second); ok {
			t.Errorf("Retry-After %q: waits %v, want the error back", raw, wait)
		}
	}
	h := http.Header{}
	h.Set("Retry-After", "60")
	err := parseError(response(http.StatusServiceUnavailable, "later", h))
	if wait, ok := RetryWait(err, time.Second); !ok || wait != MaxRetryAfter {
		t.Errorf("Retry-After 60: %v %v, want %v true", wait, ok, MaxRetryAfter)
	}
	if wait, ok := RetryWait(err, 2*MaxRetryAfter); !ok || wait != 2*MaxRetryAfter {
		t.Errorf("a longer backoff is kept: %v %v", wait, ok)
	}
	if wait, ok := RetryWait(errors.New("eof"), 300*time.Millisecond); !ok || wait != 300*time.Millisecond {
		t.Errorf("no Retry-After: %v %v, want the backoff", wait, ok)
	}
}

func retryAfterServer(t *testing.T, header string, failures int32) (*httptest.Server, *atomic.Int32) {
	t.Helper()
	var calls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if calls.Add(1) <= failures {
			w.Header().Set("Retry-After", header)
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusServiceUnavailable)
			w.Write([]byte(`{"error":{"code":"unavailable","status":503,"message":"later","request_id":"req_t"}}`))
			return
		}
		w.Write([]byte(`{}`))
	}))
	t.Cleanup(srv.Close)
	return srv, &calls
}

// JSON reads wait at least the Retry-After the server named, not only the fixed backoff.
func TestJSONRetryWaitsRetryAfter(t *testing.T) {
	srv, calls := retryAfterServer(t, "0.8", 1)
	start := time.Now()
	if err := New(srv.URL, "k").json(context.Background(), http.MethodGet, "/v2/x", nil, "", nil, &struct{}{}); err != nil {
		t.Fatal(err)
	}
	if got := time.Since(start); got < 800*time.Millisecond {
		t.Fatalf("retried after %v, want at least the 800ms Retry-After", got)
	}
	if calls.Load() != 2 {
		t.Fatalf("calls = %d, want 2", calls.Load())
	}
}

// A Retry-After above the cap ends the JSON read with the server's error at once.
func TestJSONRetryReturnsAnOverlongRetryAfter(t *testing.T) {
	for _, raw := range []string{"Fri, 31 Dec 9999 23:59:59 GMT", "99999999999999999999"} {
		srv, calls := retryAfterServer(t, raw, 100)
		err := New(srv.URL, "k").json(context.Background(), http.MethodGet, "/v2/x", nil, "", nil, &struct{}{})
		if StatusOf(err) != http.StatusServiceUnavailable {
			t.Fatalf("Retry-After %q: err = %v, want the 503", raw, err)
		}
		if calls.Load() != 1 {
			t.Fatalf("Retry-After %q: calls = %d, want 1", raw, calls.Load())
		}
	}
}

// Numeric shorthand for a loopback address is rewritten to the address itself, so Go's own resolver (the only one in a
// CGO_ENABLED=0 build) does not have to look the name up.
func TestNumericHostShorthandIsRewritten(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Write([]byte(`{}`)) }))
	defer srv.Close()
	_, port, err := net.SplitHostPort(strings.TrimPrefix(srv.URL, "http://"))
	if err != nil {
		t.Fatal(err)
	}
	for _, host := range []string{"127.1", "0x7f.1", "2130706433"} {
		c := New("http://"+host+":"+port+"/", "k")
		if want := "http://127.0.0.1:" + port; c.BaseURL != want {
			t.Fatalf("%s: BaseURL = %q, want %q", host, c.BaseURL, want)
		}
	}
	for _, base := range []string{"https://mirabase.example.com", "http://[::1]:4010", "https://[fd00::1%25en0]:4010", "https://[fd00::1%25en0]", "http://127.0.0.1:4010/api"} {
		if c := New(base, "k"); c.BaseURL != base {
			t.Fatalf("BaseURL = %q, want %q unchanged", c.BaseURL, base)
		}
	}
	// Force the pure Go resolver, as in the release builds, and make a request through the shorthand.
	prev := net.DefaultResolver.PreferGo
	net.DefaultResolver.PreferGo = true
	defer func() { net.DefaultResolver.PreferGo = prev }()
	c := New("http://127.1:"+port, "k")
	if err := c.json(context.Background(), http.MethodGet, "/v2/x", nil, "", nil, &struct{}{}); err != nil {
		t.Fatalf("request through http://127.1: %v", err)
	}
}
