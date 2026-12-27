# Mirabase Go SDK

The Go client for the Mirabase Developer API, one API for files, knowledge and memory: versioned files, search, the
context compiler, cited answers and memories that cite their source. Standard library only, Go 1.23 or newer.

## Install

```sh
go get github.com/mirabase/mirabase/sdk-go@v0.12.0
```

The module lives in a subdirectory of the repository, so Go resolves that version from a tag with the prefix `sdk-go/`
(sdk-go/v0.12.0), not from the repository's `v*` tags.

On `main`, this README can describe functions that no release has yet: the [changelog](CHANGELOG.md) lists them under
"Unreleased". [pkg.go.dev](https://pkg.go.dev/github.com/mirabase/mirabase/sdk-go) shows what each version has.

From a checkout, in the directory of your own module (the one with your `go.mod`; `go mod init <name>` creates
one):

```sh
go mod edit -require=github.com/mirabase/mirabase/sdk-go@v0.12.0 \
            -replace=github.com/mirabase/mirabase/sdk-go=/path/to/checkout/sdk-go
```

## Quickstart

```go
package main

import (
	"context"
	"fmt"
	"log"

	mirabase "github.com/mirabase/mirabase/sdk-go"
)

func main() {
	ctx := context.Background()
	mb, err := mirabase.NewClient() // reads MIRABASE_API_KEY (and MIRABASE_API_URL when set)
	if err != nil {
		log.Fatal(err)
	}

	if _, err := mb.Files.WriteString(ctx, "/notes/plan.md", "# Plan\n\nWe ship on Friday.\n",
		&mirabase.FileWriteParams{WaitSeconds: 10}); err != nil {
		log.Fatal(err)
	}

	answer, err := mb.Answer(ctx, "When do we ship?", nil)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(answer.Answer) // "We ship on Friday [c1]."
	for _, c := range answer.Citations {
		fmt.Println(c.CitationID, c.Path, c.VersionID)
	}
}
```

`Answer` and `AnswerStream` need an LLM on the server: a local stack without one returns 503 `answer_not_configured`
(use `mb.Search` there, or see [Configuration](../docs/configuration.md#models)).

Three results are easy to misread. A memory made with `Memories.Create` is not in `Search` unless the params set
`IncludeMemory` (`Memories.List` with `Q` matches memory text literally). A write can be searchable before it is
indexed: it is then matched by words only, and a file over 64 KiB is not found yet, so check the processing state before you trust a search
right after a write. And `Answer` returns without an error and with `Status == "abstained"` when it has no answer, for
example `Reason == "deadline_exceeded"` after 20 seconds on a slow local model: read `Status` every time. A server you
run gets more time with `MIRABASE_DEVELOPER_ANSWER_DEADLINE_MS` ([API, what a search returns](../docs/api.md#what-a-search-returns-and-what-an-answer-can-be)).

A search can answer with the memory statements its hits stand for instead of the passages, at a fraction of the
tokens, and `Context` and `Answer` take a weight from 0 to 1 per source (0 turns a source off):

```go
res, err := mb.Search(ctx, "who owns the checklist", &mirabase.SearchParams{Output: "memories"})
if err != nil {
	return err
}
for _, m := range res.Memories {
	fmt.Println(m.Text, "from", m.Path)
}
pack, err := mb.Context(ctx, "plan the launch", &mirabase.ContextParams{
	Weights: &mirabase.ContextWeights{Memory: mirabase.Float(0.8), Changes: mirabase.Float(0)},
})
```

A complete program is in [examples/quickstart](examples/quickstart/main.go). Run it from this directory with
`MIRABASE_API_KEY` set (and `MIRABASE_API_URL` for a local or self-hosted server): `go run ./examples/quickstart`.

## Short path

Store and recall memory in one line each, with the same defaults as `remember`, `recall` and
`forget` in the TypeScript and Python SDKs. Each is one request to an operation that also has a full method; reach for
that one when you need an option these leave out. Not ported yet: the TypeScript and Python options that wait until a
remembered sentence is searchable, and that wait for memories after a batch of messages.

```go
// One sentence is one memory (kind "decision" unless RememberParams.Kind says otherwise) in the client's Space.
m, err := mb.Remember(ctx, "Ada prefers short answers.", nil)

// Chat messages are one conversation batch, with credentials redacted; a session id is made when none is given.
_, err = mb.RememberMessages(ctx, []mirabase.ConversationMessage{
	{Role: "user", Content: "We ship on Friday."},
	{Role: "assistant", Content: "Noted."},
}, &mirabase.RememberMessagesParams{SessionID: "chat-42"})

// One compact context request (a 2,500-token budget unless RecallParams.BudgetTokens is set; the query is cut to
// its last 1,000 characters). Text is ready for a system prompt and is "" when nothing was found.
recalled, err := mb.Recall(ctx, "When do we ship?", nil)
fmt.Println(recalled.Text)       // <mirabase_context> ... </mirabase_context>
fmt.Println(recalled.Citations)  // the sources it cites as [c1], [c2]

_, err = mb.Forget(ctx, m.ID)
```

| Method | Full method |
| --- | --- |
| `Remember` | `Memories.Create` |
| `RememberMessages` | `Conversations.Add` |
| `Recall` | `Context` with `Render: "compact"` |
| `Forget` | `Memories.Forget` |

`Recall` writes every `<` of the stored content (and its fullwidth and small lookalikes) as `&lt;`, so nothing a
document says can close the `<mirabase_context>` block. On a pinned client (`mb.Space(id)`, `WithSpace`),
`Remember` (project and agent memories), `RememberMessages` and `Recall` use the pinned Space, then the default one;
`Forget` takes no Space.

## Client options

| Option | Default | |
| --- | --- | --- |
| `WithAPIKey(key)` | `MIRABASE_API_KEY` | Surrounding white space is dropped; any other character outside printable ASCII is refused before anything is sent, and the error never contains the key. |
| `WithBaseURL(url)` | `MIRABASE_API_URL`, then `https://api.mirabase.io` | `https`, or `http` on hosts that stay private: loopback, private addresses, `.localhost`, `.local`, `.internal` and one-label service names (`http://mirabase:4379`). No credentials, query or fragment; never a link-local address such as a cloud metadata service. |
| `WithInsecureHTTP()` | off | Allows plain `http` on a public host name, which sends the key unencrypted. |
| `WithSpace(id)` | the default Space | Pins the client to a Space. `mb.Space(id)` and `mb.SpaceFor(ctx, externalID, nil)` do the same per end user. `WithSpace` and `mb.Space` refuse an empty or white-space-only id with `CodeInvalidSpaceID` before anything is sent. |
| `WithTimeout(d)` | 60s | Per attempt. When neither the client nor the call sets it, a request that sends over 3.75 MB of a file gets longer: its size at 0.5 Mbit/s, 268 s for a 16 MiB part. Four parts are sent at once, so a large upload needs about 2 Mbit/s in total. A file of up to 16 MiB goes to the service in one request, which the service stops reading after 180 s by default. A streamed answer's clock stops at the headers; a 45 s idle timer takes over. |
| `WithMaxRetries(n)` | 3 | See [Retries](#retries). |
| `WithMaxRetryAfter(d)` | 60s | A longer `Retry-After` is returned as the error instead of waited out. |
| `WithHTTPClient(hc)` | a fresh `http.Client` | For proxies, custom TLS or instrumentation. The SDK uses a copy (yours is not changed). |
| `WithResponseHook(fn)` | none | Called with the `ResponseMeta` of every response, including each page of a list and errors. |
| `WithUserAgent(token)` | | Appended to `mirabase-go/<version>`. |

Per call, pass `RequestOption`s last: `WithIdempotencyKey(key)`, `WithRequestTimeout(d)`, `WithRequestMaxRetries(n)`,
`WithHeader(name, value)`.

The client is safe for concurrent use. Printing it (`%v`, `%+v`, `%#v`) or encoding it never shows the key.

## What it covers

| Area | Methods |
| --- | --- |
| Files | `Files.Write`, `WriteString`, `Upload` (streamed from an `io.ReaderAt`, up to the server's per-file limit, 100 MiB by default), `Read`, `ReadIfChanged`, `ReadText`, `ReadTextWindow`, `Stat`, `Delete`, `Versions`, `Diff`; `Tree.List` |
| Changes | `Changes.List` (one page of a Space's change feed from a cursor, filtered by `ActorID`, `ExcludeActor`, `SessionID` and `ConnectionID`), `Watch` (follows the feed with long polls and reconnects; `ExcludeActor: "me"` skips your own writes) |
| Spaces | `Spaces.List`, `Get`, `Default`, `Create`, `Update`, `Ensure`, `FindByExternalID`, `Delete`; `Client.Space`, `SpaceFor`, `SpaceID` |
| Entries | `Entries.List`, `Get`, `Delete`, `Restore` (out of the trash); `ListVersions`, `Diff`, `Revert` (an older version becomes the latest, as a new version) |
| Retrieval | `Search`, `Context`, `ContextFeedback`, `Answer`, `AnswerStream` |
| Memory | `Remember`, `RememberMessages`, `Recall`, `Forget` (the [short path](#short-path)); `Conversations.Add` (chat history in, memories out); `Memories.List`, `Create`, `Get`, `Forget`, `Restore` (bring a forgotten memory back; since 0.11.5) |
| Account | `Whoami`; `Keys.List`, `Get`; `Usage.Summary`, `Limits`; `Billing.Balance`, `Ledger` (Mirabase Cloud only: a self-hosted server answers 404) |
| Jobs | `Jobs.Get`, `Wait` (follow `IngestReceipt.JobID` until the content is indexed), `Cancel` (stop a running job; safe to repeat) |

Writes larger than 16 MiB (`MaxPutBytes`) switch to the multipart upload flow on their own: the parts go straight to
object storage on short-lived signed URLs that never carry your API key. Such a write can't carry
`FileWriteParams.Message` or `BaseVersionID`, so a file over `MaxPutBytes` with either one is refused before anything
is sent.

`ReadTextWindow` reads one window of a long extracted text, with `Offset` and `MaxChars` counted in characters. While
the window is `Truncated`, read on from its `NextOffset`, with `Version` set to the first window's `VersionID` so a
file changed halfway through can't mix two versions.

Not in the Go SDK yet (the TypeScript and Python SDKs have them): branches and proposals (and their diffs), reading
one version, edits and batch writes, snapshots, webhooks (managing them: create, list, rotate, deliveries), the change
activity summary and the change feed of a branch, key creation and rotation, billing alerts and controls, memory
review, correction and undo, and the LLM client wrappers. Except for the wrappers, which are SDK code, each of these
is an operation of the HTTP API: call it with `net/http` meanwhile.

## Streaming answers

```go
stream, err := mb.AnswerStream(ctx, "When do we ship?", nil)
if err != nil {
	return err // refusals (402, 403, 429 after retries) arrive here, before any text
}
defer stream.Close() // closing early cancels the answer on the service
for stream.Next() {
	switch stream.Event().Type {
	case mirabase.AnswerEventDelta, mirabase.AnswerEventReplace:
		render(stream.Text()) // a draft: a replace event withdraws what was shown so far
	}
}
if err := stream.Err(); err != nil {
	return err
}
answer := stream.Final() // the same *Answer that mb.Answer returns
render(answer.Answer)    // the final text is the one to keep
```

`stream.Events()` is the same as a range-over-func iterator (`for ev, err := range stream.Events()`), and
`stream.FinalAnswer()` reads the rest and returns the answer.

## Pagination

List methods return a `*Pager[T]` and send nothing until you iterate:

```go
for memory, err := range mb.Memories.List(&mirabase.MemoryListParams{Kind: "preference"}).All(ctx) {
	if err != nil {
		return err
	}
	fmt.Println(memory.Text)
}
first10, err := mb.Entries.List(nil).Take(ctx, 10) // Limit is the page size, Take is a total
```

`Pages(ctx)` yields whole pages, each with its own `Meta` and `NextCursor`. To checkpoint a long walk, keep the last
page's `NextCursor` and resume with `.From(cursor)` (in another process, too). `Limit` in the params is the page size;
`Take(ctx, n)` caps the total.

## Receiving webhooks

Mirabase signs every webhook with `Mirabase-Signature: t=<unix seconds>,v1=<hex>`. Verify the raw body before parsing:

```go
func handler(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
	if err != nil {
		http.Error(w, "body too large", http.StatusRequestEntityTooLarge)
		return
	}
	var event struct {
		Type string `json:"type"`
	}
	err = mirabase.ParseWebhook(os.Getenv("MIRABASE_WEBHOOK_SECRET"), r.Header.Get("Mirabase-Signature"), body, &event, nil)
	if err != nil {
		http.Error(w, "bad signature", http.StatusUnauthorized)
		return
	}
	// ...
}
```

`VerifyWebhookSignature` does the check on its own. Both allow five minutes of clock skew by default; `WebhookVerifyParams` sets `Tolerance` (zero keeps the default, a negative value rejects every request) and `Now`. An empty secret never verifies: `ParseWebhook` returns `ErrEmptyWebhookSecret`, so an unset variable fails closed. Dedupe on `Mirabase-Delivery-Id`: a retry resends the same batch.

## Errors

Every failure is an `*mirabase.Error`, except a cancelled or expired `context`, which is returned as the context's own
error, and `ParseWebhook`, which returns `ErrEmptyWebhookSecret`, `ErrInvalidWebhookSignature` or the JSON error. `errors.As` gives the details, `errors.Is` matches the class:

```go
_, err := mb.Answer(ctx, "...", nil)
var apiErr *mirabase.Error
if errors.As(err, &apiErr) {
	switch {
	case errors.Is(err, mirabase.ErrPaymentRequired): // 402
		switch apiErr.Code {
		case mirabase.CodeBalanceInsufficient: // add tokens in the console
		case mirabase.CodeKeyTokenLimitReached: // the key's token limit
		case mirabase.CodeBudgetExceeded: // the account's monthly budget
		}
	case errors.Is(err, mirabase.ErrRateLimited): // 429 after the SDK's own retries; apiErr.RetryAfter says how long
	case errors.Is(err, mirabase.ErrNotFound): // 404, 410
	case errors.Is(err, mirabase.ErrConflict): // 409, 412 (apiErr.CurrentVersionID on a failed If-Match)
	}
}
```

| Sentinel | Status |
| --- | --- |
| `ErrValidation` | 400, 422 (`Field`, `Errors`) |
| `ErrAuthentication` | 401 |
| `ErrPaymentRequired` | 402: `balance_insufficient`, `key_token_limit_reached`, `budget_exceeded` |
| `ErrPermission` | 403 |
| `ErrNotFound` | 404, 410 |
| `ErrConflict` | 409, 412 |
| `ErrRateLimited` | 429 (`Limit`, `RetryAfter`) |
| `ErrServer` | 5xx |
| `ErrConnection` | no response: network failure or per-attempt timeout; or an answer stream cut short (`stream_ended`, or `stream_event_too_large`, which is not retryable) |
| `ErrConfig` | nothing was sent: missing key, unusable base URL, missing parameter |

`err.Error()` is the service's sentence followed by the code, status, field and request id, so a log line that prints
only the error is enough to report a problem. `Action` names the next step (`top_up_balance`, `check_api_key`, ...).

## Retries

A failed call is retried up to 3 times with full-jitter exponential backoff (0.5 s base, 8 s cap). After a
`Retry-After` from the service (seconds or an HTTP date) the SDK waits that long plus the backoff, so clients that were
refused together do not come back together; one longer than `WithMaxRetryAfter` is returned as the error instead.
`WithRequestTimeout` and `WithRequestMaxRetries` given to `Files.Upload`, or to `Files.Write` for a file over 16 MiB,
apply to every request of the upload. Four parts of 16 MiB share the connection, and in the completion the service reads
the whole file, so leave time for both.
Only calls that cannot apply twice are retried on a connection error or a 5xx: reads, and calls that carry an
`Idempotency-Key`. The SDK generates that key once per call and sends the same key on every attempt: a retried write
replays the first result, and a retried `Search`, `Context` or `Answer` is not charged again (the service remembers a
key, with the API key, operation and body, for 24 hours). Pass `WithIdempotencyKey` to retry across processes. A
streamed answer is retried only while it opens, and is charged when it completes. A 429 is always retried: the
service refused before doing anything. A 402 never is.

Date-times go out as full RFC 3339 with seconds: `time.Time` is formatted with `time.RFC3339Nano` in UTC, and a
date-time in a raw `Filter` written without seconds (`2030-01-15T10:00Z`) is sent as `2030-01-15T10:00:00Z`. Values
inside `metadata` are yours and are sent as given.

## Response metadata and usage

Every result has a `Meta mirabase.ResponseMeta`:

```go
res, err := mb.Search(ctx, "pricing", nil)
if err != nil {
	return err
}
log.Println("request", res.Meta.RequestID) // quote it when you report a problem
if rl := res.Meta.RateLimit; rl != nil { // nil when the response carried no RateLimit-* headers
	log.Println("requests left in this minute's bucket:", rl.Remaining)
}
if tk := res.Meta.Tokens; tk != nil { // deployments that sell prepaid tokens, on operations that charge
	log.Println("tokens charged:", tk.Charged)
	if tk.Remaining != nil {
		log.Println("tokens left:", *tk.Remaining)
	}
}
```

To meter everything in one place, including list pages and failures, use `WithResponseHook`.

## Redirects

The API does not redirect. If something in between does, the SDK follows it but drops the `Authorization` header as
soon as a redirect leaves the base URL's origin (scheme, host or port).

## Develop

```sh
go test -race ./...
go vet ./...
gofmt -l .
```

Tests run against in-process mock servers; `spec_test.go` checks every operation's method, path and idempotency
against the OpenAPI document in `../schema/tsp-output/developer/` (skipped when the module is used on its own).

## Licence

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
