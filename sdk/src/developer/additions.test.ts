import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { apiError, FakeDeveloperServer } from "../../test-support/fake-developer-server.js";
import { SseParser } from "./answer-stream.js";
import {
  type AnswerEvent,
  Mirabase,
  MirabaseConfigError,
  MirabaseConflictError,
  MirabaseConnectionError,
  MirabaseError,
  MirabaseNotFoundError,
  MirabasePermissionError,
  MirabaseRateLimitError,
  MirabaseServerError,
  MirabaseValidationError,
  SDK_VERSION,
} from "./index.js";

const ANSWER = "/v2/retrieval/answer";
const FINAL = { status: "answered", answer: "We ship on Friday [c1].", citations: [{ citation_id: "c1" }], pack_id: "pack_1" };

const event = (id: number, name: string, data: unknown) => `id: ${id}\nevent: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const START = event(1, "start", { request_id: "req_1", pack_id: "pack_1", evidence_count: 2, partial: false });
const WHOLE = `: stream open\n\n${START}${event(2, "delta", { text: "We ship " })}: ping\n\n${event(3, "delta", {
  text: "on Friday [c1].",
})}${event(4, "final", FINAL)}`;
const SSE = { "content-type": "text/event-stream; charset=utf-8" };

let server: FakeDeveloperServer;

function client(options: ConstructorParameters<typeof Mirabase>[0] = {}): Mirabase {
  return new Mirabase({ apiKey: "mb_live_test", baseUrl: server.url, sleep: async () => {}, ...options });
}

function pieces(text: string, size: number): string[] {
  const out: string[] = [];
  for (let index = 0; index < text.length; index += size) out.push(text.slice(index, index + size));
  return out;
}

async function collect(iterable: AsyncIterable<AnswerEvent>): Promise<AnswerEvent[]> {
  const events: AnswerEvent[] = [];
  for await (const item of iterable) events.push(item);
  return events;
}

async function rejection(call: Promise<unknown>): Promise<unknown> {
  return call.then(
    () => {
      throw new Error("expected a rejection");
    },
    (error: unknown) => error,
  );
}

async function until(condition: () => boolean): Promise<void> {
  for (let tries = 0; tries < 200 && !condition(); tries += 1) await new Promise((resolve) => setTimeout(resolve, 5));
  expect(condition()).toBe(true);
}

beforeEach(async () => {
  server = await new FakeDeveloperServer().start();
});

afterEach(async () => {
  await server.stop();
});

describe("SSE parser", () => {
  test("events survive any split of the text, with any line ending", () => {
    const text = `: stream open\n\n${event(1, "delta", { text: "周五发布 ✓" })}${event(2, "replace", {})}: ping\n\n`;
    const expected = [
      ["delta", JSON.stringify({ text: "周五发布 ✓" })],
      ["replace", "{}"],
    ];
    for (const wire of [text, text.split("\n").join("\r\n"), text.split("\n").join("\r")]) {
      for (let cut = 0; cut <= wire.length; cut += 1) {
        const parser = new SseParser();
        expect([...parser.feed(wire.slice(0, cut)), ...parser.feed(wire.slice(cut))]).toEqual(expected);
      }
    }
  });

  test("comments, ids and an unfinished block yield nothing; data lines join", () => {
    expect(new SseParser().feed(": ping\n\nid: 7\nretry: 5\n\n")).toEqual([]);
    expect(new SseParser().feed("event: final\ndata: {}\n")).toEqual([]);
    expect(new SseParser().feed("data:no space\n\ndata: a\ndata: b\n\n")).toEqual([
      ["message", "no space"],
      ["message", "a\nb"],
    ]);
  });
});

describe("answer.stream", () => {
  test("yields start, deltas and final; text follows along; the request asks for a stream", async () => {
    server.route("POST", ANSWER, { headers: SSE, chunks: pieces(WHOLE, 7) });
    const stream = client({ space: "spc_x" }).answer.stream("When do we ship?", { tier: "fast" });
    const events = await collect(stream);
    expect(events.map((item) => item.type)).toEqual(["start", "delta", "delta", "final"]);
    expect(events[0]).toMatchObject({ type: "start", request_id: "req_1", pack_id: "pack_1", evidence_count: 2 });
    expect(events[1]).toEqual({ type: "delta", text: "We ship " });
    expect(events[3]).toEqual({ type: "final", answer: FINAL });
    expect(stream.text).toBe("We ship on Friday [c1].");
    expect(await stream.finalAnswer()).toEqual(FINAL);
    const [sent] = server.to("POST", ANSWER);
    expect(JSON.parse(sent?.body.toString() ?? "")).toEqual({
      question: "When do we ship?",
      tier: "fast",
      space_ids: ["spc_x"],
      stream: true,
    });
    expect(sent?.headers.accept).toBe("text/event-stream");
  });

  test("UTF-8 split inside a character arrives whole", async () => {
    const text = event(1, "delta", { text: "周五发布" }) + event(2, "final", { ...FINAL, answer: "周五发布" });
    const bytes = new TextEncoder().encode(text);
    server.route("POST", ANSWER, { headers: SSE, chunks: [...bytes].map((byte) => Uint8Array.of(byte)) });
    const events = await collect(client().answer.stream("q"));
    expect(events[0]).toEqual({ type: "delta", text: "周五发布" });
  });

  test("replace empties the text; final sets it", async () => {
    const wire = event(1, "delta", { text: "draft" }) + event(2, "replace", {}) + event(3, "final", FINAL);
    server.route("POST", ANSWER, { headers: SSE, chunks: [wire] });
    const stream = client().answer.stream("q");
    const seen: string[] = [];
    for await (const item of stream) seen.push(`${item.type}:${stream.text}`);
    expect(seen).toEqual(["delta:draft", "replace:", `final:${FINAL.answer}`]);
  });

  test("an unknown event is skipped", async () => {
    server.route("POST", ANSWER, { headers: SSE, chunks: [event(1, "sources", { a: 1 }) + event(2, "final", FINAL)] });
    expect((await collect(client().answer.stream("q"))).map((item) => item.type)).toEqual(["final"]);
  });

  test("an error event throws the error class its status names, with the envelope", async () => {
    const envelope = { error: { code: "model_failed", type: "server", status: 502, message: "model failed", request_id: "req_e", retryable: true } };
    server.route("POST", ANSWER, { headers: SSE, chunks: [event(1, "delta", { text: "x" }) + event(2, "error", envelope)] });
    const error = await rejection(collect(client().answer.stream("q")));
    expect(error).toBeInstanceOf(MirabaseServerError);
    expect(error).toMatchObject({ status: 502, code: "model_failed", type: "server", requestId: "req_e", body: envelope });
  });

  test("a stream that ends without final is a connection error, never a parse error", async () => {
    server.route("POST", ANSWER, { headers: SSE, chunks: [event(1, "delta", { text: "We ship" })] });
    const error = await rejection(client().answer.stream("q").finalAnswer());
    expect(error).toBeInstanceOf(MirabaseConnectionError);
    expect((error as MirabaseError).message).toContain("ended before its final event");

    server.route("POST", ANSWER, { headers: SSE, chunks: ["event: final\ndata: {not json\n\n"] });
    expect(await rejection(client().answer.stream("q").finalAnswer())).toBeInstanceOf(MirabaseConnectionError);
  });

  test("a failure before the stream opens is the ordinary HTTP error; a 429 is retried", async () => {
    server
      .queue("POST", ANSWER, apiError(429, "rate_limited", { limit: "concurrency" }))
      .route("POST", ANSWER, { headers: SSE, chunks: [event(1, "final", FINAL)] });
    expect(await client().answer.stream("q").finalAnswer()).toEqual(FINAL);
    expect(server.to("POST", ANSWER)).toHaveLength(2);

    server.queue("POST", ANSWER, apiError(403, "forbidden"));
    const error = await rejection(collect(client().answer.stream("q")));
    expect(error).toBeInstanceOf(MirabasePermissionError);
  });

  test("a JSON answer where a stream was asked for is the final event", async () => {
    server.route("POST", ANSWER, { json: FINAL });
    expect(await collect(client().answer.stream("q"))).toEqual([{ type: "final", answer: FINAL }]);
  });

  test("aborting a JSON fallback at the headers preserves the caller's reason", async () => {
    server.route("POST", ANSWER, { json: FINAL });
    const caller = new AbortController();
    const stream = client().answer.stream("q", {
      signal: caller.signal,
      onResponse: () => caller.abort(new Error("caller gave up")),
    });
    expect(await rejection(collect(stream))).toBe(caller.signal.reason);
    expect(stream.text).toBe("");
  });

  test("a close during open releases a response that arrives later", async () => {
    let released = false;
    const body = new ReadableStream<Uint8Array>({ cancel() { released = true; } });
    const mb = client({ fetch: async () => new Response(body, { headers: SSE }) });
    const stream = mb.answer.stream("q", { onResponse: () => stream.close() });
    expect(await collect(stream)).toEqual([]);
    expect(released).toBe(true);
  });

  test.each(["close", "abort"])("%s while reading a JSON fallback discards the answer", async (action) => {
    const caller = new AbortController();
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (action === "close") stream.close();
        else caller.abort(new Error("caller gave up"));
        controller.enqueue(new TextEncoder().encode(JSON.stringify(FINAL)));
        controller.close();
      },
    }, { highWaterMark: 0 });
    const mb = client({ fetch: async () => new Response(body, { headers: { "content-type": "application/json" } }) });
    const stream = mb.answer.stream("q", { signal: caller.signal });
    if (action === "close") expect(await collect(stream)).toEqual([]);
    else expect(await rejection(collect(stream))).toBe(caller.signal.reason);
    expect(stream.text).toBe("");
  });

  test("an abort during the last read wins over end of input", async () => {
    const caller = new AbortController();
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        caller.abort(new Error("caller gave up"));
        controller.close();
      },
    }, { highWaterMark: 0 });
    const mb = client({ fetch: async () => new Response(body, { headers: SSE }) });
    const stream = mb.answer.stream("q", { signal: caller.signal });
    expect(await rejection(collect(stream))).toBe(caller.signal.reason);
  });

  test("leaving the loop early closes the connection", async () => {
    server.route("POST", ANSWER, { headers: SSE, chunks: [START, event(2, "delta", { text: "a" })], keepOpen: true });
    const stream = client().answer.stream("q");
    for await (const item of stream) {
      if (item.type === "start") break;
    }
    await until(() => server.clientClosed === 1);
    expect(await rejection(stream.finalAnswer())).toBeInstanceOf(MirabaseConfigError);
  });

  test("close() discards buffered events and keeps the last draft", async () => {
    const stream = client({ fetch: async () => new Response(WHOLE, { headers: SSE }) }).answer.stream("q");
    const seen: string[] = [];
    for await (const item of stream) {
      seen.push(item.type);
      if (item.type === "delta") stream.close();
    }
    expect(seen).toEqual(["start", "delta"]);
    expect(stream.text).toBe("We ship ");
    await expect(stream.finalAnswer()).rejects.toMatchObject({ code: "stream_closed" });
  });

  test.each([
    ["buffered events", WHOLE],
    ["end of input", START],
  ])("aborting before %s rejects with the caller's reason", async (_case, body) => {
    const controller = new AbortController();
    const mb = client({ fetch: async () => new Response(body, { headers: SSE }) });
    const stream = mb.answer.stream("q", { signal: controller.signal });
    const events = stream[Symbol.asyncIterator]();
    expect(await events.next()).toMatchObject({ value: { type: "start" } });
    controller.abort(new Error("caller gave up"));
    await expect(events.next()).rejects.toBe(controller.signal.reason);
    expect(stream.text).toBe("");
  });

  test("close() and the caller's signal stop a stream that is waiting for data", async () => {
    server.route("POST", ANSWER, { headers: SSE, chunks: [START], keepOpen: true });
    const stream = client().answer.stream("q");
    const reading = collect(stream);
    await until(() => server.requests.length === 1);
    await new Promise((resolve) => setTimeout(resolve, 20));
    stream.close();
    expect((await reading).map((item) => item.type)).toEqual(["start"]);
    await until(() => server.clientClosed === 1);

    const controller = new AbortController();
    const second = collect(client().answer.stream("q", { signal: controller.signal }));
    await until(() => server.requests.length === 2);
    await new Promise((resolve) => setTimeout(resolve, 20));
    controller.abort(new Error("caller gave up"));
    expect(await rejection(second)).toMatchObject({ message: "caller gave up" });
    await until(() => server.clientClosed === 2);
  });

  test("nothing is sent until the stream is read", async () => {
    server.route("POST", ANSWER, { headers: SSE, chunks: [event(1, "final", FINAL)] });
    const stream = client().answer.stream("q");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(server.requests).toHaveLength(0);
    await stream.finalAnswer();
    expect(server.requests).toHaveLength(1);
  });
});

describe("answer with stream: true", () => {
  test("is refused before anything is sent, never a JSON parse error", async () => {
    const mb = client();
    const error = await rejection(mb.answer("q", { stream: true } as never));
    expect(error).toBeInstanceOf(MirabaseConfigError);
    expect(error).toMatchObject({ code: "stream_not_supported", action: "use_answer_stream" });
    expect(() => mb.answer.stream("q", { stream: true } as never)).toThrow(MirabaseConfigError);
    expect(server.requests).toHaveLength(0);
  });
});

describe("a Space for each end user", () => {
  test("spaces.ensure sends PUT /v2/spaces/ext:<id>, with a body only when there is something to say", async () => {
    server.route("PUT", "/v2/spaces/ext%3Auser-42", { status: 201, json: { id: "spc_42", external_id: "user-42" } });
    const mb = client();
    expect((await mb.spaces.ensure("user-42", { name: "Ada" })).id).toBe("spc_42");
    await mb.spaces.ensure("user-42");
    const [first, second] = server.to("PUT", "/v2/spaces/ext%3Auser-42");
    expect(JSON.parse(first?.body.toString() ?? "")).toEqual({ name: "Ada" });
    expect(second?.body.toString()).toBe("");
  });

  test("spaceFor pins a client to that Space, and is retried like any safe call", async () => {
    server
      .queue("PUT", "/v2/spaces/ext%3Auser-42", apiError(503, "unavailable"))
      .route("PUT", "/v2/spaces/ext%3Auser-42", { json: { id: "spc_42" } })
      .route("POST", "/v2/retrieval/search", { json: { data: [] } })
      .route("PUT", "/v2/spaces/spc_42/files", { status: 201, json: { entry: { id: "ent_1" }, version_id: "v" } });
    const user = await client().spaceFor("user-42");
    await user.search("plan");
    await user.files.write("/a.md", "a");
    expect(JSON.parse(server.to("POST", "/v2/retrieval/search")[0]?.body.toString() ?? "")).toEqual({
      query: "plan",
      space_ids: ["spc_42"],
    });
    expect(server.to("PUT", "/v2/spaces/spc_42/files")).toHaveLength(1);
    expect(server.to("GET", "/v2/spaces/default")).toHaveLength(0);
  });
});

describe("conversations.add", () => {
  test("is ingest with kind conversation, and waits when asked", async () => {
    server.route("POST", "/v2/spaces/spc_x/ingest", { status: 202, json: { entry_id: "ent_1", job_id: "job_1" } });
    const messages = [
      { role: "user" as const, content: "We ship on Friday." },
      { role: "assistant" as const, content: "Noted." },
    ];
    const receipt = await client().conversations.add(messages, {
      sessionId: "chat-42",
      space: "spc_x",
      redactSecrets: true,
      waitSeconds: 5,
      idempotencyKey: "retry-1",
    });
    expect(receipt.job_id).toBe("job_1");
    const [sent] = server.to("POST", "/v2/spaces/spc_x/ingest");
    expect(JSON.parse(sent?.body.toString() ?? "")).toEqual({
      kind: "conversation",
      session_id: "chat-42",
      messages,
      redact_secrets: true,
    });
    expect(sent?.headers.prefer).toBe("wait=5");
    expect(sent?.headers["idempotency-key"]).toBe("retry-1");
  });

  test("waits for memories and names their language when asked; the changes can be read later", async () => {
    const changes = [{ event: "added" as const, id: "distill:ent_1:f", kind: "event", text: "Ships on Friday.", status: "confirmed" as const }];
    server.route("POST", "/v2/spaces/spc_x/ingest", {
      status: 202, json: { entry_id: "ent_1", job_id: "job_1", memory: { state: "ready", count: 1 }, memory_changes: changes },
    });
    server.route("GET", "/v2/entries/ent_1/processing", { json: { entry_id: "ent_1", memory: { state: "ready", count: 1 }, memory_changes: changes } });
    const receipt = await client().conversations.add([{ role: "user", content: "We ship on Friday." }], {
      sessionId: "chat-42", space: "spc_x", memoryOutputLanguage: "zh-CN", waitSeconds: 5, waitForMemoriesSeconds: 20,
    });
    expect(receipt.memory_changes).toEqual(changes);
    const [sent] = server.to("POST", "/v2/spaces/spc_x/ingest");
    expect(JSON.parse(sent?.body.toString() ?? "").memory_output_language).toBe("zh-CN");
    expect(sent?.headers.prefer).toBe("wait=20; for=memories");
    expect(await client().entries.memoryChanges("ent_1")).toEqual(changes);
    expect(server.to("GET", "/v2/entries/ent_1/processing")[0]?.query.get("include")).toBe("memory_changes");
  });
});

describe("search with output memories", () => {
  test("sends output and returns the statements, not the empty hit list", async () => {
    const memories = [{ id: "distill:ent_1:f", kind: "event", text: "Ships on Friday.", entry_id: "ent_1" }];
    server.route("POST", "/v2/retrieval/search", { json: { data: [], memories, trace_id: "trc_1", partial: false } });
    const found = await client().search("when do we ship", { output: "memories" });
    expect([...found]).toEqual(memories);
    expect(found.traceId).toBe("trc_1");
    expect(found.partial).toBe(false);
    expect(JSON.parse(server.to("POST", "/v2/retrieval/search")[0]?.body.toString() ?? "").output).toBe("memories");
  });
});

describe("errors", () => {
  test("the class follows the status; type, limit, errors and the body are kept", async () => {
    const cases: [number, string, new (...args: never[]) => MirabaseError][] = [
      [400, "invalid_json", MirabaseValidationError],
      [404, "not_found", MirabaseNotFoundError],
      [409, "conflict", MirabaseConflictError],
      [412, "precondition_failed", MirabaseConflictError],
      [500, "internal", MirabaseServerError],
    ];
    for (const [status, code, Class] of cases) {
      server.queue("GET", "/v2/whoami", apiError(status, code, { retryable: false }));
      const error = await rejection(client({ maxRetries: 0 }).whoami());
      expect(error).toBeInstanceOf(Class);
      expect(error).toBeInstanceOf(MirabaseError);
    }

    const errors = [
      { field: "query", code: "validation_error", message: "query is required" },
      { field: "colour", code: "validation_error", message: "unknown field: colour" },
    ];
    server.queue("GET", "/v2/whoami", apiError(422, "validation_error", { type: "invalid_request", field: "query", errors }));
    const invalid = await rejection(client().whoami());
    expect(invalid).toBeInstanceOf(MirabaseValidationError);
    expect(invalid).toMatchObject({ type: "invalid_request", field: "query", errors });
    expect((invalid as MirabaseError).body).toMatchObject({ error: { code: "validation_error" } });

    server.route("GET", "/v2/whoami", {
      ...apiError(429, "rate_limited", { limit: "concurrency", retryable: false }),
      headers: { "retry-after": "2" },
    });
    const limited = await rejection(client().whoami());
    expect(limited).toBeInstanceOf(MirabaseRateLimitError);
    expect(limited).toMatchObject({ limit: "concurrency", retryAfterSeconds: 2 });
  });

  test("a connection failure names the origin, the call and the reason, not an operation id", async () => {
    const mb = new Mirabase({ apiKey: "mb_live_test", baseUrl: "http://127.0.0.1:9", maxRetries: 0 });
    const error = await rejection(mb.whoami());
    expect(error).toBeInstanceOf(MirabaseConnectionError);
    expect((error as MirabaseError).message).toMatch(/^Could not reach http:\/\/127\.0\.0\.1:9 \(GET \/v2\/whoami\): \S/);
    expect((error as MirabaseError).message).not.toContain("Identity_whoami");
  });
});

describe("search", () => {
  test("an empty search can still lead to its retrieval trace", async () => {
    server.route("POST", "/v2/retrieval/search", { json: { data: [], trace_id: "trc_empty", partial: false } });
    server.route("GET", "/v2/retrieval/traces/trc_empty", {
      json: { id: "trc_empty", kind: "search", created_at: "2026-01-01T00:00:00Z", citations: [], summary: { final_count: 0 } },
    });
    const mb = client();
    const hits = await mb.search("q");
    expect(JSON.stringify(hits)).toBe("[]");
    if (!hits.traceId) throw new Error("Expected a trace ID");
    const trace = await mb.requestLogs.trace(hits.traceId);
    expect(trace.id).toBe("trc_empty");
  });

  test("the hits carry trace_id and partial without changing the array", async () => {
    const hit = { entry_id: "ent_1", text: "t" };
    server.route("POST", "/v2/retrieval/search", { json: { data: [hit], trace_id: "trc_1", partial: true } });
    const hits = await client().search("q");
    expect(hits).toEqual([hit]);
    expect(hits.traceId).toBe("trc_1");
    expect(hits.partial).toBe(true);
    expect(hits.pendingProcessing).toBeUndefined();
    expect(JSON.stringify(hits)).toBe(JSON.stringify([hit]));
  });

  test("pending_processing comes back as pendingProcessing when the response has it", async () => {
    const hit = { entry_id: "ent_1", text: "t" };
    const pending = { entries: 2 };
    server.route("POST", "/v2/retrieval/search", {
      json: { data: [hit], trace_id: "trc_1", partial: false, pending_processing: pending },
    });
    const hits = await client().search("q");
    expect(hits.pendingProcessing).toEqual(pending);
    expect(JSON.stringify(hits)).toBe(JSON.stringify([hit]));
  });
});

describe("pagination", () => {
  for (const cursors of [["a", "a"], ["a", "b", "a"]]) {
    test(`tree.snapshot stops on a repeated cursor (${cursors.join(" -> ")})`, async () => {
      const path = "/v2/spaces/spc_1/tree";
      for (const next_cursor of cursors) {
        server.queue("GET", path, { json: { data: [], changes_cursor: "ch1", next_cursor } });
      }
      await expect(client({ space: "spc_1" }).tree.snapshot()).rejects.toMatchObject({
        code: "pagination_cursor_repeated",
        retryable: false,
      });
      expect(server.to("GET", path)).toHaveLength(cursors.length);
    });

    test(`usage stops on a repeated cursor (${cursors.join(" -> ")})`, async () => {
      for (const next_cursor of cursors) {
        server.queue("GET", "/v2/usage", { json: { data: [], next_cursor } });
      }
      await expect(client().usage()).rejects.toMatchObject({ code: "pagination_cursor_repeated", retryable: false });
      expect(server.to("GET", "/v2/usage")).toHaveLength(cursors.length);
    });
  }

  test("a next_cursor the list already gave stops the walk with an error instead of looping", async () => {
    server.route("GET", "/v2/entries", { json: { data: [{ id: "ent_1" }], next_cursor: "cur_1" } });
    const error = await client().entries.list().toArray().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(MirabaseError);
    expect((error as MirabaseError).code).toBe("pagination_cursor_repeated");
    expect(server.to("GET", "/v2/entries")).toHaveLength(2);
  });

  test("distinct cursors are followed to the end", async () => {
    server
      .queue("GET", "/v2/entries", { json: { data: [{ id: "ent_1" }], next_cursor: "cur_1" } })
      .queue("GET", "/v2/entries", { json: { data: [{ id: "ent_2" }], next_cursor: "cur_2" } })
      .queue("GET", "/v2/entries", { json: { data: [{ id: "ent_3" }] } });
    expect((await client().entries.list().toArray()).map((entry) => entry.id)).toEqual(["ent_1", "ent_2", "ent_3"]);
  });
});

describe("the API key", () => {
  const KEY = "mb_live_SECRETSECRETSECRET";

  test("never appears when the client, a pinned client or an error is serialised or inspected", async () => {
    const { inspect } = await import("node:util");
    const mb = new Mirabase({ apiKey: KEY, baseUrl: "http://127.0.0.1:9", maxRetries: 0 });
    const shown = (value: unknown): string[] => [
      JSON.stringify(value) ?? "",
      inspect(value),
      inspect(value, { depth: Number.POSITIVE_INFINITY, showHidden: true, getters: true }),
      String(value),
      JSON.stringify({ ...(value as object) }) ?? "",
    ];
    for (const value of [mb, mb.space("spc_1"), mb.files, mb.entries, mb.conversations]) {
      for (const text of shown(value)) expect(text).not.toContain(KEY);
    }
    const error = await mb.search("x").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(MirabaseConnectionError);
    for (const text of [...shown(error), (error as Error).message, (error as Error).stack ?? ""]) expect(text).not.toContain(KEY);
  });

  test("is still sent as the bearer token", async () => {
    server.route("GET", "/v2/whoami", { json: { tenant_id: "t" } });
    await new Mirabase({ apiKey: KEY, baseUrl: server.url }).whoami();
    expect(server.to("GET", "/v2/whoami")[0]?.headers["authorization"]).toBe(`Bearer ${KEY}`);
  });

  // A key with a line break or a NUL in it reached `fetch`, which refuses the header with a message
  // that quotes its whole value: `Headers.append: "Bearer <the key>" is an invalid header value.` That message, with
  // the key, was the `MirabaseConnectionError` every caller logs.
  const BAD_KEYS: readonly (readonly [string, string, RegExp])[] = [
    ["a line break inside", "mb_live_SECRET\nSECRETSECRET", /a line break in it \(at character 15 of 27\)/u],
    ["a carriage return inside", "mb_live_SECRET\rSECRETSECRET", /a line break/u],
    ["a second line", `${KEY}\nMIRABASE_SPACE=spc_1`, /a line break/u],
    ["a NUL", `${KEY}\0`, /a control character in it \(at character 27 of 27\)/u],
    ["a NUL inside", "mb_live_SECRET\0SECRETSECRET", /a control character/u],
    ["a DEL", `${KEY}\u007f`, /a control character/u],
    ["a space inside", "mb_live_SECRET SECRETSECRET", /a space/u],
    ["a tab inside", "mb_live_SECRET\tSECRETSECRET", /a space/u],
    ["a character that is not ASCII", `${KEY}\u00e9`, /not ASCII/u],
    ["a byte order mark", `\ufeff${KEY}`, /not ASCII in it \(at character 1 of 27\)/u],
    ["a no-break space at the end", `${KEY}\u00a0`, /not ASCII/u],
    ["a line separator", `${KEY}\u2028`, /not ASCII/u],
  ];

  test.each(BAD_KEYS)("with %s is refused when the client is made, by an error without the key", async (_name, key, says) => {
    const { inspect } = await import("node:util");
    let thrown: unknown;
    try {
      new Mirabase({ apiKey: key, baseUrl: server.url, maxRetries: 0 });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(MirabaseConfigError);
    const error = thrown as MirabaseConfigError;
    expect([error.code, error.action, error.status]).toEqual(["invalid_api_key", "check_api_key", 0]);
    expect(error.message).toMatch(says);
    // No part of the key, in any way the error is printed.
    for (const text of [error.message, error.stack ?? "", String(error), JSON.stringify(error), inspect(error, { depth: Number.POSITIVE_INFINITY, showHidden: true })]) {
      expect(text).not.toContain("SECRET");
      expect(text).not.toContain("mb_live");
    }
    // Nothing was sent.
    expect(server.requests).toHaveLength(0);
  });

  test("from the environment is checked the same way", () => {
    const before = process.env["MIRABASE_API_KEY"];
    process.env["MIRABASE_API_KEY"] = "mb_live_SECRET\nSECRETSECRET";
    try {
      expect(() => new Mirabase({ baseUrl: server.url })).toThrow(/a line break/u);
      process.env["MIRABASE_API_KEY"] = " \n";
      expect(() => new Mirabase({ baseUrl: server.url })).toThrow(/^No API key\. Pass apiKey or set MIRABASE_API_KEY\.$/u);
    } finally {
      if (before === undefined) delete process.env["MIRABASE_API_KEY"];
      else process.env["MIRABASE_API_KEY"] = before;
    }
  });

  test.each([
    ["a line break at the end", `${KEY}\n`],
    ["CR LF at the end", `${KEY}\r\n`],
    ["spaces and tabs around it", ` \t${KEY} \t`],
    ["line breaks around it", `\n\n${KEY}\n\n`],
  ])("with %s is the key without it: read from a file or a secret, it works", async (_name, key) => {
    server.route("GET", "/v2/whoami", { json: { tenant_id: "t" } });
    await new Mirabase({ apiKey: key, baseUrl: server.url }).whoami();
    expect(server.to("GET", "/v2/whoami")[0]?.headers["authorization"]).toBe(`Bearer ${KEY}`);
  });

  test("every printable ASCII character is allowed, and something that is not a string is refused", async () => {
    const printable = Array.from({ length: 0x7e - 0x21 + 1 }, (_unused, index) => String.fromCharCode(0x21 + index)).join("");
    server.route("GET", "/v2/whoami", { json: { tenant_id: "t" } });
    await new Mirabase({ apiKey: printable, baseUrl: server.url }).whoami();
    expect(server.to("GET", "/v2/whoami")[0]?.headers["authorization"]).toBe(`Bearer ${printable}`);
    expect(() => new Mirabase({ apiKey: 12345 as unknown as string, baseUrl: server.url })).toThrow(/must be a string/u);
  });
});

describe("version", () => {
  // A release candidate is `X.Y.Z-rc.N` here and `X.Y.ZrcN` in Python (PEP 440); nothing else is a valid SDK version.
  const pythonSpelling = (version: string): string => {
    const match = /^(\d+\.\d+\.\d+)(?:-rc\.(\d+))?$/u.exec(version);
    if (match === null) throw new Error(`${version} is neither X.Y.Z nor X.Y.Z-rc.N`);
    return match[2] === undefined ? (match[1] as string) : `${match[1]}rc${match[2]}`;
  };

  test("Node sends mirabase-node/<version>, and the two SDKs carry the same version", async () => {
    server.route("GET", "/v2/whoami", { json: { tenant_id: "t" } });
    await client().whoami();
    expect(server.requests[0]?.headers["user-agent"]).toBe(`mirabase-node/${SDK_VERSION}`);
    const python = readFileSync(new URL("../../../sdk-python/src/mirabase/_version.py", import.meta.url), "utf8");
    expect(python).toContain(`__version__ = "${pythonSpelling(SDK_VERSION)}"`);
    const pyproject = readFileSync(new URL("../../../sdk-python/pyproject.toml", import.meta.url), "utf8");
    expect(pyproject).toContain(`version = "${pythonSpelling(SDK_VERSION)}"`);
  });

  test("release candidates map to PEP 440, and other pre-release labels are refused", () => {
    expect(pythonSpelling("0.3.0")).toBe("0.3.0");
    expect(pythonSpelling("0.3.0-rc.1")).toBe("0.3.0rc1");
    expect(pythonSpelling("1.10.2-rc.12")).toBe("1.10.2rc12");
    expect(() => pythonSpelling("0.3.0-beta.1")).toThrow();
    expect(() => pythonSpelling("0.3.0rc1")).toThrow();
  });
});

describe("Space aliases as REST names them", () => {
  test("spaceId addresses a Space like space, and spaceIds reads Spaces like spaces", async () => {
    server
      .route("PUT", "/v2/spaces/spc_a/files", { status: 201, json: { entry: { id: "ent_1" }, version_id: "v" } })
      .route("POST", "/v2/retrieval/search", { json: { data: [] } })
      .route("POST", "/v2/retrieval/context", { json: { items: [], tokens_used: 0, budget_tokens: 2500, partial: false } });
    const mb = client();
    await mb.files.write("/a.md", "a", { spaceId: "spc_a" });
    await mb.search("plan", { spaceIds: ["spc_a", "spc_b"] });
    await mb.context("plan", { spaceId: "spc_c" });
    expect(server.to("PUT", "/v2/spaces/spc_a/files")).toHaveLength(1);
    expect(JSON.parse(server.to("POST", "/v2/retrieval/search")[0]?.body.toString() ?? "").space_ids).toEqual(["spc_a", "spc_b"]);
    const context = JSON.parse(server.to("POST", "/v2/retrieval/context")[0]?.body.toString() ?? "");
    expect(context.space_ids).toEqual(["spc_c"]);
    expect(context).not.toHaveProperty("spaceId");
  });

  test("the client option spaceId pins the client", async () => {
    server.route("POST", "/v2/retrieval/search", { json: { data: [] } });
    await client({ spaceId: "spc_p" }).search("plan");
    expect(JSON.parse(server.to("POST", "/v2/retrieval/search")[0]?.body.toString() ?? "").space_ids).toEqual(["spc_p"]);
  });

  test("two spellings that disagree are an error, before any request", async () => {
    const mb = client();
    const one = await rejection(mb.files.write("/a.md", "a", { space: "spc_a", spaceId: "spc_b" }));
    expect(one).toBeInstanceOf(MirabaseConfigError);
    expect((one as MirabaseConfigError).code).toBe("conflicting_space");
    const many = await rejection(mb.search("plan", { spaces: ["spc_a"], spaceIds: ["spc_b"] }));
    expect((many as MirabaseConfigError).code).toBe("conflicting_spaces");
    expect(server.to("PUT", "/v2/spaces/spc_a/files")).toHaveLength(0);
    // The same value under both spellings is accepted.
    server.route("POST", "/v2/retrieval/search", { json: { data: [] } });
    await mb.search("plan", { spaces: ["spc_a"], spaceIds: ["spc_a"] });
  });
});
