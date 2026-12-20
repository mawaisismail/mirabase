# Changelog

All notable changes to the Mirabase Go SDK. The version follows the TypeScript and Python SDKs of the same release.

## Unreleased

- Breaking: an empty or white-space-only id makes `WithSpace` fail `NewClient`, and makes `Client.Space` return a client that sends nothing (a call that would send a request returns `CodeInvalidSpaceID`). An empty id used to give an unpinned client that wrote to the default Space and read every Space the key can read; a white-space-only one was sent as is. A call's `Space` field of only white space is refused too.
- `Jobs.Cancel` stops a running job. It sends no `Idempotency-Key` (cancelling a finished job returns it unchanged) and is retried like a read.
- Webhooks: `VerifyWebhookSignature` and `ParseWebhook` check the `Mirabase-Signature` header (HMAC-SHA256, a five-minute tolerance, key rotation), so a Go service no longer writes the check itself.
- `Spaces.Update` renames a Space or changes its description, external id, extraction settings or
  `RequireIfMatchForAgents` (`PATCH /v2/spaces/{space_id}`), as the TypeScript and Python SDKs already do.
- `SearchParams.Output` (`"memories"` returns the memory statements the hits stand for, in `SearchResult.Memories`)
  and `Weights` (`ContextWeights`) on `ContextParams` and `AnswerParams`, as the TypeScript and Python SDKs have them.
- `Files.Versions` lists a file's versions by path (`GET /v2/spaces/{space_id}/files/versions`), newest first, as the
  TypeScript SDK's `files.versions` does.
- The short path: `Client.Remember`, `RememberMessages`, `Recall` and `Forget` store and recall memory in one line
  each, with the defaults of `remember`, `recall` and `forget` in the TypeScript and Python SDKs.
  Their options to wait for search and for memories are not ported yet.
- Changed: `Search`, `Context`, `Answer` and `AnswerStream` send an empty, non-nil `Spaces` as `space_ids: []`, as the
  TypeScript and Python SDKs do, so the service answers 422. Before, an empty slice read the pinned Space or every
  Space; leave `Spaces` nil, or set `AllSpaces`, for those.
- `Memories.Create` puts an `agent` memory created without `SpaceID` in the client's pinned or default Space, as it
  does a `project` memory; before, it was sent with no Space. An `account` memory still carries none.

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
