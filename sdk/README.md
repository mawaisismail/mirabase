# Mirabase SDK for TypeScript

[Website](https://mirabase.io) · [Documentation](https://mirabase.io/developers/sdks) · [Console](https://console.mirabase.io) · [GitHub](https://github.com/mirabase/mirabase) ·
[API reference](https://mirabase.io/developers/api) · [Examples](https://github.com/mirabase/mirabase/tree/main/examples) · [Use cases](https://mirabase.io/use-cases) · [For agents and models](https://api.mirabase.io/llms.txt)

[Mirabase](https://mirabase.io) gives your agents precise context. It is the Agentic Dropbox: files in, context out.
Agents and people share one Space of versioned files, searchable knowledge and long-term memory. Search results, answers
and extracted memories name the source they came from.

Its Context Compiler turns those files, knowledge and memories into one cited context pack per task, within a token
budget. On 1,540 non-adversarial LoCoMo questions with Claude Haiku answering, Mirabase context packs used 82% fewer
input tokens per question (5,510 instead of 31,299) and kept 96% of full-context accuracy (82.92% against 86.10%):
[benchmarks](https://github.com/mirabase/mirabase/blob/main/docs/benchmarks.md).

This package is the TypeScript client for the Mirabase Developer API (`https://api.mirabase.io`, `/v2`): write and
version files, search them, compile a context pack within a token budget, get answers with citations, keep memories,
and give each end user a Space of their own.

**Get an API key.** On Mirabase Cloud, sign in to the [console](https://console.mirabase.io), create a key in Agents
and run `export MIRABASE_API_KEY=mb_live_...`; the free plan needs no card. The engine is open source
(Apache-2.0): to [run it yourself](https://mirabase.io/developers/self-hosting), use a key it issued and set
`MIRABASE_API_URL` to its address.

## Quick start

```ts
import { Mirabase } from "@mirabase/sdk"; // npm install @mirabase/sdk

const mb = new Mirabase(); // reads MIRABASE_API_KEY, and MIRABASE_API_URL (default https://api.mirabase.io)

// waitSeconds holds the call until search finds the new memory (usually a few seconds), so recall can use it.
await mb.remember("Ada prefers short answers and ships on Fridays.", { waitSeconds: 10 });
const { text, citations } = await mb.recall("How should I answer Ada?");
console.log(text); // ready for a system prompt; citations say where each line came from
```

`mb.remember` accepts a string (stored directly as one memory) or an array of chat messages (stored as a
conversation, from which memories are distilled once it is processed). A new memory is found by `recall` once it is
indexed, a few seconds after the write: `waitSeconds` waits for that, and the result's `searchable` says whether it
happened in time. `mb.recall` returns the matching context as
text inside `<mirabase_context>` tags, and `mb.forget(id)` removes one memory by its id. To have every model call recall and remember by itself, see
[Memory for your LLM client](#memory-for-your-llm-client).

## Install

Node.js 20.3 or newer; ESM only, no runtime dependencies. The type declarations use `fetch`, `AbortSignal` and `Blob`: TypeScript projects need `"lib": ["DOM"]` or `@types/node`.

```sh
npm install @mirabase/sdk
```

On GitHub, this README on `main` can describe functions that no release has yet: the
[changelog](https://github.com/mirabase/mirabase/blob/main/CHANGELOG.md) lists them under "Unreleased". The npm page describes the
latest release.

To build it from a checkout of this repository instead (Node.js 24 and pnpm):

```sh
cd /path/to/mirabase && corepack enable pnpm && pnpm install && pnpm --filter @mirabase/sdk build
cd /path/to/your-project && npm install /path/to/mirabase/sdk
```

Against the starter or another self-hosted server, pass `baseUrl`, for example `new Mirabase({ baseUrl: "http://127.0.0.1:4010" })` (the source stack listens on 4379).

## Use

Against the starter, run `eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"` in a checkout of this repository: it sets `MIRABASE_API_URL` and `MIRABASE_API_KEY` in your shell. Then:

```ts
import { Mirabase } from "@mirabase/sdk";

const mb = new Mirabase(); // reads MIRABASE_API_KEY and MIRABASE_API_URL, or pass { apiKey, baseUrl }

// Write a file. It is found by words on the next request; waitSeconds holds the response (up to 10 s) until it is
// indexed for meaning too, so the answer below can use it.
await mb.files.write("/notes/plan.md", "# Plan\n\nWe ship on Friday. Tina owns the launch.\n", { waitSeconds: 10 });

// Search by meaning. hits.partial is true when the result may be incomplete.
const hits = await mb.search("when do we ship?");
// Memory statements instead of passages: an array of { id, kind, text, entry_id, ... }.
const facts = await mb.search("when do we ship?", { output: "memories" });

// A token-budgeted context pack for your own model.
const pack = await mb.context("when do we ship, and who owns it?", { budget_tokens: 2000 });

// Or an answer with citations. It abstains when the evidence is not enough.
const answer = await mb.answer("When do we ship?");
console.log(answer.status, answer.answer, answer.citations);

// One Space only: a client pinned with mb.space(id) searches, builds context, answers and lists Entries,
// memories and audit events in that Space. Name another per call with { space }, others with { spaces: [...] }
// where a call takes several, or { spaces: "all" } for every Space the key can read. The REST spellings
// { spaceId } and { spaceIds } are accepted too.
const mine = await mb.space("spc_123").search("when do we ship?");
```

`space(id)`, the `space`/`spaceId` client options and a call's `space` option (or its alias `spaceId` where the call
takes both), when given, require a non-empty string (not only whitespace); any other value is refused before a
request with `MirabaseConfigError` (`invalid_space_id`).

Three results are easy to misread. A memory made with `mb.memories.create` is not in `mb.search(...)` unless you pass
`{ include: ["memory"] }` (`mb.memories.list({ q: "..." })` matches memory text literally). A write can be `searchable`
before it is indexed: its hits carry `freshness: "pending_index"` and matched by words only, and a file over 64 KiB is not found yet,
so wait with `mb.processing.wait(receipt)` (below) instead of trusting the write response. And `mb.answer` resolves
normally with `status: "abstained"` when it has no answer, for example `reason: "deadline_exceeded"` after 20 seconds
on a slow local model: read `status` every time. A server you run gets more time with
`MIRABASE_DEVELOPER_ANSWER_DEADLINE_MS` ([API, what a search returns](https://github.com/mirabase/mirabase/blob/main/docs/api.md#what-a-search-returns-and-what-an-answer-can-be)).

Every operation of the API is also available as a typed method on `mb.raw`. `mb.raw` is not pinned: it sends what
you pass, except an `Authorization` header, which is dropped so the client's own key is always sent. To act with
another key, create a second client with that key.

`baseUrl` defaults to the `MIRABASE_API_URL` environment variable (an empty value counts as unset), then to
`https://api.mirabase.io`.

White space around the key is ignored, so a key read from a file or a secret that ends with a line break works. A key
with a line break, a space or any other character that cannot be sent in a header inside it is refused when the client
is made (`MirabaseConfigError`, code `invalid_api_key`); the message says what kind of character and where, never the
key. The key is held in a private field, so logging or serialising the client never prints it.

The base URL is checked when the client is made (`MirabaseConfigError`, code `invalid_base_url`): `https://`
anywhere; `http://` only on loopback, private addresses, `.localhost`, `.local`, `.internal` and one-label service
names such as `http://mirabase:4010`, unless you pass `allowInsecureHttp: true`; no user name, password, query or
fragment; never a link-local address such as a cloud metadata service. A redirect to another origin does not carry
the key.


## Read a file only when it changed

`mb.files.readIfChanged(path, etag)` downloads a file only when it is no longer the version you hold:

```ts
import { Mirabase } from "@mirabase/sdk";

const mb = new Mirabase(); // reads MIRABASE_API_KEY and MIRABASE_API_URL
const path = "/notes/plan.md";
await mb.files.write(path, "We ship on Friday.\n");

let { etag } = await mb.files.read(path); // keep the etag of what you read

async function askAgain() {
  const file = await mb.files.readIfChanged(path, etag);
  if (file === undefined) {
    console.log("unchanged"); // nothing was downloaded
    return;
  }
  etag = file.etag; // the etag for next time
  console.log("changed:", file.text().trim(), etag);
}

await askAgain(); // unchanged
await mb.files.write(path, "We ship on Monday.\n");
await askAgain(); // changed: We ship on Monday. "ver_..."
```

The `etag` can come from an earlier read (`file.etag`), from a write (`written.entry.file?.etag`) or from a `tree`
listing (`node.etag`, on files). Pass it back exactly as you received it, including the quotes.

## Read a retrieval trace

You can read your own traces with a key that has `knowledge:read` and no Space or metadata restrictions.
Even an empty search can have a trace. Read `hits.traceId` directly. `JSON.stringify(hits)` only includes the hits.

```ts
const hits = await mb.search("when do we ship?");
if (hits.traceId) {
  const trace = await mb.requestLogs.trace(hits.traceId);
  console.log(trace.id, trace.kind);
}
```

For context or answer calls, pass `pack.pack_id` or `answer.pack_id` to the same method. Reading another principal's
trace also requires `tenant_admin` and `knowledge:manage`. Without those, that trace returns 404.

## Lists

List methods return a `Paginator`: `for await` walks every page on demand, `.take(n)` stops early, and
`.pages()` yields whole pages with their cursors.

```ts
for await (const node of mb.tree("/notes")) console.log(node.path);
const recent = await mb.entries.list({ limit: 20 }).take(20);
```

## Retries, timeouts and idempotency

- **Retries.** Up to `maxRetries` (default 3) on connection failures, 5xx and 429, with full-jitter exponential
  backoff (0.5 s base, 8 s cap). After a `Retry-After` from the service the SDK waits that long plus the backoff, so
  clients that were refused together do not come back together; one longer than `maxRetryAfterMs` (default 60 s) is
  returned as the error instead of waited out.
- **Large uploads.** `timeoutMs` and `maxRetries` given to `files.write` apply to every request of the upload of a file
  over 16 MiB. Four parts of 16 MiB share the connection, and in the completion the service reads the whole file, so
  leave time for both. `signal` stops the upload; the SDK then still cancels it at the service. `onResponse` is called
  with the service's responses, not with the object store's.
- **Only what is safe to repeat.** Reads, and calls that carry an `Idempotency-Key`, are retried. The SDK creates
  the key once per call and sends the same one on every retry: a retried write replays the first result instead of
  writing twice, and a retried `search`, `context` or `answer` is not charged again on a deployment that charges per request (the service remembers a key, with
  the API key, operation and body, for 24 hours). Pass `idempotencyKey` to reuse one across processes. A streamed
  answer is retried only while it opens, and is charged when it completes. A call that is not safe to repeat (a
  `DELETE`) is retried on 429 only, which the service sends before doing anything. 402 is never retried.
- **Timeouts.** `timeoutMs` (default 60 s) applies to each attempt, until the response headers arrive for a
  download or a stream. When neither the client nor the call sets it, a request that sends over 3.75 MB of a file gets
  longer: its size at 0.5 Mbit/s, 268 s for a 16 MiB part. Four parts are sent at once, so a large upload needs about
  2 Mbit/s in total. A file of up to 16 MiB goes to the service in one request, which the service stops reading after
  180 s by default. Every method also takes `signal` to cancel.

```ts
const mb = new Mirabase({ maxRetries: 5, timeoutMs: 20_000 });
await mb.files.write("/a.md", "x", { idempotencyKey: jobId, timeoutMs: 5_000 });
await mb.answer("When do we ship?", { idempotencyKey: `${jobId}:answer` }); // a restarted job is not charged twice
```

**Date-times** go out as full RFC 3339 with seconds: a `Date` is sent as `toISOString()`, and a string such as
`2026-11-22T10:00Z` in a date-time field (`occurred_at`, `reference_time`, `filter.occurred_from`, ...) is sent as
`2026-11-22T10:00:00Z`. Values inside `metadata` are yours and are sent as given.

## Usage, cost and rate limits

Each response says how much it cost and how much of your rate limit is left. `responseMeta(result)` reads it for a
result the API returned as a JSON object (most calls), and `onResponse` sees every response of the service, retried
attempts and failures included. `tokens` is set on deployments that sell prepaid tokens, for operations that charge.

```ts
import { Mirabase, responseMeta } from "@mirabase/sdk";

const mb = new Mirabase({ onResponse: (meta) => metrics.observe(meta.operation, meta.tokens?.charged ?? 0) });
const answer = await mb.answer("When do we ship?");
const meta = responseMeta(answer);
// { operation: "Retrieval_answer", status: 200, requestId: "req_…",
//   rateLimit: { limit: 120, remaining: 119, resetSeconds: 1 },
//   tokens: { charged: 812, reserved: 0, remaining: 999188 } }
```

The metadata is not part of the result: `JSON.stringify(answer)` is the API's body. A hook that throws is reported
once with `console.warn` and does not fail the call.

## Streaming an answer

`mb.answer.stream` takes what `mb.answer` takes and yields the answer as it is written.

```ts
const stream = mb.answer.stream("When do we ship?");
for await (const event of stream) {
  if (event.type === "delta" || event.type === "replace") render(stream.text); // a draft: `replace` withdraws it
}
const answer = await stream.finalAnswer(); // the same object mb.answer returns
render(answer.answer); // the final text is the one to keep
console.log(answer.citations);
```

Events have a `type`: `start` (once, when retrieval is done), `delta`, `replace` and `final` (`event.answer`).
`stream.text` is the draft so far; a `replace` empties it, so show drafts in a place you can redraw, and keep the
final answer, not the deltas. A failure during the stream throws `MirabaseError`, and a stream that has started is
not retried. Leaving the loop early, `stream.close()` or the `signal` option closes the connection, which cancels
the answer.

## A Space for each of your users

Name a Space by your own id for it, such as your user id. `mb.spaceFor` returns a client pinned to that Space
and creates the Space when there is none, so one call is all a new user needs.

```ts
const user = await mb.spaceFor("user-42", { name: "User 42" });
await user.files.write("/notes/plan.md", "# Plan");
await user.search("plan"); // reads that Space only
for await (const entry of user.entries.list()) console.log(entry.id); // that Space's Entries only

const space = await mb.spaces.ensure("user-42"); // the Space itself; safe to call again
```

Anywhere a Space id goes, `ext:user-42` names the same Space.

## Conversations

```ts
const receipt = await mb.conversations.add(
  [
    { role: "user", content: "We ship on Friday." },
    { role: "assistant", content: "Noted." },
  ],
  { sessionId: "chat-42" },
);
const status = await mb.processing.wait(receipt); // until distillation has ended too
console.log(status.enrichments?.memory); // "succeeded"; "skipped" when the server has no LLM
for await (const memory of mb.memories.list({ entry: receipt.entry_id })) console.log(memory.text);
```

One call stores the batch as one Entry, and memories are distilled from it afterwards. It is
`mb.entries.ingest({ kind: "conversation", ... })` under another name.

`mb.memories` reads and edits the memories themselves. `mb.memory` is the optional machinery around them, on servers
that turn it on: `settings`, `dreams` and `proposals` for consolidation, which proposes merges and corrections for
review, and `graph` for the links between memories.

Distillation runs in the background once the conversation is searchable, and starts about half a minute later so
that a burst of writes costs one model call; with the model's time, memories usually exist 30 to 60 seconds after the
call. `mb.processing.wait(receipt)` returns when they do. `mb.jobs.wait(receipt.job_id)` returns earlier, as soon as
the conversation is searchable, before any memory exists. A server you run yourself sets the delays with
`MIRABASE_AUTO_*_DELAY_SECONDS`; without them it waits about two minutes, so raise `timeoutMs` above the default 120 seconds
when you wait for memories on such a server.

## Waiting for processing

A write returns as soon as the content is stored; indexing and the later steps run afterwards. Each write receipt
carries `version_id` and, when the service includes it, `status`. `mb.processing.wait` waits until that version is
processed and returns its status.

```ts
import { ProcessingError, ProcessingTimeout } from "@mirabase/sdk";

const receipt = await mb.files.write("/notes/plan.md", "# Plan");
await mb.processing.wait(receipt, { until: "searchable" }); // search finds it
const status = await mb.processing.wait(receipt); // every step has ended
console.log(status.state, status.degraded);

const results = await mb.files.batch(operations);
await mb.processing.waitAll(results.map((result) => result.write).filter((write) => write !== undefined));
```

- **Arguments.** `wait` takes a receipt (`files.write`, `files.batch` items' `write`, `entries.ingest`,
  `conversations.add`, `entries.reprocess`) or a version id. Options: `until` (`"processed"`, the default, or
  `"searchable"`), `timeoutMs` (default 120 seconds), `signal`, and `allowNoContent`.
- **Requests.** When the receipt's `status` already satisfies `until`, no request is sent. Otherwise `wait` polls
  `GET /v2/versions/{version_id}/status` after 0.5, 1, 2 and 4 seconds, then every 5 seconds, each delay varied
  by up to 20 percent. A 429 or 503 response waits for its `Retry-After` instead. `waitAll` polls
  `POST /v2/versions/batch-status` with the versions still pending, 100 per request, and returns the statuses in
  the order given.
- **Errors.** A version that ends `failed`, `discarded` or `superseded` throws `ProcessingError`; so does
  `no_content` unless `allowNoContent` is set. `error.lastStatus` is the status that ended the wait, and from
  `waitAll`, `error.statuses` holds the last status known for each write. A version that does not exist, or that
  the key cannot read, throws `MirabaseNotFoundError`. When `timeoutMs` runs out, `ProcessingTimeout` (code
  `wait_timeout`) is thrown with `error.lastStatus`; processing continues on the service. Aborting `signal` rejects
  with its reason.

`mb.processing.status(versionId)` and `mb.processing.batchStatus(versionIds)` read the status without waiting.

## Memory for your LLM client

Wrap the OpenAI or Anthropic client you already have. Each chat call then gets the relevant context from
Mirabase added at the end of its last user message, and the turn (the user message and the reply text) is stored
afterwards.

```ts
import OpenAI from "openai";
import { Mirabase, wrapOpenAI, withMirabase } from "@mirabase/sdk";

const openai = wrapOpenAI(new OpenAI(), { mirabase: new Mirabase(), sessionId: "chat-42" });
const reply = await openai.chat.completions.create({ model, messages }); // streaming works the same way
// One call can use another session or Space, or skip either half:
await openai.chat.completions.create(withMirabase({ model, messages }, { space: userSpace, sessionId: "chat-43" }));
await openai.mirabase.flush(); // turns are stored in the background; wait for them before exiting
```

`wrapAnthropic(new Anthropic(), { mirabase, sessionId })` does the same for `messages.create`. Give each conversation
its own `sessionId`, in the options or per call: calls without one all count as the same conversation.

For any other way of calling a model (`fetch`, a local model, another SDK), `autoMemory` does the same around a
function you write. It takes the options of `wrapOpenAI` and imports no model SDK:

```ts
import { autoMemory, Mirabase } from "@mirabase/sdk";

const memory = autoMemory({ mirabase: new Mirabase(), sessionId: "chat-42" });
// The function gets a copy of your messages with the context in it. Send that copy, and keep your own messages.
const reply = await memory.run(messages, (withContext) => callMyModel(withContext));
await memory.flush();
```

The function's second argument is the context found for this question, for your own use. It is already in the
messages: do not put it into the system prompt too, because that would change the start of every request.

The reply text that is stored is the returned string, or the text of a chat-completions or messages response
object; pass `{ replyText: (reply) => ... }` for another shape.

- **One Space.** Turns are stored in `space`, or in the Mirabase client's Space (the one it is pinned to, else
  your default Space), and context is read from that same Space. The wrapper reads and writes only the Space
  you select; give each end user a Space, and use scoped keys or memberships to enforce that one cannot read another's. `recallSpaces` reads from other Spaces instead, or from `"all"` the key can read.
  An empty or whitespace-only `space` is refused with `invalid_space_id`: given to the wrapper, it throws; given to
  one call, that call runs without memory and the error is reported.
- **It never fails your model call.** Recall waits at most `recallTimeoutMs` (3 seconds) before the model call goes ahead without context, and after three
  failed reads in a row for 30 seconds. Errors go to `onError(error, stage)`; without it, the first of each
  kind is written with `console.warn`.
- **The prompt cache of your model provider stays usable.** Context stays with the user message it was read for. Later
  calls of the conversation send it there again, with the same text, so each request is a complete prefix of the next
  one. A turn whose read fails gets no context and keeps that of the turns before it. The steps of a tool loop get what
  the first step got. This holds as long as you add to the end of the conversation and change nothing before it.
  Anthropic caches only up to the `cache_control` breakpoints you set yourself.
- **Earlier context stays in the request**, up to `budgetTokens` (2,500 by default) for each question. A long
  conversation therefore grows faster. The provider's cache makes the repeated part cheap; without it (no `cache_control`,
  or a pause longer than the cache lives) those tokens cost more than context for one question alone. For
  conversations with long pauses, look at a cache with a longer life, such as Anthropic's one hour. To send less, lower
  `budgetTokens` or drop old messages.
- **Changes that miss the cache:** other messages before the last question, another system prompt or other tools, and
  another `space`, `recallSpaces` or `budgetTokens` for one call, which counts as another conversation. When you drop or
  edit messages, or regenerate a reply, and it is not certain which one a message is, it goes out without context.
- **What was sent is kept in the memory of the process**, by conversation: `sessionId`, Space, Spaces read and budget. The
  1,000 conversations used last are kept, up to 16 million characters in all. See below for a restart, a second server
  or a wrapper made for each request.
- **Citation marks.** The context asks the model to cite sources as `[c1]`. The reply you get keeps them; the
  stored copy does not.
- **What has memory.** `chat.completions.create` and `messages.create`, streaming included, also on the
  clients `withOptions()` returns. These run **without memory**, and say so once through `onError` (stage
  `"unsupported"`): OpenAI's `responses.*`, `chat.completions.parse()`, `.stream()`, `.runTools()`;
  Anthropic's `messages.stream()`, `messages.parse()`, `beta.messages.*`.

### A conversation that goes on in another process

Your messages do not contain the context, so another process, or a new wrapper, does not know what was sent with the
earlier ones. Restore it before every call and save it after, next to your messages. Restoring what is already known
changes nothing:

```ts
const { messages, context } = await db.load(chatId);
if (context) await openai.mirabase.restoreContext(context, { sessionId: chatId });
// ... the model call, with { sessionId: chatId } ...
await db.save(chatId, { messages, context: await openai.mirabase.saveContext({ sessionId: chatId }) });
```

`saveContext()` returns plain JSON. **It holds memory text**: store it as carefully as the conversation. Pass both methods
the options you pass to the calls (`sessionId`, `space`, `recallSpaces`, `budgetTokens`). A saved context of another
conversation, Space or budget is refused with `saved_context_mismatch`. On `autoMemory` the methods are on the object
itself: `memory.saveContext()`.

Without it, the earlier user messages go out without their context, which means:

- the model no longer sees what was found for earlier questions;
- the provider's prompt cache is missed, from the first earlier message that had context. With a new wrapper for every
  request, that is at every question;
- if you replay Anthropic thinking blocks, the call can fail. Anthropic documents that its newer models refuse a request
  with a 400 when anything before a thinking block has changed, and all later ones too, until you remove those
  blocks or set `thinking.block_binding.prefix_mismatch_behavior` to `"drop_block"` (a beta).

The same happens to a conversation that was dropped because more than 1,000 others were used since, unless you restore it.

**Deleting a memory** changes what later questions find. The text that was sent before stays in the conversation: it is
sent again with its message, and it is in every state you saved. To stop that, go on under a new `sessionId` and
delete the saved state.

## Errors

A failed request throws `MirabaseError`. `error.code` is stable, `error.action` names what to do next
when the service gives one, `error.retryable` says whether trying again can help, and
`error.requestId` identifies the request when you report a problem. `error.type` is the broad class of the
failure, `error.errors` lists every invalid field of a 422, `error.limit` says which limit a 429 hit, and
`error.body` is the response body.

The class follows the HTTP status, so `instanceof` can pick one kind of failure:

| Class | Status |
| --- | --- |
| `MirabaseValidationError` | 400, 422 |
| `MirabaseAuthenticationError` | 401 |
| `MirabasePaymentRequiredError` | 402 (`balance_insufficient`, `key_token_limit_reached`, `budget_exceeded`) |
| `MirabasePermissionError` | 403 |
| `MirabaseNotFoundError` | 404; `MirabaseGoneError` (a subclass) for 410, such as an expired change cursor |
| `MirabaseConflictError` | 409; `MirabasePreconditionFailedError` (a subclass) for 412, such as a failed `If-Match` |
| `MirabaseRateLimitError` | 429 |
| `MirabaseServerError` | 500 and above |

All extend `MirabaseError`, and any other status is a plain `MirabaseError`. `MirabaseConnectionError` means no
response arrived (network failure or timeout), and `MirabaseConfigError` a mistake in the call that was caught
before anything was sent.

On deployments that sell prepaid tokens, a write, model call or answer the account cannot pay for fails with
`MirabasePaymentRequiredError`. With no tokens left (`balance_insufficient`), searches and context requests fail
the same way; listing, reading and deleting stored data keep working. `error.code` says which limit
(`PAYMENT_REQUIRED_CODES` lists them) and `error.action` what to do: `top_up_balance` or `raise_budget` in the
console. A 429 `quota_exceeded` names the used-up quota in `error.quota`.

```ts
import { MirabaseNotFoundError, MirabasePaymentRequiredError, MirabaseRateLimitError } from "@mirabase/sdk";

try {
  await mb.entries.get(entryId);
} catch (error) {
  if (error instanceof MirabaseNotFoundError) return undefined;
  if (error instanceof MirabaseRateLimitError) console.log(error.limit, error.retryAfterSeconds);
  if (error instanceof MirabasePaymentRequiredError) console.log(error.code, error.action); // top up, then retry
  throw error;
}
```

## Versioning

`0.x`: a minor release may change the API, and says how in `CHANGELOG.md`; a patch release does not. The TypeScript,
Python and Go SDKs and the CLI release together under one number.

## License

Apache-2.0. See `LICENSE` and `NOTICE`.
