/**
 * The Vercel AI SDK answering from your files, with no model key of your own: `mirabaseAnswerModel` is an AI SDK model
 * whose answers come from Mirabase, and every citation arrives as a `source` part.
 *
 *   export MIRABASE_API_KEY=...          # and MIRABASE_API_URL for a local stack
 *   node --experimental-strip-types examples/answer-with-citations.ts
 *
 * It writes two short notes to a Space, asks one question with `generateText` and another with `streamText`, and
 * prints each answer and the path of every file it cites. An engine with no answer model connected answers
 * `answer_not_configured`; the example says so and how to connect one.
 */
import { Mirabase, MirabaseError } from "@mirabase/sdk/developer";
// The package by its own name, as your code would import it: Node resolves it to this checkout's build (`pnpm build`).
import { mirabaseAnswerModel } from "@mirabase/vercel-ai";
import { generateText, streamText } from "ai";

const mb = await new Mirabase().spaceFor("vercel-ai-example");

// `waitSeconds` holds each write until the file is indexed, so the question right after can find it.
await mb.files.write("/notes/launch.md", "The launch is on March 21.\nTina owns the launch checklist.\n", {
  contentType: "text/markdown",
  waitSeconds: 10,
});
await mb.files.write("/notes/pricing.md", "The Team plan costs $12 per seat each month.\n", {
  contentType: "text/markdown",
  waitSeconds: 10,
});

function citedPaths(sources: ReadonlyArray<{ readonly providerMetadata?: Record<string, Record<string, unknown>> | undefined }>): string[] {
  return sources.map((source) => String(source.providerMetadata?.["mirabase"]?.["path"] ?? "(no path)"));
}

/** The engine answers 503 `answer_not_configured` until a model is connected; the AI SDK may wrap the error. */
function notConfigured(error: unknown): boolean {
  for (let cause = error; cause instanceof Error; cause = cause.cause) {
    if (cause instanceof MirabaseError && cause.code === "answer_not_configured") return true;
  }
  return false;
}

try {
  const generated = await generateText({ model: mirabaseAnswerModel({ client: mb }), prompt: "When is the launch, and who owns the checklist?" });
  console.log("generateText:", generated.text);
  console.log("  cited:", citedPaths(generated.sources).join(", ") || "nothing");

  let failure: unknown;
  const streamed = streamText({
    model: mirabaseAnswerModel({ client: mb }),
    prompt: "How much does the Team plan cost?",
    onError: ({ error }) => {
      failure = error;
    },
  });
  process.stdout.write("streamText: ");
  for await (const delta of streamed.textStream) process.stdout.write(delta);
  process.stdout.write("\n");
  if (failure !== undefined) throw failure;
  console.log("  cited:", citedPaths(await streamed.sources).join(", ") || "nothing");
} catch (error) {
  if (!notConfigured(error)) throw error;
  console.log("The engine has no answer model connected (answer_not_configured), so it cannot answer yet.");
  console.log("Connect one with ./scripts/setup-models.sh (--provider stand-in needs no key), then run this again.");
  process.exitCode = 1;
}
