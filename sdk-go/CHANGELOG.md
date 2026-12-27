# Changelog

All notable changes to the Mirabase Go SDK. The version follows the TypeScript and Python SDKs of the same release.

## Unreleased

- Fixed: repeating a `Files.Upload` multipart upload with the same idempotency key after a crash now continues with the
  parts that arrived, where it used to fail with `upload_incomplete`. `Files.Upload` reads `received` from initial
  `POST /v2/uploads/{upload_id}/parts` responses (0.12.0 only checked `received` after a `403` refresh), checks each
  batch before uploading any of its parts (rejecting out-of-range, unrequested, empty, conflicting or overlapping
  entries with non-retryable `invalid_response` and `Retryable: false`, and failing with `upload_incomplete` when a
  requested part is missing), rejects empty or white-space-only `ETag` headers on part `PUT`s with
  `upload_part_no_etag`, and completes in ascending part-number order.
- `Entries.Diff` and `Files.Diff` compare two versions of a file (`GET /v2/entries/{entry_id}/diff` and
  `GET /v2/spaces/{space_id}/files/diff`), returning a `VersionDiff`.

## 0.12.0

- `Memory.Author` says who wrote a project memory, and `Memory.Similar` on a memory that was just created lists close project memories that also count. `SearchHit`, `SearchMemory` and `ContextItem` have `Author` too.
- Breaking: an answer-stream event over 16 MiB now fails with `CodeStreamEventTooLarge` (`stream_event_too_large`)
  instead of the retryable `stream_ended`. It still matches `ErrConnection`, but it is not retryable: `IsRetryable`
  returns false. The limit counts the line breaks between `data:` lines, holds for an event that arrives whole in one
  read, and a `data:` line split across reads counts only the data it adds.
- Breaking: an empty or white-space-only id makes `WithSpace` fail `NewClient`, and makes `Client.Space` return a client that sends nothing (a call that would send a request returns `CodeInvalidSpaceID`). An empty id used to give an unpinned client that wrote to the default Space and read every Space the key can read; a white-space-only one was sent as is. A call's `Space` field of only white space is refused too.
- `FileWriteParams.Message` (why the file changed, stored as the version's message) and `BaseVersionID` (the version the write was based on, recorded, not enforced) are sent with a write when set, and `FileWrite.StaleBase` says the file had moved on. A file over `MaxPutBytes` with either one is refused with `upload_unsupported_option` before anything is sent, because the multipart upload cannot carry them.
- `Files.ReadTextWindow` reads one window of a long extracted text (`Offset` and `MaxChars`, in characters), with `NextOffset` to read on and the `VersionID` to read on from, as the TypeScript and Python SDKs can. A negative `Offset` or `MaxChars` is refused with `invalid_text_window` before anything is sent, and a reply without a content window is an `invalid_response` error. `ReadText` is unchanged.
- The change feed: `Changes.List` reads one page from a cursor, and `Changes.Watch` follows the feed with long polls, reconnecting from its cursor after a dropped connection, a 5xx or a 429. Both filter by actor, excluded actor (`"me"` skips your own writes), session and connection, as the TypeScript and Python SDKs do.
- `Jobs.Cancel` stops a running job. It sends no `Idempotency-Key` (cancelling a finished job returns it unchanged) and is retried like a read.
- Webhooks: `VerifyWebhookSignature` and `ParseWebhook` check the `Mirabase-Signature` header (HMAC-SHA256, a five-minute tolerance, key rotation), so a Go service no longer writes the check itself.
- `Spaces.Update` renames a Space or changes its description, external id, extraction settings or
  `RequireIfMatchForAgents` (`PATCH /v2/spaces/{space_id}`), as the TypeScript and Python SDKs already do.
- `SearchParams.Output` (`"memories"` returns the memory statements the hits stand for, in `SearchResult.Memories`)
  and `Weights` (`ContextWeights`) on `ContextParams` and `AnswerParams`, as the TypeScript and Python SDKs have them.
- `Files.Versions` lists a file's versions by path (`GET /v2/spaces/{space_id}/files/versions`), newest first, as the
  TypeScript SDK's `files.versions` does.
- `EntryVersion.Proposal` is set on a version that is only a proposed change, with the proposal's id and status, as
  `proposal` in the TypeScript and Python SDKs.
- The short path: `Client.Remember`, `RememberMessages`, `Recall` and `Forget` store and recall memory in one line
  each, with the defaults of `remember`, `recall` and `forget` in the TypeScript and Python SDKs.
  Their options to wait for search and for memories are not ported yet.
- Changed: `Search`, `Context`, `Answer` and `AnswerStream` send an empty, non-nil `Spaces` as `space_ids: []`, as the
  TypeScript and Python SDKs do, so the service answers 422. Before, an empty slice read the pinned Space or every
  Space; leave `Spaces` nil, or set `AllSpaces`, for those.
- `Memories.Create` puts an `agent` memory created without `SpaceID` in the client's pinned or default Space, as it
  does a `project` memory; before, it was sent with no Space. An `account` memory still carries none.
- Changed: `WithRequestTimeout` and `WithRequestMaxRetries` given to `Files.Upload`, or to `Files.Write` for a file over
  16 MiB, apply to every request of the upload: the parts, the completion and the cancellation after a failure (30 s at
  most). Before, only the request that opens the upload used them. The SDK sends four parts of 16 MiB at a time, so on a
  slow connection a short timeout now has to leave time for all four, and for the completion, in which the service reads
  the whole file. A call with a short timeout or without retries can fail where it succeeded before.
- After a `Retry-After` the SDK waits a random moment longer than the service asked (the backoff comes on top), so
  clients that were refused together do not come back together.
- `ManagementKeys` (`List`, `Create`, `Revoke`), `Keys.Narrow`, `Spaces.Transfer` and `Principals.Remove`, as the
  TypeScript and Python SDKs have them. A management key creates Spaces and sets who can use them, and reads and
  writes no content.
- Without `WithTimeout` or `WithRequestTimeout`, a request that sends over 3.75 MB of a file is given up after the time
  its size takes at 0.5 Mbit/s, 268 s for a 16 MiB part, instead of after 60 s, so a dead connection is reported later.
  Four parts are sent at once, so a large upload needs about 2 Mbit/s in total. The `Timeout` of your own `http.Client` still applies on top.
- A part of a large upload that arrived, but whose answer was lost before its URL expired, is completed with the ETag the
  service has. Before, the upload failed with the 403.

## 0.11.8

- No changes in the Go SDK; released with Mirabase 0.11.8.

## 0.11.7

- No changes in the Go SDK; released with Mirabase 0.11.7.

## 0.11.6

- A base URL that ends in `/v2` (`https://api.mirabase.io/v2`) is accepted as the address without it; before, every
  request went to `/v2/v2/...` and returned 404.

## 0.11.5

- `Memories.Restore` brings back a forgotten memory and what was forgotten with it (`MemoryRestoreReceipt`).
- `AnswerStream` no longer shows later text or the final answer before you read the corresponding event.
  Errors follow earlier events in the same read. Closing or canceling the stream skips remaining buffered events.

## 0.11.4

- No changes in the Go SDK; released with Mirabase 0.11.4.

## 0.11.3

- `Entries.ListVersions` lists an Entry's versions (`EntryVersion`), newest first; `Entries.Revert` makes an older
  version the latest by writing it as a new version, with an optional `If-Match`; `Entries.Restore` brings an Entry
  back from the trash.

## 0.11.1

- No changes to the Go SDK. Its version follows the rest of Mirabase, which fixes the starter's scripts, examples and
  console in this release.

## 0.11.0

First release.

- Client with functional options, environment defaults (`MIRABASE_API_KEY`, `MIRABASE_API_URL`), API key and base
  URL validation, Space pinning (`WithSpace`, `Client.Space`, `Client.SpaceFor`).
- Files (write, upload of any size, read, conditional read, extracted text, stat, delete), tree listing, Spaces,
  Entries, conversations, memories, search, context, answers (whole and streamed), API keys (read), billing (read),
  usage and limits, jobs (`Jobs.Get`, `Jobs.Wait`).
- Retries with full-jitter backoff that honour `Retry-After`; an `Idempotency-Key` generated once per write, and per
  `Search`, `Context`, `Answer` and `AnswerStream` call (the service does not charge a repeated billable read with the
  same key for 24 hours), reused across attempts; date-times sent as full RFC 3339 with seconds; per-attempt timeouts; a 45 s idle timeout on streamed answers.
- `*Error` with the API's error fields and `errors.Is` sentinels by status class, including `ErrPaymentRequired` for
  `balance_insufficient`, `key_token_limit_reached` and `budget_exceeded`.
- `ResponseMeta` on every result (request id, rate-limit bucket, prepaid-token usage) and `WithResponseHook`.
- `Pager[T]` with range-over-func iterators (`All`, `Pages`), `Take` and `Collect`.
- Redirects that leave the base URL's origin drop the `Authorization` header.
- Clients built without `WithHTTPClient` share one connection pool per process that keeps up to 16 idle connections
  per host for 90 seconds (Go's default keeps 2), so concurrent calls reuse warm TLS connections instead of opening
  new ones. Error bodies are drained up to 64 KiB before closing so the connection can be reused by a retry.
