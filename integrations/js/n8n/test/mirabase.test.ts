import { type INodeProperties, makeDescription, NodeApiError } from "n8n-workflow";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { MirabaseApi } from "../credentials/MirabaseApi.credentials";
import { Mirabase, TOOL_DESCRIPTION, WRITE_OPERATIONS } from "../nodes/Mirabase/Mirabase.node";
import { REQUEST_LIMITS } from "../nodes/Mirabase/shared/limits";
import { API_KEY, apiError, binaryItem, FakeDeveloperServer, pickedSpace, run, searchSpaces } from "./harness";

let server: FakeDeveloperServer;

beforeEach(async () => {
  server = await new FakeDeveloperServer().start();
});

afterEach(async () => {
  await server.stop();
});

const receipt = { entry_id: "ent_1", version_id: "ver_2", path: "/notes/a.md", knowledge: { state: "pending" } };
const hit = (id: number, text: string) => ({
  entry_id: `ent_${id}`,
  version_id: `ver_${id}`,
  space_id: "spc_1",
  title: `${id}.md`,
  text,
  score: 0.9,
  citation_id: `c${id}`,
  path: `/notes/${id}.md`,
});
const json = (body: Buffer) => JSON.parse(body.toString("utf8")) as Record<string, unknown>;

describe("credential", () => {
  test("tests the key with GET /v2/whoami at the base URL, trailing slashes removed", () => {
    const credential = new MirabaseApi();
    expect(credential.test.request.url).toBe("/v2/whoami");
    const baseURL = String(credential.test.request.baseURL);
    expect(baseURL.startsWith("={{") && baseURL.endsWith("}}")).toBe(true);
    const evaluate = new Function("$credentials", `return (${baseURL.slice(3, -2)});`);
    expect(evaluate({ baseUrl: "http://127.0.0.1:4010//" })).toBe("http://127.0.0.1:4010");
    expect(evaluate({ baseUrl: "https://api.mirabase.io" })).toBe("https://api.mirabase.io");
  });

  test("sends the key as a bearer token, and defaults to Mirabase Cloud", () => {
    const credential = new MirabaseApi();
    expect(credential.authenticate.properties.headers).toEqual({ Authorization: "=Bearer {{$credentials.apiKey}}" });
    expect(credential.properties.find((p) => p.name === "baseUrl")?.default).toBe("https://api.mirabase.io");
    expect(credential.properties.find((p) => p.name === "apiKey")?.typeOptions).toEqual({ password: true });
  });

  test("the node asks for this credential", () => {
    expect(new Mirabase().description.credentials).toEqual([{ name: "mirabaseApi", required: true }]);
  });
});

describe("file", () => {
  test("write sends the text as the file's bytes to the Space, with the key", async () => {
    server.route("PUT", "/v2/spaces/default/files", { status: 201, json: receipt });
    const { items } = await run(`${server.url}/`, { resource: "file", operation: "write", path: "/notes/a.md", inputType: "text", text: "Ship on Friday." });

    const [request] = server.to("PUT", "/v2/spaces/default/files");
    expect(request?.query.get("path")).toBe("/notes/a.md");
    expect(request?.body.toString("utf8")).toBe("Ship on Friday.");
    expect(request?.headers["content-type"]).toBe("text/plain; charset=utf-8");
    expect(request?.headers.authorization).toBe(`Bearer ${API_KEY}`);
    expect(request?.headers.prefer).toBeUndefined();
    expect(items).toEqual([{ json: receipt, pairedItem: { item: 0 } }]);
  });

  test("write takes a binary file from the input, with its type, a wait and a version message", async () => {
    server.route("PUT", "/v2/spaces/spc_1/files", { json: { ...receipt, path: "/docs/plan.pdf" } });
    await run(
      server.url,
      {
        resource: "file",
        operation: "write",
        space: "spc_1",
        path: "/docs/plan.pdf",
        inputType: "binary",
        binaryPropertyName: "data",
        writeOptions: { waitSeconds: 3, message: "From the weekly export" },
      },
      [binaryItem("%PDF-1.7", "application/pdf", "plan.pdf")],
    );

    const [request] = server.to("PUT", "/v2/spaces/spc_1/files");
    expect(request?.body.toString("utf8")).toBe("%PDF-1.7");
    expect(request?.headers["content-type"]).toBe("application/pdf");
    expect(request?.headers.prefer).toBe("wait=3");
    expect(request?.query.get("message")).toBe("From the weekly export");
  });

  test("write keeps the wait within the 10 seconds the API accepts", async () => {
    server.route("PUT", "/v2/spaces/default/files", { json: receipt });
    await run(server.url, { resource: "file", operation: "write", path: "/a.md", inputType: "text", text: "x", writeOptions: { waitSeconds: 60 } });
    expect(server.to("PUT", "/v2/spaces/default/files")[0]?.headers.prefer).toBe("wait=10");
  });

  test("a Space given as ext:<external id> is sent as one path segment", async () => {
    server.route("PUT", "/v2/spaces/ext%3Auser%2F42/files", { json: receipt });
    await run(server.url, { resource: "file", operation: "write", space: " ext:user/42 ", path: "/a.md", inputType: "text", text: "x" });
    expect(server.to("PUT", "/v2/spaces/ext%3Auser%2F42/files")).toHaveLength(1);
  });

  test("read as text asks for the text view, a window of it when given, and keeps the path", async () => {
    const content = { entry_id: "ent_1", version_id: "ver_2", text: "Ship", truncated: true, next_offset: 4 };
    server.route("GET", "/v2/spaces/default/files", { json: content });
    const { items } = await run(server.url, { resource: "file", operation: "read", path: "/notes/a.md", readAs: "text", readOptions: { offset: 16000, maxChars: 4 } });

    const [request] = server.to("GET", "/v2/spaces/default/files");
    expect(Object.fromEntries(request?.query ?? [])).toEqual({ path: "/notes/a.md", view: "text", offset: "16000", max_chars: "4" });
    expect(items[0]?.json).toEqual({ path: "/notes/a.md", ...content });
  });

  test("read as text sends no window when none is set", async () => {
    server.route("GET", "/v2/spaces/default/files", { json: { text: "Ship" } });
    await run(server.url, { resource: "file", operation: "read", path: "/a.md", readAs: "text", readOptions: { offset: 0, maxChars: 0 } });
    expect(Object.fromEntries(server.to("GET", "/v2/spaces/default/files")[0]?.query ?? [])).toEqual({ path: "/a.md", view: "text" });
  });

  test("read as binary returns the stored bytes with their type, name and ETag", async () => {
    server.route("GET", "/v2/spaces/default/files", {
      headers: { "content-type": "image/png; charset=binary", etag: '"ver_7"' },
      chunks: [new Uint8Array([0x89, 0x50, 0x4e, 0x47])],
    });
    const { items } = await run(server.url, { resource: "file", operation: "read", path: "/img/logo.png", readAs: "binary", binaryPropertyName: "file" });

    expect(Object.fromEntries(server.to("GET", "/v2/spaces/default/files")[0]?.query ?? [])).toEqual({ path: "/img/logo.png" });
    expect(items[0]?.json).toEqual({ path: "/img/logo.png", etag: '"ver_7"' });
    expect(items[0]?.binary?.file).toEqual({
      data: Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString("base64"),
      mimeType: "image/png",
      fileName: "logo.png",
    });
  });

  test("list returns one item per entry and follows next_cursor with Return All", async () => {
    server
      .queue("GET", "/v2/spaces/default/tree", { json: { data: [{ path: "/a.md" }, { path: "/b.md" }], next_cursor: "cur_2", changes_cursor: "chg" } })
      .queue("GET", "/v2/spaces/default/tree", { json: { data: [{ path: "/c.md" }], changes_cursor: "chg" } });
    const { items } = await run(server.url, { resource: "file", operation: "list", folder: "/notes", recursive: true, returnAll: true });

    expect(items.map((item) => item.json.path)).toEqual(["/a.md", "/b.md", "/c.md"]);
    const [first, second] = server.to("GET", "/v2/spaces/default/tree");
    expect(Object.fromEntries(first?.query ?? [])).toEqual({ path: "/notes", limit: "100", recursive: "true" });
    expect(Object.fromEntries(second?.query ?? [])).toEqual({ path: "/notes", limit: "100", recursive: "true", cursor: "cur_2" });
  });

  test("list stops at Limit, asking for no more than it returns", async () => {
    server.route("GET", "/v2/spaces/default/tree", { json: { data: [{ path: "/a.md" }, { path: "/b.md" }], next_cursor: "cur_2", changes_cursor: "chg" } });
    const { items } = await run(server.url, { resource: "file", operation: "list", folder: "/", returnAll: false, limit: 2 });

    expect(items).toHaveLength(2);
    const requests = server.to("GET", "/v2/spaces/default/tree");
    expect(requests).toHaveLength(1);
    expect(requests[0]?.query.get("limit")).toBe("2");
    expect(requests[0]?.query.has("recursive")).toBe(false);
  });

  test("delete sends the path and returns the deletion", async () => {
    server.route("DELETE", "/v2/spaces/default/files", { json: { entry_id: "ent_1", deleted: true } });
    const { items } = await run(server.url, { resource: "file", operation: "delete", path: "/notes/a.md" });

    expect(server.to("DELETE", "/v2/spaces/default/files")[0]?.query.get("path")).toBe("/notes/a.md");
    expect(items[0]?.json).toEqual({ path: "/notes/a.md", entry_id: "ent_1", deleted: true });
  });

  test("a path that does not start with / is refused before any request", async () => {
    await expect(run(server.url, { resource: "file", operation: "read", path: "notes/a.md", readAs: "text" })).rejects.toThrow('Path must start with "/"');
    expect(server.requests).toHaveLength(0);
  });

  test("an empty Space is refused before any request", async () => {
    await expect(run(server.url, { resource: "file", operation: "delete", space: "  ", path: "/a.md" })).rejects.toThrow("Space is empty");
    expect(server.requests).toHaveLength(0);
  });
});

describe("retrieval", () => {
  test("search reads the Spaces given and returns one item per hit", async () => {
    server.route("POST", "/v2/retrieval/search", { json: { data: [hit(1, "Ship on Friday."), hit(2, "Tina owns it.")] } });
    const { items } = await run(server.url, {
      resource: "retrieval",
      operation: "search",
      spaces: "spc_1, spc_2,",
      query: "  when do we ship?  ",
      searchOptions: { limit: 5, path: "/notes", includeMemory: true },
    });

    const [request] = server.to("POST", "/v2/retrieval/search");
    expect(request?.headers["content-type"]).toBe("application/json");
    expect(json(request?.body ?? Buffer.alloc(0))).toEqual({
      query: "when do we ship?",
      space_ids: ["spc_1", "spc_2"],
      limit: 5,
      path: "/notes",
      include: ["memory"],
    });
    expect(items.map((item) => item.json.citation_id)).toEqual(["c1", "c2"]);
    expect(items.map((item) => item.pairedItem)).toEqual([{ item: 0 }, { item: 0 }]);
  });

  test("search sends a query the service would refuse for its length cut to its end", async () => {
    server.route("POST", "/v2/retrieval/search", { json: { data: [] } });
    const query = `${"a".repeat(REQUEST_LIMITS.searchQueryChars)} when do we ship?`;
    const { items } = await run(server.url, { resource: "retrieval", operation: "search", query });

    const sent = json(server.to("POST", "/v2/retrieval/search")[0]?.body ?? Buffer.alloc(0));
    expect(String(sent.query)).toHaveLength(REQUEST_LIMITS.searchQueryChars);
    expect(String(sent.query).endsWith("when do we ship?")).toBe(true);
    expect(sent.space_ids).toEqual(["default"]);
    expect(items).toEqual([]);
  });

  test("search with no Spaces leaves space_ids out", async () => {
    server.route("POST", "/v2/retrieval/search", { json: { data: [] } });
    await run(server.url, { resource: "retrieval", operation: "search", spaces: " , ", query: "ship" });
    expect(json(server.to("POST", "/v2/retrieval/search")[0]?.body ?? Buffer.alloc(0))).toEqual({ query: "ship" });
  });

  test("context sends the task, budget and purpose, and returns the pack", async () => {
    const pack = { pack_id: "trc_pack", items: [], rendered: { text: "Nothing found.", tokens: 3 } };
    server.route("POST", "/v2/retrieval/context", { json: pack });
    const { items } = await run(server.url, {
      resource: "retrieval",
      operation: "context",
      task: "Draft the launch email",
      contextOptions: { budgetTokens: 2000, purpose: "research" },
    });

    expect(json(server.to("POST", "/v2/retrieval/context")[0]?.body ?? Buffer.alloc(0))).toEqual({
      task: "Draft the launch email",
      space_ids: ["default"],
      budget_tokens: 2000,
      purpose: "research",
    });
    expect(items[0]?.json).toEqual(pack);
  });

  test("answer sends the question and the answer language, and returns the answer with its citations", async () => {
    const answer = { status: "answered", answer: "On Friday [c1].", citations: [hit(1, "Ship on Friday.")] };
    server.route("POST", "/v2/retrieval/answer", { json: answer });
    const { items } = await run(server.url, {
      resource: "retrieval",
      operation: "answer",
      question: "When do we ship?",
      answerOptions: { outputLanguage: "en" },
    });

    expect(json(server.to("POST", "/v2/retrieval/answer")[0]?.body ?? Buffer.alloc(0))).toEqual({
      question: "When do we ship?",
      space_ids: ["default"],
      output_language: "en",
    });
    expect(items[0]?.json).toEqual(answer);
  });

  test("an empty query is refused before any request", async () => {
    await expect(run(server.url, { resource: "retrieval", operation: "search", query: "   " })).rejects.toThrow("Query is empty");
    expect(server.requests).toHaveLength(0);
  });

  test("an empty task is refused before any request", async () => {
    await expect(run(server.url, { resource: "retrieval", operation: "context", task: "   " })).rejects.toThrow("Task is empty");
    expect(server.requests).toHaveLength(0);
  });

  test("an empty question is refused before any request", async () => {
    await expect(run(server.url, { resource: "retrieval", operation: "answer", question: "   " })).rejects.toThrow("Question is empty");
    expect(server.requests).toHaveLength(0);
  });
});

describe("errors", () => {
  test("an API error becomes the node's error, with Mirabase's message, code and status", async () => {
    server.route("GET", "/v2/spaces/default/files", apiError(404, "not_found"));
    const failure = await run(server.url, { resource: "file", operation: "read", path: "/missing.md", readAs: "text" }).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(NodeApiError);
    expect((failure as NodeApiError).message).toBe("not_found happened");
    expect((failure as NodeApiError).description).toBe("Mirabase error code: not_found");
    expect((failure as NodeApiError).httpCode).toBe("404");
  });

  test("an API error on a binary read keeps Mirabase's message too", async () => {
    server.route("GET", "/v2/spaces/default/files", apiError(403, "forbidden"));
    const failure = await run(server.url, { resource: "file", operation: "read", path: "/a.png", readAs: "binary", binaryPropertyName: "data" }).catch(
      (error: unknown) => error,
    );
    expect((failure as NodeApiError).message).toBe("forbidden happened");
  });

  test("a wrong key gets Mirabase's 401 message, as the error and as the Continue On Fail item", async () => {
    server.route("GET", "/v2/spaces/default/tree", apiError(401, "invalid_api_key"));
    const parameters = { resource: "file", operation: "list", folder: "/" };
    const failure = await run(server.url, parameters, undefined, { apiKey: "mb_wrong_key" }).catch((error: unknown) => error);

    expect(server.to("GET", "/v2/spaces/default/tree")[0]?.headers.authorization).toBe("Bearer mb_wrong_key");
    expect(failure).toBeInstanceOf(NodeApiError);
    expect((failure as NodeApiError).message).toBe("invalid_api_key happened");
    expect((failure as NodeApiError).description).toBe("Mirabase error code: invalid_api_key");
    expect((failure as NodeApiError).httpCode).toBe("401");

    const { items } = await run(server.url, parameters, undefined, { apiKey: "mb_wrong_key", continueOnFail: true });
    expect(items).toEqual([{ json: { error: "invalid_api_key happened" }, pairedItem: { item: 0 } }]);
  });

  test("with Continue On Fail, a failed item becomes an error item and the next item still runs", async () => {
    server
      .queue("POST", "/v2/retrieval/search", apiError(429, "rate_limited"))
      .queue("POST", "/v2/retrieval/search", { json: { data: [hit(1, "Ship on Friday.")] } });
    const { items } = await run(server.url, { resource: "retrieval", operation: "search", query: "ship" }, [{ json: {} }, { json: {} }], {
      continueOnFail: true,
    });

    expect(items).toEqual([
      { json: { error: "rate_limited happened" }, pairedItem: { item: 0 } },
      { json: hit(1, "Ship on Friday."), pairedItem: { item: 1 } },
    ]);
  });
});

describe("space picker", () => {
  test("a Space picked from the list is used as the Space", async () => {
    server.route("DELETE", "/v2/spaces/spc_7/files", { json: { deleted: true } });
    await run(server.url, { resource: "file", operation: "delete", space: pickedSpace("spc_7"), path: "/a.md" });
    expect(server.to("DELETE", "/v2/spaces/spc_7/files")).toHaveLength(1);
  });

  test("lists the Spaces the key can see, marks the default, and filters by name, ID or external ID", async () => {
    const spaces = [
      { id: "spc_1", name: "Team docs", is_default: true },
      { id: "spc_2", name: "Support", external_id: "acme" },
      { id: "spc_3", name: "Research" },
    ];
    server.route("GET", "/v2/spaces", { json: { data: spaces } });

    const all = await searchSpaces(server.url);
    expect(all.result).toEqual({
      results: [
        { name: "Team docs (default)", value: "spc_1" },
        { name: "Support", value: "spc_2" },
        { name: "Research", value: "spc_3" },
      ],
    });
    expect(server.to("GET", "/v2/spaces")[0]?.headers.authorization).toBe(`Bearer ${API_KEY}`);
    expect(server.to("GET", "/v2/spaces")[0]?.query.get("limit")).toBe("100");

    expect((await searchSpaces(server.url, "ACME")).result.results).toEqual([{ name: "Support", value: "spc_2" }]);
    expect((await searchSpaces(server.url, "spc_3")).result.results).toEqual([{ name: "Research", value: "spc_3" }]);
  });

  test("hands the next cursor to the editor, and sends it back for the next page", async () => {
    server
      .queue("GET", "/v2/spaces", { json: { data: [{ id: "spc_1", name: "A" }], next_cursor: "c2" } })
      .queue("GET", "/v2/spaces", { json: { data: [{ id: "spc_2", name: "B" }] } });

    const first = await searchSpaces(server.url);
    expect(first.result.paginationToken).toBe("c2");
    const second = await searchSpaces(server.url, undefined, "c2");
    expect(second.result).toEqual({ results: [{ name: "B", value: "spc_2" }] });
    expect(server.to("GET", "/v2/spaces")[1]?.query.get("cursor")).toBe("c2");
  });

  test("with a filter, follows the next pages until one has a match", async () => {
    server
      .queue("GET", "/v2/spaces", { json: { data: [{ id: "spc_1", name: "Alpha" }], next_cursor: "c2" } })
      .queue("GET", "/v2/spaces", { json: { data: [{ id: "spc_2", name: "Acme support" }], next_cursor: "c3" } });

    const found = await searchSpaces(server.url, "acme");
    expect(found.result).toEqual({ results: [{ name: "Acme support", value: "spc_2" }], paginationToken: "c3" });
    expect(server.to("GET", "/v2/spaces").map((request) => request.query.get("cursor"))).toEqual([null, "c2"]);
  });

  test("with a filter, stops after ten pages and hands the cursor back", async () => {
    for (let n = 1; n <= 12; n += 1) server.queue("GET", "/v2/spaces", { json: { data: [{ id: `spc_${n}`, name: `Space ${n}` }], next_cursor: `c${n + 1}` } });

    const found = await searchSpaces(server.url, "nothing like it");
    expect(found.result).toEqual({ results: [], paginationToken: "c11" });
    expect(server.to("GET", "/v2/spaces")).toHaveLength(10);
  });

  test("with a filter and no match, says so once the pages end", async () => {
    server
      .queue("GET", "/v2/spaces", { json: { data: [{ id: "spc_1", name: "Alpha" }], next_cursor: "c2" } })
      .queue("GET", "/v2/spaces", { json: { data: [{ id: "spc_2", name: "Beta" }] } });
    expect((await searchSpaces(server.url, "gamma")).result).toEqual({ results: [] });
    expect(server.to("GET", "/v2/spaces")).toHaveLength(2);
  });

  test("a failed search shows Mirabase's message", async () => {
    server.route("GET", "/v2/spaces", apiError(401, "invalid_api_key"));
    await expect(searchSpaces(server.url)).rejects.toThrow("invalid_api_key happened");
  });
});

describe("conversation", () => {
  const ingestReceipt = { entry_id: "ent_9", version_id: "ver_9", job_id: "job_9", deduplicated: false };

  test("store sends the turns as one conversation batch to the Space's ingest", async () => {
    server.route("POST", "/v2/spaces/spc_7/ingest", { status: 202, json: ingestReceipt });
    const { items } = await run(server.url, {
      resource: "conversation",
      operation: "store",
      space: pickedSpace("spc_7"),
      sessionId: "slack-C1-1700000000.1",
      messagesInput: "fields",
      messagesUi: {
        message: [
          { role: "user", content: "Where is the onboarding doc?" },
          { role: "assistant", content: "In /handbook/onboarding.md [c1]." },
        ],
      },
      conversationOptions: { title: "Onboarding question", memoryInstructions: "Remember team preferences only", redactSecrets: true },
    });

    const [request] = server.to("POST", "/v2/spaces/spc_7/ingest");
    expect(json(request?.body ?? Buffer.alloc(0))).toEqual({
      kind: "conversation",
      session_id: "slack-C1-1700000000.1",
      messages: [
        { role: "user", content: "Where is the onboarding doc?" },
        { role: "assistant", content: "In /handbook/onboarding.md [c1]." },
      ],
      title: "Onboarding question",
      memory_instructions: "Remember team preferences only",
      redact_secrets: true,
    });
    expect(request?.headers.prefer).toBeUndefined();
    expect(items).toEqual([{ json: ingestReceipt, pairedItem: { item: 0 } }]);
  });

  test("store takes the messages as JSON, as chat APIs write them, and waits for memories when asked", async () => {
    server.route("POST", "/v2/spaces/default/ingest", { status: 202, json: ingestReceipt });
    const messages = [
      { role: "system", content: "You are helpful." },
      { role: "user", content: [{ type: "text", text: "Hi" }] },
    ];
    await run(server.url, {
      resource: "conversation",
      operation: "store",
      sessionId: "chat-1",
      messagesInput: "json",
      messagesJson: JSON.stringify(messages),
      conversationOptions: { waitSeconds: 30, waitForMemories: true, memoryExclude: false },
    });

    const [request] = server.to("POST", "/v2/spaces/default/ingest");
    expect(json(request?.body ?? Buffer.alloc(0))).toEqual({ kind: "conversation", session_id: "chat-1", messages, memory_exclude: false });
    expect(request?.headers.prefer).toBe("wait=30; for=memories");
  });

  test.each([
    ["Wait for Memories alone waits the default 30 seconds", { waitForMemories: true }, "wait=30; for=memories"],
    ["a wait for memories keeps its own length", { waitSeconds: 12, waitForMemories: true }, "wait=12; for=memories"],
    ["a plain wait stops at 10 seconds", { waitSeconds: 25 }, "wait=10"],
    ["no wait sends no header", {}, undefined],
  ])("store: %s", async (_, conversationOptions, prefer) => {
    server.route("POST", "/v2/spaces/default/ingest", { status: 202, json: ingestReceipt });
    await run(server.url, {
      resource: "conversation",
      operation: "store",
      sessionId: "chat-1",
      messagesInput: "json",
      messagesJson: '[{"role":"user","content":"Hi"}]',
      conversationOptions,
    });
    expect(server.to("POST", "/v2/spaces/default/ingest")[0]?.headers.prefer).toBe(prefer);
  });

  test.each([
    ["no messages", { messagesInput: "fields", messagesUi: {} }, "A batch holds 1 to 1000 messages: got 0."],
    ["JSON that does not parse", { messagesInput: "json", messagesJson: "[{" }, "Messages (JSON) is not valid JSON."],
    ["JSON that is not an array", { messagesInput: "json", messagesJson: '{"role":"user"}' }, "Messages must be an array"],
    ["a message without a role", { messagesInput: "json", messagesJson: '[{"content":"hi"}]' }, "Message 1 has no role."],
    ["more than 1000 messages", { messagesInput: "json", messagesJson: JSON.stringify(Array(1001).fill({ role: "user", content: "x" })) }, "got 1001"],
  ])("store refuses %s before any request", async (_, parameters, message) => {
    await expect(run(server.url, { resource: "conversation", operation: "store", sessionId: "s", ...parameters })).rejects.toThrow(message);
    expect(server.requests).toHaveLength(0);
  });

  test("store refuses an empty session ID before any request", async () => {
    await expect(
      run(server.url, { resource: "conversation", operation: "store", sessionId: "  ", messagesInput: "json", messagesJson: '[{"role":"user"}]' }),
    ).rejects.toThrow("Session ID is empty.");
    expect(server.requests).toHaveLength(0);
  });
});

describe("memory", () => {
  const memory = { id: "mem_1", scope: "project", kind: "decision", text: "Ship on Fridays.", status: "confirmed" };

  test("create sends a project memory with its Space, cues and pin", async () => {
    server.route("POST", "/v2/memories", { status: 201, json: memory });
    const { items } = await run(server.url, {
      resource: "memory",
      operation: "create",
      scope: "project",
      space: pickedSpace("spc_7"),
      kind: "decision",
      text: "  Ship on Fridays. ",
      memoryOptions: { appliesWhen: "plan a release, , schedule a deploy", pinned: true },
    });

    expect(json(server.to("POST", "/v2/memories")[0]?.body ?? Buffer.alloc(0))).toEqual({
      scope: "project",
      kind: "decision",
      text: "Ship on Fridays.",
      space_id: "spc_7",
      applies_when: ["plan a release", "schedule a deploy"],
      pinned: true,
    });
    expect(items[0]?.json).toEqual(memory);
  });

  test("the Forget texts say that an account memory is erased for good", () => {
    const properties = new Mirabase().description.properties;
    const operation = properties.find((p) => p.name === "operation" && p.displayOptions?.show?.resource?.includes("memory"));
    const forget = operation?.options?.find((o) => "value" in o && o.value === "forget");
    expect(forget && "description" in forget ? forget.description : "").toContain("an account memory is always erased for good");
    const mode = properties.find((p) => p.name === "mode")?.options?.find((o) => "value" in o && o.value === "forget");
    expect(mode && "description" in mode ? mode.description : "").toContain("an account memory is erased for good");
  });

  test("create sends an account memory without a Space", async () => {
    server.route("POST", "/v2/memories", { status: 201, json: { ...memory, scope: "account" } });
    await run(server.url, { resource: "memory", operation: "create", scope: "account", kind: "role", text: "Team lead" });
    expect(json(server.to("POST", "/v2/memories")[0]?.body ?? Buffer.alloc(0))).toEqual({ scope: "account", kind: "role", text: "Team lead" });
  });

  test.each([
    ["empty text", "  ", "Text is empty."],
    ["text over 2000 characters", "x".repeat(2001), "A memory is at most 2000 characters: got 2001."],
  ])("create refuses %s before any request", async (_, text, message) => {
    await expect(run(server.url, { resource: "memory", operation: "create", scope: "agent", kind: "preference", text })).rejects.toThrow(message);
    expect(server.requests).toHaveLength(0);
  });

  test("list sends the filters and follows the pages up to the limit", async () => {
    server
      .queue("GET", "/v2/memories", { json: { data: [memory, { ...memory, id: "mem_2" }], next_cursor: "c2" } })
      .queue("GET", "/v2/memories", { json: { data: [{ ...memory, id: "mem_3" }, { ...memory, id: "mem_4" }], next_cursor: "c3" } });
    const { items } = await run(server.url, {
      resource: "memory",
      operation: "list",
      memoryFilters: { scope: "project", space: "default", status: "confirmed", kind: "decision", entryId: "ent_9", q: "friday" },
      returnAll: false,
      limit: 3,
    });

    const [first, second] = server.to("GET", "/v2/memories");
    expect(Object.fromEntries(first?.query ?? [])).toEqual({
      scope: "project",
      space_id: "default",
      status: "confirmed",
      kind: "decision",
      entry_id: "ent_9",
      q: "friday",
      limit: "3",
    });
    expect(second?.query.get("cursor")).toBe("c2");
    expect(second?.query.get("limit")).toBe("1");
    expect(items.map((item) => item.json.id)).toEqual(["mem_1", "mem_2", "mem_3"]);
  });

  test("forget hides the memory, and erase asks for it to be removed for good", async () => {
    const receipt = { id: "mem_1", status: "forgotten", restorable: true };
    server.route("DELETE", "/v2/memories/mem_1", { json: receipt });

    const { items } = await run(server.url, { resource: "memory", operation: "forget", memoryId: "mem_1", mode: "forget" });
    await run(server.url, { resource: "memory", operation: "forget", memoryId: "mem_1", mode: "erase" });

    const [forget, erase] = server.to("DELETE", "/v2/memories/mem_1");
    expect(forget?.query.has("mode")).toBe(false);
    expect(erase?.query.get("mode")).toBe("erase");
    expect(items[0]?.json).toEqual(receipt);
  });
});

describe("space", () => {
  const space = { id: "spc_9", name: "Customer acme", external_id: "acme", is_default: false };

  test("list returns every Space with Return All", async () => {
    server
      .queue("GET", "/v2/spaces", { json: { data: [{ id: "spc_1" }], next_cursor: "c2" } })
      .queue("GET", "/v2/spaces", { json: { data: [{ id: "spc_2" }], next_cursor: null } });
    const { items } = await run(server.url, { resource: "space", operation: "list", returnAll: true });
    expect(items.map((item) => item.json.id)).toEqual(["spc_1", "spc_2"]);
    expect(server.to("GET", "/v2/spaces")[0]?.query.get("limit")).toBe("100");
  });

  test("create sends the name, description and external ID", async () => {
    server.route("POST", "/v2/spaces", { status: 201, json: space });
    const { items } = await run(server.url, {
      resource: "space",
      operation: "create",
      name: "Customer acme",
      spaceOptions: { description: "Support docs for acme", externalId: " acme " },
    });
    expect(json(server.to("POST", "/v2/spaces")[0]?.body ?? Buffer.alloc(0))).toEqual({
      name: "Customer acme",
      description: "Support docs for acme",
      external_id: "acme",
    });
    expect(items[0]?.json).toEqual(space);
  });

  test("find by external ID returns the Space, or no item when there is none", async () => {
    server.queue("GET", "/v2/spaces", { json: { data: [space] } }).queue("GET", "/v2/spaces", { json: { data: [] } });

    const found = await run(server.url, { resource: "space", operation: "findByExternalId", externalId: "acme" });
    const missing = await run(server.url, { resource: "space", operation: "findByExternalId", externalId: "nobody" });

    expect(server.to("GET", "/v2/spaces")[0]?.query.get("external_id")).toBe("acme");
    expect(found.items).toEqual([{ json: space, pairedItem: { item: 0 } }]);
    expect(missing.items).toEqual([]);
  });
});

describe("tool use", () => {
  const description = new Mirabase().description;
  /** Every resource's operations, read from the node's own option lists. */
  const operations = description.properties
    .filter((p: INodeProperties) => p.name === "operation")
    .flatMap((p) => {
      const options = p.options as { value: string; action?: string }[];
      return (p.displayOptions?.show?.resource as string[]).flatMap((resource) => options.map((o) => ({ resource, operation: o.value, action: o.action })));
    });

  test("the node can be an AI Agent tool, and a hand-set tool description starts from one written for a model", () => {
    expect(description.usableAsTool).toEqual({ replacements: { description: TOOL_DESCRIPTION } });
    expect(TOOL_DESCRIPTION).toMatch(/cite/);
  });

  test("the automatic tool description names what each operation does, in Mirabase", () => {
    expect(operations.length).toBe(14);
    for (const { resource, operation, action } of operations) {
      expect(action, `${resource}/${operation} has no action`).toBeTruthy();
      expect(makeDescription({ resource, operation }, description)).toBe(`${action} in Mirabase`);
    }
    expect(makeDescription({ resource: "retrieval", operation: "context" }, description)).toBe("Get cited context for a task in Mirabase");
  });

  test("Read Only is off by default, and every operation is either a read or a write", () => {
    expect(description.properties.find((p) => p.name === "readOnly")).toMatchObject({ type: "boolean", default: false });
    const reads = operations.filter(({ resource, operation }) => WRITE_OPERATIONS[resource]?.includes(operation) !== true);
    expect(reads.map(({ resource, operation }) => `${resource}/${operation}`).sort()).toEqual(
      ["file/list", "file/read", "memory/list", "retrieval/answer", "retrieval/context", "retrieval/search", "space/findByExternalId", "space/list"].sort(),
    );
    const writes = Object.entries(WRITE_OPERATIONS).flatMap(([resource, ops]) => ops.map((operation) => `${resource}/${operation}`));
    expect(writes.sort()).toEqual(["conversation/store", "file/delete", "file/write", "memory/create", "memory/forget", "space/create"]);
  });

  test.each([
    [{ resource: "file", operation: "write", path: "/notes/a.md", inputType: "text", text: "Ship on Friday." }, "does not write a file"],
    [{ resource: "file", operation: "delete", path: "/notes/a.md" }, "does not delete a file"],
    [{ resource: "conversation", operation: "store", sessionId: "s1", messagesJson: "[]" }, "does not store a conversation"],
    [{ resource: "memory", operation: "create", text: "Ship on Friday." }, "does not create a memory"],
    [{ resource: "memory", operation: "forget", memoryId: "mem_1" }, "does not forget a memory"],
    [{ resource: "space", operation: "create", name: "Design" }, "does not create a space"],
  ])("Read Only refuses %o before anything is sent", async (parameters, words) => {
    const outcome = run(server.url, { ...parameters, readOnly: true });
    await expect(outcome).rejects.toThrow(words);
    await expect(outcome).rejects.toThrow("Turn off Read Only to let it write.");
    expect(server.requests).toHaveLength(0);
  });

  test("with Continue On Fail, a refused write comes back as an error item, which an AI Agent's model reads", async () => {
    const { items, sent } = await run(server.url, { resource: "memory", operation: "create", text: "x", readOnly: true }, [{ json: {} }], { continueOnFail: true });
    expect(sent).toHaveLength(0);
    expect(items).toEqual([{ json: { error: expect.stringContaining("Read Only is on") }, pairedItem: { item: 0 } }]);
  });

  test("Read Only lets the reads through", async () => {
    server.route("POST", "/v2/retrieval/search", { json: { data: [hit(1, "Ship on Friday.")] } });
    const { items } = await run(server.url, { resource: "retrieval", operation: "search", query: "When do we ship?", readOnly: true });
    expect(items[0]?.json).toMatchObject({ entry_id: "ent_1", text: "Ship on Friday." });
  });
});
