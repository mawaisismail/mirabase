import { NodeApiError } from "n8n-workflow";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { MirabaseApi } from "../credentials/MirabaseApi.credentials";
import { Mirabase } from "../nodes/Mirabase/Mirabase.node";
import { REQUEST_LIMITS } from "../nodes/Mirabase/shared/limits";
import { API_KEY, apiError, binaryItem, FakeDeveloperServer, run } from "./harness";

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
