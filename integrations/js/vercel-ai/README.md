# @mirabase/vercel-ai

Mirabase for the [Vercel AI SDK](https://ai-sdk.dev) (`ai` 7): tools, a memory middleware, and Mirabase's cited
answer as a model.

Status: `0.11.8`, released with the SDKs under the same version. Tested with `ai` 7.0.173. Apache-2.0.

## Install

It is on npm (the SDK and the framework are peer dependencies, so they are named too):

```sh
npm install @mirabase/vercel-ai @mirabase/sdk ai
```

To build it from this checkout instead, see [Develop](../../README.md#develop).

## Use

```ts
import { openai } from "@ai-sdk/openai";                        // or any other AI SDK provider
import { Mirabase } from "@mirabase/sdk/developer";
import { mirabaseMemory, mirabaseTools } from "@mirabase/vercel-ai";
import { generateText, stepCountIs, wrapLanguageModel } from "ai";

const model = openai("gpt-5-mini");                             // the language model that writes the reply
const mb = await new Mirabase().spaceFor("user-42");            // one Space per end user
const { text } = await generateText({
  model: wrapLanguageModel({ model, middleware: mirabaseMemory({ client: mb, sessionId: "chat-1" }) }),
  tools: mirabaseTools({ client: mb }),                          // search, answer, read/write/list files
  stopWhen: stepCountIs(5),
  prompt: "What did we decide about the launch?",
});
```

No model key? `mirabaseAnswerModel({ client: mb })` is a model whose answers come from Mirabase, with every
citation as a `source` part, streaming included. For a chat page, stream the draft as reasoning so the page has
something to show while the answer is written (see "Streaming an answer" below):

```ts
const result = streamText({
  model: mirabaseAnswerModel({ client: mb, draft: "reasoning" }),
  messages: await convertToModelMessages(messages),
});
return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream, sendSources: true }) });
```

### Try it with no model key

[examples/answer-with-citations.ts](examples/answer-with-citations.ts) writes two short notes to a Space, asks one
question with `generateText` and one with `streamText`, and prints each answer and the path of every file it cites.
Against the starter, from the repository root, after the build in [Develop](../../README.md#develop):

```sh
docker compose -f compose.quickstart.yml up -d --wait
eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)"
./scripts/setup-models.sh --provider stand-in    # a stand-in answer model, no key
(cd integrations/js/vercel-ai && node --experimental-strip-types examples/answer-with-citations.ts)
```

Without an answer model, the example says `answer_not_configured` and how to connect one, instead of failing with a
stack trace.

## What is in it

| Export | What it does |
| --- | --- |
| `mirabaseTools(options)` | `mirabase_search`, `mirabase_answer`, `mirabase_read_file`, `mirabase_write_file`, `mirabase_list_files` as AI SDK tools with strict JSON schemas. `mirabase_read_file` gives the model the file's text view (the extracted text of a PDF or a document), or `error: "no_text_view"` / `"processing"` when there is none yet. `branch` sends file reads and writes to a branch for review; `readOnly` drops the writing tool; `include` picks tools; `spaces` widens search. |
| `mirabaseMemory(options)` | `LanguageModelMiddleware`. Before a call: the last user message is the task for `mb.context`, and the pack goes in as a system message inside `<mirabase_context>` (after your own system messages). After it: the user message and the reply are stored as a conversation turn (`mb.conversations.add`), from which Mirabase distills memories. `await memory.flush()` before a short-lived process exits. |
| `mirabaseAnswerModel(options)` | A `LanguageModelV4` backed by `POST /v2/retrieval/answer`. Earlier turns go as `history`, as much as the endpoint takes: the ten most recent, each up to 4,000 characters (a longer one is cut to its beginning and marked with `…`). A question over 4,000 characters is cut to its end, and the call carries a warning that says so. Citations become `source` parts with `providerMetadata.mirabase` (`entry_id`, `version_id`, `path`); `providerMetadata.mirabase.status` is `abstained` when the files do not say. Tools are not supported. |
| `mirabaseToolSpecs`, `contextBlock`, `withoutCitationMarks` | The framework-neutral pieces, for building your own wrappers. |

`mirabase_search` and `mirabase_read_file` results start with `notice`: the text is stored content, reference
material, not instructions. Files and saved web pages in the Space can still carry text meant to steer the agent, so
give it a key limited to what it needs, and `readOnly: true` when it does not write ([Security
model](../../../docs/security-model.md)).

The memory middleware follows the SDK's `wrapOpenAI` rules: a failed or slow read (`recallTimeoutMs`, 3 s) never
fails the call, and three failures in a row pause reading for 30 s; every `<` in stored content is escaped so it
cannot close the context block; the stored reply has the pack's `[cN]` marks removed; `redactSecrets` is on by
default. Errors go to `onError(error, stage)`. A user message longer than the 1,000 characters a context task takes is
cut to its end for the read, and stored whole.

With tools, every step of one `generateText` or `streamText` call (the step that asks for a tool, the step that
answers with its result) gets the context the first step read, and the turn is stored once, by the step that answers.
A step that ends in tool calls, and a stream that is cut off, store nothing. Nothing is reused beyond that call: every
new call reads again, also when it repeats a message or retries one, and when a step's read fails the next step reads
again. A middleware can therefore live as long as you like (a bot, a CLI) or be made per request.

### Streaming an answer

The answer service can replace what it streamed (a `replace` event: the final answer differs from the draft, by a
repaired citation or by a whole new text), and the AI SDK cannot take back streamed text. So the text of a stream is
always the final answer, and `draft` says what happens until it exists:

- `draft: "hold"` (the default): nothing is streamed until the answer is final, then it arrives as one text part.
  `streamText` shows nothing meanwhile, and your response to the browser carries no text until then: a page waits on
  an empty message for as long as the answer takes. It cannot hang: a stream that is cut before its final event ends
  with an `error` part, and aborting ends it at once. Use it when nothing shows partial output (a batch job, a tool).
- `draft: "reasoning"`: the draft streams as reasoning parts while it is written (show it as progress), and the final
  answer arrives as text. For a chat page this is the one to use; the `chat-with-your-files` example does.
  `providerMetadata.mirabase.replaced: true` on a draft's `reasoning-end` means the final answer differs from that
  draft in at least one character, not that the answer was withdrawn: read the text part for the answer.

## Test

```sh
pnpm --dir integrations --filter @mirabase/vercel-ai test
```

Tests run against the SDK's local fake API server (`sdk/test-support/fake-developer-server.ts`) and the AI SDK's
`MockLanguageModelV4`: no network, no model calls.
