import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { apiError, FakeDeveloperServer } from "../../test-support/fake-developer-server.js";
import { HttpClient, type OperationDescriptor } from "./http.js";
import {
  DEFAULT_BASE_URL,
  Mirabase,
  MirabaseAuthenticationError,
  MirabaseConfigError,
  MirabaseConnectionError,
  MirabaseError,
  parseWebhook,
  verifyWebhookSignature,
} from "./index.js";

const FILES = "/v2/spaces/spc_default/files";
const wrote = { entry: { id: "ent_1" }, version_id: "ver_1", version_created: true };

let server: FakeDeveloperServer;
let sleeps: number[];

function client(options: ConstructorParameters<typeof Mirabase>[0] = {}): Mirabase {
  return new Mirabase({
    apiKey: "mb_live_test",
    baseUrl: server.url,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    ...options,
  });
}

beforeEach(async () => {
  server = await new FakeDeveloperServer().start();
  sleeps = [];
});

afterEach(async () => {
  await server.stop();
  vi.unstubAllEnvs();
});

async function failure(call: Promise<unknown>): Promise<MirabaseError> {
  const result = await call.then(
    () => undefined,
    (error: unknown) => error,
  );
  expect(result).toBeInstanceOf(MirabaseError);
  return result as MirabaseError;
}

describe("setup", () => {
  test("reads MIRABASE_API_KEY and sends it as a bearer token", async () => {
    vi.stubEnv("MIRABASE_API_KEY", "mb_live_env");
    server.route("GET", "/v2/whoami", { json: { tenant_id: "t" } });
    await new Mirabase({ baseUrl: server.url }).whoami();
    expect(server.requests[0]?.headers.authorization).toBe("Bearer mb_live_env");
  });

  test("names the fix when no key is available and defaults to the production host", () => {
    vi.stubEnv("MIRABASE_API_KEY", "");
    expect(() => new Mirabase()).toThrow(MirabaseConfigError);
    expect(() => new Mirabase()).toThrow(/MIRABASE_API_KEY/);
    expect(DEFAULT_BASE_URL).toBe("https://api.mirabase.io");
  });
});

describe("implicit hosted URL", () => {
  const refused = (urls: string[]): typeof fetch =>
    (async (input: RequestInfo | URL) => {
      urls.push(String(input));
      return new Response(JSON.stringify({ error: { code: "unauthorized", message: "invalid API key", status: 401 } }), {
        status: 401,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;
  const failure = (mb: Mirabase): Promise<MirabaseError> =>
    mb.whoami().then(
      () => { throw new Error("expected a failure"); },
      (error: unknown) => error as MirabaseError,
    );

  test("a 401 after falling back to the default says where the request went and how to change it", async () => {
    vi.stubEnv("MIRABASE_API_URL", "");
    const urls: string[] = [];
    const error = await failure(new Mirabase({ apiKey: "mb_live_selfhosted", fetch: refused(urls), maxRetries: 0 }));
    expect(urls[0]?.startsWith(`${DEFAULT_BASE_URL}/`)).toBe(true);
    expect(error).toBeInstanceOf(MirabaseAuthenticationError);
    expect(error.message).toContain("Mirabase Cloud");
    expect(error.message).toContain("set MIRABASE_API_URL");
  });

  test("an explicit baseUrl or MIRABASE_API_URL, even the hosted one, keeps the server's message as it is", async () => {
    const explicit = await failure(new Mirabase({ apiKey: "k", baseUrl: DEFAULT_BASE_URL, fetch: refused([]), maxRetries: 0 }));
    expect(explicit.message).not.toContain("Mirabase Cloud");
    vi.stubEnv("MIRABASE_API_URL", DEFAULT_BASE_URL);
    const fromEnvironment = await failure(new Mirabase({ apiKey: "k", fetch: refused([]), maxRetries: 0 }));
    expect(fromEnvironment.message).not.toContain("Mirabase Cloud");
  });
});

describe("default Space", () => {
  test("is found with one request, once, and shared by every call", async () => {
    server.withDefaultSpace().route("PUT", FILES, { status: 201, json: wrote });
    const mb = client();
    await mb.files.write("/a.md", "a");
    await mb.files.write("/b.md", "b");
    expect(server.to("GET", "/v2/spaces/default")).toHaveLength(1);
    // No walk through the Space list, however many Spaces the key can see.
    expect(server.to("GET", "/v2/spaces")).toHaveLength(0);
    expect(server.to("PUT", FILES)).toHaveLength(2);
  });

  test("a key narrowed to one Space uses the Space the service resolves", async () => {
    server
      .route("GET", "/v2/spaces/default", { json: { id: "spc_only", is_default: false } })
      .route("PUT", "/v2/spaces/spc_only/files", { status: 201, json: wrote });
    await client().files.write("/a.md", "a");
    expect(server.to("PUT", "/v2/spaces/spc_only/files")).toHaveLength(1);
  });

  test("a key without a default asks for a Space, and the failure is not remembered", async () => {
    server
      .queue("GET", "/v2/spaces/default", apiError(404, "not_found"))
      .route("GET", "/v2/spaces/default", { json: { id: "spc_default", is_default: true } })
      .route("PUT", FILES, { status: 201, json: wrote });
    const mb = client();
    const error = await failure(mb.files.write("/a.md", "a"));
    expect(error.code).toBe("space_required");
    expect(error.action).toBe("pass_space");
    await mb.files.write("/a.md", "a");
    expect(server.to("PUT", FILES)).toHaveLength(1);
  });

  test("any other failure of the lookup is thrown as it is", async () => {
    server.route("GET", "/v2/spaces/default", apiError(401, "unauthorized", { action: "check_api_key" }));
    const error = await failure(client().files.write("/a.md", "a"));
    expect(error).toBeInstanceOf(MirabaseAuthenticationError);
    expect(error.code).toBe("unauthorized");
  });

  test("an explicit Space needs no lookup", async () => {
    server.route("PUT", "/v2/spaces/spc_x/files", { status: 201, json: wrote });
    const mb = client();
    await mb.files.write("/a.md", "a", { space: "spc_x" });
    await mb.space("spc_x").files.write("/a.md", "a");
    await client({ space: "spc_x" }).files.write("/a.md", "a");
    expect(server.to("GET", "/v2/spaces")).toHaveLength(0);
    expect(server.to("PUT", "/v2/spaces/spc_x/files")).toHaveLength(3);
  });

  test("spaceId without an argument returns the pin or the default", async () => {
    server.withDefaultSpace();
    const mb = client();
    await expect(mb.spaceId()).resolves.toBe("spc_default");
    await expect(mb.spaceId()).resolves.toBe("spc_default");
    expect(server.to("GET", "/v2/spaces/default")).toHaveLength(1);

    await expect(client({ space: "spc_pinned" }).spaceId()).resolves.toBe("spc_pinned");
    expect(server.to("GET", "/v2/spaces/default")).toHaveLength(1);
  });
});

describe("retries", () => {
  beforeEach(() => {
    server.withDefaultSpace();
  });

  test("keeps one Idempotency-Key across attempts and honours Retry-After", async () => {
    server
      .queue("PUT", FILES, { ...apiError(503, "unavailable"), headers: { "Retry-After": "2" } })
      .queue("PUT", FILES, { ...apiError(429, "rate_limited"), headers: { "Retry-After": "1" } })
      .route("PUT", FILES, { json: wrote });
    await client().files.write("/a.md", "a");

    const keys = server.to("PUT", FILES).map((request) => request.headers["idempotency-key"]);
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(1);
    expect(keys[0]).toMatch(/^[!-~]+$/);
    expect(sleeps).toEqual([2000, 1000]);
  });

  test("two logical writes use two keys", async () => {
    server.route("PUT", FILES, { json: wrote });
    const mb = client();
    await mb.files.write("/a.md", "a");
    await mb.files.write("/a.md", "a");
    const [first, second] = server.to("PUT", FILES);
    expect(first?.headers["idempotency-key"]).not.toBe(second?.headers["idempotency-key"]);
  });

  test("a caller's key is used as given", async () => {
    server.route("PUT", FILES, { json: wrote });
    await client().files.write("/a.md", "a", { idempotencyKey: "mine" });
    expect(server.to("PUT", FILES)[0]?.headers["idempotency-key"]).toBe("mine");
  });

  test("backs off without Retry-After, then gives up with the last error", async () => {
    server.route("GET", "/v2/whoami", apiError(500, "internal_error"));
    const error = await failure(client({ maxRetries: 2 }).whoami());
    expect(error.code).toBe("internal_error");
    expect(server.to("GET", "/v2/whoami")).toHaveLength(3);
    expect(sleeps).toHaveLength(2);
  });

  test("a dropped connection is retried on a read", async () => {
    server.queue("GET", "/v2/whoami", { drop: true }).route("GET", "/v2/whoami", { json: { tenant_id: "t" } });
    await expect(client().whoami()).resolves.toEqual({ tenant_id: "t" });
  });

  test("a dropped connection that keeps dropping is a connection error", async () => {
    server.route("GET", "/v2/whoami", { drop: true });
    const error = await failure(client({ maxRetries: 1 }).whoami());
    expect(error).toBeInstanceOf(MirabaseConnectionError);
    expect(error.code).toBe("connection_error");
  });

  test("a 429 is retried even without an Idempotency-Key: nothing happened", async () => {
    server
      .queue("DELETE", FILES, { ...apiError(429, "rate_limited"), headers: { "Retry-After": "1" } })
      .route("DELETE", FILES, { json: { entry_id: "ent_1", deleted: true } });
    await client().files.delete("/a.md");
    expect(server.to("DELETE", FILES)).toHaveLength(2);
  });

  test("a 5xx on a delete is not retried: the first attempt may have worked", async () => {
    server.route("DELETE", FILES, apiError(502, "bad_gateway"));
    await failure(client().files.delete("/a.md"));
    expect(server.to("DELETE", FILES)).toHaveLength(1);
  });

  test("quota_exceeded is not retried", async () => {
    server.route("PUT", FILES, apiError(429, "quota_exceeded", { retryable: false, action: "upgrade_plan" }));
    const error = await failure(client().files.write("/a.md", "a"));
    expect(error.retryable).toBe(false);
    expect(server.to("PUT", FILES)).toHaveLength(1);
    expect(sleeps).toEqual([]);
  });

  test("a Retry-After beyond the limit surfaces instead of hanging", async () => {
    server.route("PUT", FILES, { ...apiError(429, "ingest_backlog"), headers: { "Retry-After": "120" } });
    const error = await failure(client().files.write("/a.md", "a"));
    expect(error.retryAfterSeconds).toBe(120);
    expect(sleeps).toEqual([]);
  });

  test("accepts Retry-After as an HTTP date", async () => {
    const soon = new Date(Date.now() + 5000).toUTCString();
    server
      .queue("GET", "/v2/whoami", { ...apiError(503, "unavailable"), headers: { "Retry-After": soon } })
      .route("GET", "/v2/whoami", { json: {} });
    await client().whoami();
    expect(sleeps[0]).toBeGreaterThan(0);
    expect(sleeps[0]).toBeLessThanOrEqual(5000);
  });

  test("a service-marked retryable conflict is retried when it is safe", async () => {
    server
      .queue("PUT", FILES, {
        ...apiError(409, "space_busy", { retryable: true, action: "wait_and_retry" }),
        headers: { "Retry-After": "1" },
      })
      .route("PUT", FILES, { json: wrote });
    await client().files.write("/a.md", "a");
    expect(server.to("PUT", FILES)).toHaveLength(2);
  });

  test("an abort stops waiting at once", async () => {
    server.route("GET", "/v2/whoami", apiError(503, "unavailable"));
    const controller = new AbortController();
    const mb = new Mirabase({ apiKey: "k", baseUrl: server.url });
    const pending = mb.whoami({ signal: controller.signal });
    setTimeout(() => controller.abort(new Error("stop")), 20);
    await expect(pending).rejects.toThrow("stop");
  });
});

describe("errors", () => {
  test("carry code, action and request_id, and the fields for the next step", async () => {
    server.withDefaultSpace().route(
      "PUT",
      FILES,
      apiError(412, "precondition_failed", {
        action: "reread_and_retry",
        field: "If-Match",
        current_version_id: "ver_9",
      }),
    );
    const error = await failure(client().files.write("/a.md", "a", { ifMatch: '"ver_1"' }));
    expect(error).toMatchObject({
      status: 412,
      code: "precondition_failed",
      action: "reread_and_retry",
      requestId: "req_123",
      field: "If-Match",
      currentVersionId: "ver_9",
      operation: "Files_write",
      notLive: false,
    });
    expect(error.docUrl).toContain("llms.txt");
  });

  test("an account waiting for approval is not retried", async () => {
    server.route("GET", "/v2/whoami", apiError(403, "account_pending_approval", { action: "wait_for_approval", retryable: false }));
    const error = await failure(client().whoami());
    expect(error).toMatchObject({ status: 403, code: "account_pending_approval", action: "wait_for_approval", retryable: false });
    expect(server.to("GET", "/v2/whoami")).toHaveLength(1);
    expect(sleeps).toEqual([]);
  });

  test("a non-JSON failure still has a code and the request id header", async () => {
    server.route("GET", "/v2/whoami", {
      status: 403,
      text: "<html>forbidden</html>",
      headers: { "content-type": "text/html", "x-request-id": "req_edge" },
    });
    const error = await failure(client().whoami());
    expect(error).toMatchObject({ code: "http_403", requestId: "req_edge" });
  });

  test("an empty path parameter fails before any request is sent", async () => {
    const error = await failure(client().jobs.get(""));
    expect(error).toBeInstanceOf(MirabaseConfigError);
    expect(error).toMatchObject({ code: "missing_path_parameter", message: "Missing path parameter job_id." });
    expect(server.requests).toEqual([]);
  });

  test("the API key never appears in an error", async () => {
    server.route("GET", "/v2/whoami", apiError(401, "unauthorized", { action: "check_api_key" }));
    const error = await failure(client().whoami());
    expect(JSON.stringify({ ...error, message: error.message })).not.toContain("mb_live_test");
  });
});

describe("error text", () => {
  test("carries the code, the status, the field and the request id, because logs print only the message", async () => {
    server.route("POST", "/v2/spaces/spc_x/ingest", {
      status: 422,
      json: { error: { code: "validation_error", status: 422, message: "session_id is required", field: "session_id", request_id: "req_9" } },
    });
    const error = await failure(client().entries.ingest({ kind: "conversation", messages: [] } as never, { space: "spc_x" }));
    expect(error.message).toBe("session_id is required [validation_error, HTTP 422, field session_id, request req_9]");
    expect(error.code).toBe("validation_error");
    expect(error.field).toBe("session_id");
  });

  test("a local error is just its message", () => {
    expect(() => new Mirabase({ apiKey: "" })).toThrow(/^No API key\. Pass apiKey or set MIRABASE_API_KEY\.$/);
  });
});

describe("pagination", () => {
  test("walks every page lazily", async () => {
    server
      .queue("GET", "/v2/entries", { json: { data: [{ id: "1" }, { id: "2" }], next_cursor: "c2" } })
      .queue("GET", "/v2/entries", { json: { data: [{ id: "3" }] } });
    const ids: string[] = [];
    for await (const entry of client().entries.list()) ids.push(entry.id);
    expect(ids).toEqual(["1", "2", "3"]);
    expect(server.to("GET", "/v2/entries")[1]?.query.get("cursor")).toBe("c2");
  });

  test("purgeTrash and the metadata filter", async () => {
    server
      .withDefaultSpace()
      .route("POST", "/v2/spaces/spc_default/trash/purge", { json: { purged: [{ entry_id: "e1", job_id: "j1" }], has_more: false } })
      .route("GET", "/v2/entries", { json: { data: [{ id: "e2" }] } });
    const mb = client();
    expect((await mb.entries.purgeTrash({ deleteBatchId: "dlb_1" })).purged[0]?.entry_id).toBe("e1");
    expect(JSON.parse(String(server.to("POST", "/v2/spaces/spc_default/trash/purge")[0]?.body))).toEqual({ delete_batch_id: "dlb_1" });
    const listed = await mb.entries.list({ metadata: { status: "final" } }).toArray();
    expect(listed.map((entry) => entry.id)).toEqual(["e2"]);
    expect(JSON.parse(server.to("GET", "/v2/entries")[0]?.query.get("metadata") ?? "")).toEqual({ status: "final" });
  });

  test("reads the recent activity of the default Space", async () => {
    server.withDefaultSpace().route("GET", "/v2/spaces/spc_default/activity", {
      json: { since: "2026-11-05T00:00:00.000Z", truncated: false, data: [{ principal_id: "prn_1", last_changed_at: "2026-11-12T00:00:00.000Z", change_count: 2, files: [] }] },
    });
    const activity = await client().changes.activity({ days: 3 });
    expect(activity.data[0]?.principal_id).toBe("prn_1");
    expect(server.to("GET", "/v2/spaces/spc_default/activity")[0]?.query.get("days")).toBe("3");
  });

  test("deletes a Space by id", async () => {
    server.route("DELETE", "/v2/spaces/spc_old", { json: { space_id: "spc_old", deleted: true, entries: 3 } });
    const receipt = await client().spaces.delete("spc_old");
    expect(receipt).toEqual({ space_id: "spc_old", deleted: true, entries: 3 });
    expect(server.to("DELETE", "/v2/spaces/spc_old")).toHaveLength(1);
  });

  test("lists the trash with trashed: true, and says nothing about it otherwise", async () => {
    server.route("GET", "/v2/entries", {
      json: { data: [{ id: "1", file: null, trash: { deleted_at: "2026-11-12T00:00:00.000Z", path: "/a.md" } }] },
    });
    const trashed = await client().entries.list({ trashed: true, space: "spc_x" }).toArray();
    expect(trashed[0]?.trash?.path).toBe("/a.md");
    await client().entries.list().toArray();
    const [first, second] = server.to("GET", "/v2/entries");
    expect(first?.query.get("trashed")).toBe("true");
    expect(first?.query.get("space_id")).toBe("spc_x");
    expect(second?.query.has("trashed")).toBe(false);
  });

  test("memories.list sends its filters", async () => {
    server.route("GET", "/v2/memories", { json: { data: [{ id: "m1" }] } });
    const listed = await client().memories.list({ kind: "preference", entry: "ent_1", space: "spc_x", q: "tea" }).toArray();
    expect(listed.map((memory) => memory.id)).toEqual(["m1"]);
    await client().memories.list().toArray();
    const [first, second] = server.to("GET", "/v2/memories");
    expect([first?.query.get("kind"), first?.query.get("entry_id"), first?.query.get("space_id")]).toEqual(["preference", "ent_1", "spc_x"]);
    expect(first?.query.get("q")).toBe("tea");
    expect([...(second?.query.keys() ?? [])]).toEqual([]);
  });

  test("take asks for a total and stops paging there", async () => {
    server
      .queue("GET", "/v2/entries", { json: { data: [{ id: "1" }, { id: "2" }], next_cursor: "c2" } })
      .queue("GET", "/v2/entries", { json: { data: [{ id: "3" }, { id: "4" }], next_cursor: "c3" } });
    const first = await client().entries.list({ limit: 2 }).take(3);
    expect(first.map((entry) => entry.id)).toEqual(["1", "2", "3"]);
    // `limit` is the page size: two pages cover three items, and the third page is never fetched.
    expect(server.to("GET", "/v2/entries")).toHaveLength(2);
    await expect(client().entries.list().take(0)).resolves.toEqual([]);
  });

  test("stops fetching once it has enough", async () => {
    server.route("GET", "/v2/principals", { json: { data: [{ id: "1" }, { id: "2" }], next_cursor: "more" } });
    const items = await client().principals.list().toArray(2);
    expect(items).toHaveLength(2);
    expect(server.to("GET", "/v2/principals")).toHaveLength(1);
  });

  test("a zero or negative limit returns no items without fetching a page", async () => {
    server.route("GET", "/v2/principals", { json: { data: [{ id: "1" }], next_cursor: "more" } });
    await expect(client().principals.list().toArray(0)).resolves.toEqual([]);
    await expect(client().principals.list().toArray(-1)).resolves.toEqual([]);
    expect(server.to("GET", "/v2/principals")).toHaveLength(0);
  });

  test("usage gathers all pages and keeps the totals from the first", async () => {
    server
      .queue("GET", "/v2/usage", {
        json: { data: [{ space_id: "a" }], next_cursor: "c2", tenant_totals: [{ metric: "writes" }] },
      })
      .queue("GET", "/v2/usage", { json: { data: [{ space_id: "b" }] } });
    const usage = await client().usage();
    expect(usage.data).toHaveLength(2);
    expect(usage.tenant_totals).toEqual([{ metric: "writes" }]);
  });
});

describe("not live yet", () => {
  test("a planned operation fails with a recognisable error", async () => {
    const http = new HttpClient({ apiKey: "mb_live_test", baseUrl: server.url, maxRetries: 0 });
    const planned: OperationDescriptor = {
      id: "Future_op", method: "POST", path: "/v2/future", stage: "planned",
      idempotencyKey: false, bodyKind: "json", responseKind: "json",
    };
    server.route("POST", "/v2/future", apiError(404, "not_found"));
    const error = await failure(http.send(planned, { body: {} }));
    expect(error).toMatchObject({ status: 404, notLive: true, operation: "Future_op" });
    expect(error.message).toContain("not live yet");
  });

  test("job cancel is live: it posts without a body or Idempotency-Key and returns the job; a 404 is a plain 404", async () => {
    server.route("POST", "/v2/jobs/tjb_1/cancel", { json: { id: "tjb_1", kind: "tree", status: "failed", stage: "tree.delete", error: { code: "cancelled", message: "x" } } });
    const job = await client().jobs.cancel("tjb_1");
    expect(job).toMatchObject({ status: "failed", error: { code: "cancelled" } });
    const [request] = server.to("POST", "/v2/jobs/tjb_1/cancel");
    expect(request?.headers["idempotency-key"]).toBeUndefined();
    server.route("POST", "/v2/jobs/tjb_9/cancel", apiError(404, "not_found"));
    const error = await failure(client().jobs.cancel("tjb_9"));
    expect(error).toMatchObject({ status: 404, notLive: false, operation: "Jobs_cancel" });
  });

  test("jobs.wait polls until the job settles and returns it, failed jobs included", async () => {
    server
      .queue("GET", "/v2/jobs/job_1", { json: { id: "job_1", status: "queued", stage: "parse" } })
      .queue("GET", "/v2/jobs/job_1", { json: { id: "job_1", status: "running", stage: "index" } })
      .route("GET", "/v2/jobs/job_1", { json: { id: "job_1", status: "failed", stage: "index", error: { code: "parse_failed", message: "bad file" } } });
    const job = await client().jobs.wait("job_1");
    expect(job).toMatchObject({ status: "failed", error: { code: "parse_failed" } });
    expect(server.to("GET", "/v2/jobs/job_1")).toHaveLength(3);
    // The second poll waits the interval, later ones back off.
    expect(sleeps).toEqual([1000, 1500]);
  });

  test("jobs.wait gives up with wait_timeout and names the job", async () => {
    server.route("GET", "/v2/jobs/job_slow", { json: { id: "job_slow", status: "running", stage: "index" } });
    const error = await failure(client().jobs.wait("job_slow", { waitTimeoutMs: 0 }));
    expect(error).toMatchObject({ code: "wait_timeout", jobId: "job_slow", retryable: true });
  });

  test("a live operation's 404 is not mistaken for it", async () => {
    const error = await failure(client().jobs.get("job_missing"));
    expect(error.notLive).toBe(false);
  });

  test("search needs no Space and narrows when given one", async () => {
    server.route("POST", "/v2/retrieval/search", { json: { data: [{ entry_id: "e" }] } });
    const hits = await client().search("q", { limit: 5 });
    await client().search("q", { space: "spc_x" });
    expect(hits).toEqual([{ entry_id: "e" }]);
    const [first, second] = server.to("POST", "/v2/retrieval/search");
    expect(JSON.parse(String(first?.body))).toEqual({ query: "q", limit: 5 });
    expect(JSON.parse(String(second?.body))).toEqual({ query: "q", space_ids: ["spc_x"] });
    expect(server.to("GET", "/v2/spaces")).toHaveLength(0);
  });

  test("a pinned client reads its Space in search, context and answer", async () => {
    server
      .route("POST", "/v2/retrieval/search", { json: { data: [] } })
      .route("POST", "/v2/retrieval/context", { json: { pack_id: "pack_1", items: [] } })
      .route("POST", "/v2/retrieval/answer", { json: { status: "answered", answer: "a", citations: [] } });
    const sent = (route: string) =>
      server.to("POST", `/v2/retrieval/${route}`).map((request) => JSON.parse(String(request.body)).space_ids);
    for (const mb of [client().space("spc_x"), client({ space: "spc_x" })]) {
      await mb.search("q");
      await mb.context("t");
      await mb.answer("w");
    }
    for (const route of ["search", "context", "answer"]) expect(sent(route)).toEqual([["spc_x"], ["spc_x"]]);
    // The pinned Space is unrelated to the default one: the default Space is not looked up.
    expect(server.to("GET", "/v2/spaces")).toHaveLength(0);
  });

  test("a call on a pinned client that names Spaces overrides the pin", async () => {
    server
      .route("POST", "/v2/retrieval/search", { json: { data: [] } })
      .route("POST", "/v2/retrieval/context", { json: { pack_id: "pack_1", items: [] } })
      .route("POST", "/v2/retrieval/answer", { json: { status: "answered", answer: "a", citations: [] } });
    const mb = client().space("spc_x");
    await mb.search("q", { space: "spc_y" });
    await mb.search("q", { spaces: ["spc_y", "spc_z"] });
    await mb.search("q", { space: "spc_y", spaces: ["spc_z"] });
    await mb.search("q", { spaces: "all" });
    await mb.context("t", { spaces: ["spc_y"] });
    await mb.context("t", { spaces: "all" });
    await mb.answer("w", { space: "spc_y" });
    await mb.answer("w", { spaces: "all" });
    const bodies = (route: string) =>
      server.to("POST", `/v2/retrieval/${route}`).map((request) => JSON.parse(String(request.body)));
    expect(bodies("search")).toEqual([
      { query: "q", space_ids: ["spc_y"] },
      { query: "q", space_ids: ["spc_y", "spc_z"] },
      { query: "q", space_ids: ["spc_z"] },
      { query: "q" },
    ]);
    expect(bodies("context")).toEqual([{ task: "t", space_ids: ["spc_y"] }, { task: "t" }]);
    expect(bodies("answer")).toEqual([{ question: "w", space_ids: ["spc_y"] }, { question: "w" }]);
  });

  test("a client that is not pinned still reads every Space, and `all` sends no Space", async () => {
    server.route("POST", "/v2/retrieval/context", { json: { pack_id: "pack_1", items: [] } });
    await client().context("t");
    await client().context("t", { spaces: "all" });
    // A Space derived from a pinned client: only the last pin counts.
    await client().space("spc_x").space("spc_y").context("t");
    expect(server.to("POST", "/v2/retrieval/context").map((request) => JSON.parse(String(request.body)))).toEqual([
      { task: "t" },
      { task: "t" },
      { task: "t", space_ids: ["spc_y"] },
    ]);
  });

  test("context builds and reports feedback, and is safe to repeat", async () => {
    server
      .queue("POST", "/v2/retrieval/context", apiError(503, "unavailable"))
      .route("POST", "/v2/retrieval/context", { json: { pack_id: "pack_1", items: [] } })
      .route("POST", "/v2/retrieval/context/pack_1/feedback", { status: 204 });
    const mb = client();
    const pack = await mb.context("plan the release", { tier: "fast" });
    await mb.context.feedback(pack.pack_id, ["c1"]);
    expect(server.to("POST", "/v2/retrieval/context")).toHaveLength(2);
    expect(JSON.parse(String(server.to("POST", "/v2/retrieval/context/pack_1/feedback")[0]?.body))).toEqual({
      used_citation_ids: ["c1"],
    });
  });

  test("answer retries a model failure with the same Idempotency-Key, so the repeat is not charged again", async () => {
    server.queue("POST", "/v2/retrieval/answer", apiError(502, "model_failed"));
    server.route("POST", "/v2/retrieval/answer", { json: { status: "answered", answer: "a [c1]", citations: [] } });
    const retried = await client().answer("what changed?", { tier: "fast", spaces: ["spc_x"] });
    expect(retried.status).toBe("answered");
    const answered = await client().answer("what changed?");
    expect(answered.status).toBe("answered");
    const [first, retry, second] = server.to("POST", "/v2/retrieval/answer");
    expect(JSON.parse(String(first?.body))).toEqual({ question: "what changed?", tier: "fast", space_ids: ["spc_x"] });
    expect(retry?.headers["idempotency-key"]).toBe(first?.headers["idempotency-key"]);
    expect(JSON.parse(String(second?.body))).toEqual({ question: "what changed?" });
    expect(second?.headers["idempotency-key"]).not.toBe(first?.headers["idempotency-key"]);
  });

  test("metadata travels on ingest and update, and filter on search", async () => {
    server
      .withDefaultSpace()
      .route("POST", "/v2/spaces/spc_default/ingest", { status: 202, json: { job_id: "j" } })
      .route("PATCH", "/v2/entries/ent_1", { json: { id: "ent_1", metadata: { status: "final" } } })
      .route("POST", "/v2/retrieval/search", { json: { data: [] } });
    const mb = client();
    const ingest = { kind: "text" as const, text: "t", occurred_at: "2026-01-02T03:04:05Z", metadata: { tags: ["q3", "finance"] } };
    await mb.entries.ingest(ingest);
    expect((await mb.entries.update("ent_1", { metadata: { status: "final" } })).metadata).toEqual({ status: "final" });
    const filter = { metadata: { status: "final", tags: { any: ["q3"] } }, occurred_from: "2026-01-01T00:00:00Z" };
    await mb.search("q", { filter });
    expect(JSON.parse(String(server.to("POST", "/v2/spaces/spc_default/ingest")[0]?.body))).toEqual(ingest);
    expect(JSON.parse(String(server.to("PATCH", "/v2/entries/ent_1")[0]?.body))).toEqual({ metadata: { status: "final" } });
    expect(JSON.parse(String(server.to("POST", "/v2/retrieval/search")[0]?.body))).toEqual({ query: "q", filter });
  });

  test("content URLs by path and by id", async () => {
    server
      .withDefaultSpace()
      .route("GET", "/v2/spaces/spc_default/files/content-url", { json: { url: "https://objects.invalid/x" } })
      .route("GET", "/v2/entries/ent_1/content-url", { json: { url: "https://objects.invalid/y" } });
    const mb = client();
    expect((await mb.files.contentUrl("/a.pdf", { expiresIn: 60 })).url).toBe("https://objects.invalid/x");
    expect((await mb.entries.contentUrl("ent_1", { version: "ver_1" })).url).toBe("https://objects.invalid/y");
    const byPath = server.to("GET", "/v2/spaces/spc_default/files/content-url")[0]?.query;
    expect([byPath?.get("path"), byPath?.get("expires_in")]).toEqual(["/a.pdf", "60"]);
    expect(server.to("GET", "/v2/entries/ent_1/content-url")[0]?.query.get("version")).toBe("ver_1");
  });

  test("entries.content asks for a window of the text only when offset or maxChars is given", async () => {
    const window = { offset: 0, returned_chars: 4, total_chars: 9, truncated: true, next_offset: 4 };
    server.route("GET", "/v2/entries/ent_1/content", {
      json: { entry_id: "ent_1", version_id: "ver_1", view: "text", text: "Once", content_window: window },
    });
    const mb = client();
    const content = await mb.entries.content("ent_1", { view: "text", offset: 0, maxChars: 4 });
    expect(content.content_window).toEqual(window);
    await mb.entries.content("ent_1", { view: "text", maxChars: 100000 });
    await mb.entries.content("ent_1", { view: "text" });
    const [windowed, maxOnly, plain] = server.to("GET", "/v2/entries/ent_1/content");
    expect([windowed?.query.get("offset"), windowed?.query.get("max_chars")]).toEqual(["0", "4"]);
    expect([maxOnly?.query.has("offset"), maxOnly?.query.get("max_chars")]).toEqual([false, "100000"]);
    expect([plain?.query.has("offset"), plain?.query.has("max_chars")]).toEqual([false, false]);
  });

  test("webhooks: create, list, read, update, rotate, deliveries and delete reach their routes", async () => {
    const hook = { id: "whk_1", url: "https://hooks.example.com/in" };
    server
      .withDefaultSpace()
      .route("POST", "/v2/spaces/spc_default/webhooks", { status: 201, json: { ...hook, secret: "whsec_x" } })
      .route("GET", "/v2/spaces/spc_default/webhooks", { json: { data: [hook] } })
      .route("GET", "/v2/webhooks/whk_1", { json: hook })
      .route("PATCH", "/v2/webhooks/whk_1", { json: hook })
      .route("POST", "/v2/webhooks/whk_1/rotate-secret", { json: { webhook_id: "whk_1", secret: "whsec_y" } })
      .route("GET", "/v2/webhooks/whk_1/deliveries", { json: { data: [{ id: "wha_1" }] } })
      .route("DELETE", "/v2/webhooks/whk_1", { status: 204 });
    const mb = client();
    expect((await mb.webhooks.create({ url: hook.url, ops: ["create"] })).secret).toBe("whsec_x");
    expect(JSON.parse(String(server.to("POST", "/v2/spaces/spc_default/webhooks")[0]?.body))).toEqual({
      url: hook.url,
      ops: ["create"],
    });
    const listed: string[] = [];
    for await (const item of mb.webhooks.list()) listed.push(item.id);
    expect(listed).toEqual(["whk_1"]);
    expect((await mb.webhooks.get("whk_1")).id).toBe("whk_1");
    await mb.webhooks.update("whk_1", { status: "active", reset_cursor: true });
    expect(JSON.parse(String(server.to("PATCH", "/v2/webhooks/whk_1")[0]?.body))).toEqual({ status: "active", reset_cursor: true });
    expect((await mb.webhooks.rotateSecret("whk_1")).secret).toBe("whsec_y");
    const attempts: string[] = [];
    for await (const item of mb.webhooks.deliveries("whk_1")) attempts.push(item.id);
    expect(attempts).toEqual(["wha_1"]);
    await mb.webhooks.delete("whk_1");
    expect(server.to("DELETE", "/v2/webhooks/whk_1")).toHaveLength(1);
  });

  test("transfers: export, import and the archive URL reach their routes; fork is planned", async () => {
    server
      .withDefaultSpace()
      .route("POST", "/v2/spaces/spc_default/exports", { status: 202, json: { job_id: "tjb_e" } })
      .route("POST", "/v2/spaces/spc_default/imports", { status: 202, json: { job_id: "tjb_i" } })
      .route("GET", "/v2/jobs/tjb_e/content-url", {
        json: { url: "https://objects.invalid/x", method: "GET", expires_at: "2026-11-08T00:00:00Z", job_id: "tjb_e", size_bytes: 3, media_type: "application/x-tar", sha256: "a" },
      })
      .route("POST", "/v2/spaces/spc_default/forks", apiError(404, "not_found"));
    const mb = client();
    expect((await mb.transfers.startExport({ snapshot: "before", path: "/docs" })).job_id).toBe("tjb_e");
    expect(JSON.parse(String(server.to("POST", "/v2/spaces/spc_default/exports")[0]?.body))).toEqual({ snapshot: "before", path: "/docs" });
    expect((await mb.transfers.startImport({ source_entry_id: "ent_1", on_conflict: "overwrite" })).job_id).toBe("tjb_i");
    expect(JSON.parse(String(server.to("POST", "/v2/spaces/spc_default/imports")[0]?.body))).toEqual({
      source_entry_id: "ent_1",
      on_conflict: "overwrite",
    });
    expect((await mb.transfers.archiveUrl("tjb_e", { expiresIn: 60 })).size_bytes).toBe(3);
    expect(server.to("GET", "/v2/jobs/tjb_e/content-url")[0]?.query.get("expires_in")).toBe("60");
    const error = await failure(mb.transfers.fork({ name: "copy" }));
    expect(error.status).toBe(404);
  });

  test("webhook signatures verify against the raw body, within five minutes", async () => {
    // HMAC-SHA256("whsec_test", "1700000000." + body), the same vector as the Python SDK test.
    const body = '{"type":"space.changes"}';
    const header = "t=1700000000,v1=c61dd2e85730e87bcc01da4f3def4257fa40c61c6e792a34051971ee140f7579";
    const base = { secret: "whsec_test", header, body, nowSeconds: 1_700_000_100 };
    expect(await verifyWebhookSignature(base)).toBe(true);
    expect(await verifyWebhookSignature({ ...base, body: new TextEncoder().encode(body) })).toBe(true);
    expect(await verifyWebhookSignature({ ...base, body: `${body} ` })).toBe(false);
    expect(await verifyWebhookSignature({ ...base, secret: "whsec_other" })).toBe(false);
    expect(await verifyWebhookSignature({ ...base, nowSeconds: 1_700_000_301 })).toBe(false);
    expect(await verifyWebhookSignature({ ...base, header: undefined })).toBe(false);
    expect(await verifyWebhookSignature({ ...base, header: `t=1700000000,v1=${"0".repeat(64)},${header.split(",")[1]}` })).toBe(true);
    expect((await parseWebhook(base)).type).toBe("space.changes");
    await expect(parseWebhook({ ...base, secret: "whsec_other" })).rejects.toThrow(/signature/u);
  });

  test("an empty webhook secret never verifies, and does not throw", async () => {
    // HMAC-SHA256("", "1700000000." + body): what anyone can sign when the receiver's secret is unset.
    const body = '{"type":"space.changes"}';
    const header = "t=1700000000,v1=994fdaa5b27d996bae6cdf8283469e732cc52c0815fa10a9556b132223fe5b82";
    const base = { secret: "", header, body, nowSeconds: 1_700_000_100 };
    expect(await verifyWebhookSignature(base)).toBe(false);
    await expect(parseWebhook(base)).rejects.toThrow(/signature/u);
    const good = "t=1700000000,v1=c61dd2e85730e87bcc01da4f3def4257fa40c61c6e792a34051971ee140f7579";
    expect(await verifyWebhookSignature({ ...base, secret: "whsec_test", header: good })).toBe(true);
  });

  test("snapshots: create, list, read and delete; snapshot reads pass the ref through", async () => {
    server
      .withDefaultSpace()
      .route("POST", "/v2/spaces/spc_default/snapshots", { status: 201, json: { id: "snp_1", name: "v1" } })
      .route("GET", "/v2/spaces/spc_default/snapshots", { json: { data: [{ id: "snp_1" }] } })
      .route("GET", "/v2/snapshots/snp_1", { json: { id: "snp_1" } })
      .route("DELETE", "/v2/snapshots/snp_1", { status: 204 })
      .route("GET", "/v2/spaces/spc_default/tree", { json: { data: [], changes_cursor: "ch1.x.1" } })
      .route("GET", "/v2/spaces/spc_default/files/content-url", { json: { url: "https://objects.invalid/x" } });
    const mb = client();
    expect((await mb.snapshots.create("v1")).id).toBe("snp_1");
    expect(JSON.parse(String(server.to("POST", "/v2/spaces/spc_default/snapshots")[0]?.body))).toEqual({ name: "v1" });
    const listed: string[] = [];
    for await (const snapshot of mb.snapshots.list()) listed.push(snapshot.id);
    expect(listed).toEqual(["snp_1"]);
    expect((await mb.snapshots.get("snp_1")).id).toBe("snp_1");
    await mb.snapshots.delete("snp_1");
    expect(server.to("DELETE", "/v2/snapshots/snp_1")).toHaveLength(1);
    await mb.tree.snapshot("/", { snapshot: "v1" });
    expect(server.to("GET", "/v2/spaces/spc_default/tree")[0]?.query.get("snapshot")).toBe("v1");
    await mb.files.contentUrl("/a.pdf", { snapshot: "v1" });
    expect(server.to("GET", "/v2/spaces/spc_default/files/content-url")[0]?.query.get("snapshot")).toBe("v1");
  });

  test("memory settings: read and change the dreaming mode of a Space", async () => {
    server
      .withDefaultSpace()
      .route("GET", "/v2/spaces/spc_default/memory/settings", { json: { space_id: "spc_default", memory_dreaming: "propose", dormancy: "report" } })
      .route("PATCH", "/v2/spaces/spc_other/memory/settings", { json: { space_id: "spc_other", memory_dreaming: "off", dormancy: "report" } });
    const mb = client();
    expect((await mb.memory.settings.get()).memory_dreaming).toBe("propose");
    expect((await mb.memory.settings.update("off", { space: "spc_other" })).memory_dreaming).toBe("off");
    const patch = server.to("PATCH", "/v2/spaces/spc_other/memory/settings")[0];
    expect(JSON.parse(String(patch?.body))).toEqual({ memory_dreaming: "off" });
    expect(patch?.headers["idempotency-key"]).toBeDefined();
    // Only dormancy changes: fields not given stay out of the request body.
    await mb.memory.settings.update({ dormancy: "apply" }, { space: "spc_other" });
    expect(JSON.parse(String(server.to("PATCH", "/v2/spaces/spc_other/memory/settings")[1]?.body))).toEqual({ dormancy: "apply" });
    await mb.memory.settings.update({ d4: "shadow" }, { space: "spc_other" });
    expect(JSON.parse(String(server.to("PATCH", "/v2/spaces/spc_other/memory/settings")[2]?.body))).toEqual({ d4: "shadow" });
    await mb.memory.settings.update({ memoryDreaming: "propose", dormancy: "report" }, { space: "spc_other" });
    expect(JSON.parse(String(server.to("PATCH", "/v2/spaces/spc_other/memory/settings")[3]?.body)))
      .toEqual({ memory_dreaming: "propose", dormancy: "report" });
  });

  test("dreams: start, list, read, actions and undo", async () => {
    const dream = { id: "drm_1", space_id: "spc_default", scope: "project", status: "succeeded", counts: { dormant_marked: 1 } };
    server
      .withDefaultSpace()
      .route("POST", "/v2/spaces/spc_default/memory/dreams", { status: 202, json: { job_id: "drm_1" } })
      .route("GET", "/v2/spaces/spc_default/memory/dreams", { json: { data: [dream] } })
      .route("GET", "/v2/memory/dreams/drm_1", { json: dream })
      .route("GET", "/v2/memory/dreams/drm_1/actions", { json: { data: [{ seq: 1, memory_id: "distill:e:f" }] } })
      .route("GET", "/v2/memory/dreams/drm_1/judgments", { json: { data: [{ id: "mpr_1", outcome: "shadow" }] } })
      .route("POST", "/v2/memory/dreams/drm_1/undo", { json: { ...dream, undone_at: "2026-11-08T00:00:00.000000Z" } });
    const mb = client();
    expect((await mb.memory.dreams.start({ scope: "project" })).job_id).toBe("drm_1");
    const start = server.to("POST", "/v2/spaces/spc_default/memory/dreams")[0];
    expect(JSON.parse(String(start?.body))).toEqual({ scope: "project" });
    expect(start?.headers["idempotency-key"]).toBeDefined();
    expect((await mb.memory.dreams.list({ status: "succeeded" }).toArray()).map((item) => item.id)).toEqual(["drm_1"]);
    expect(server.to("GET", "/v2/spaces/spc_default/memory/dreams")[0]?.query.get("status")).toBe("succeeded");
    expect((await mb.memory.dreams.get("drm_1")).id).toBe("drm_1");
    expect((await mb.memory.dreams.actions("drm_1").toArray()).map((item) => item.seq)).toEqual([1]);
    expect((await mb.memory.dreams.judgments("drm_1", { limit: 5 }).toArray()).map((item) => item.outcome)).toEqual(["shadow"]);
    expect(server.to("GET", "/v2/memory/dreams/drm_1/judgments")[0]?.query.get("limit")).toBe("5");
    expect((await mb.memory.dreams.undo("drm_1")).undone_at).toBeDefined();
    expect(JSON.parse(String(server.to("POST", "/v2/memory/dreams/drm_1/undo")[0]?.body))).toEqual({});
  });

  test("forget requests: list with the Space filter, undo", async () => {
    const request = { id: "req_1", space_id: "spc_x", entry_id: "ent_1", text: "User asked to forget their salary.", keywords: ["salary"], requested_at: "2026-11-25T00:00:00.000000Z", memories: [] };
    server
      .route("GET", "/v2/forget-requests", { json: { data: [request] } })
      .route("POST", "/v2/forget-requests/req_1/undo", { json: { id: "req_1", status: "undone", restored: [] } });
    const mb = client();
    expect((await mb.memories.forgetRequests({ space: "spc_x" }).toArray()).map((item) => item.id)).toEqual(["req_1"]);
    expect(server.to("GET", "/v2/forget-requests")[0]?.query.get("space_id")).toBe("spc_x");
    expect((await mb.memories.undoForgetRequest("req_1")).status).toBe("undone");
  });

  test("memories: forget keeps it restorable, erase removes it, restore brings it back", async () => {
    const id = "distill:ent_1:fact_a";
    const path = `/v2/memories/${encodeURIComponent(id)}`;
    server
      .route("DELETE", path, { json: { memory_id: id, status: "forgotten", restorable: true } })
      .route("POST", `${path}/restore`, { json: { memory_id: id, status: "restored", restored: [] } });
    const mb = client();
    expect((await mb.memories.forget(id)).restorable).toBe(true);
    expect(server.to("DELETE", path)[0]?.query.get("mode")).toBeNull();
    await mb.memories.erase(id);
    expect(server.to("DELETE", path)[1]?.query.get("mode")).toBe("erase");
    await mb.memories.forget(id, { mode: "erase" });
    expect(server.to("DELETE", path)[2]?.query.get("mode")).toBe("erase");
    expect((await mb.memories.restore(id)).status).toBe("restored");
    expect(server.to("POST", `${path}/restore`)).toHaveLength(1);
  });

  test("memory proposals: list, read, approve, reject", async () => {
    const proposal = { id: "mpr_1", space_id: "spc_default", scope: "project", dream_id: "drm_1", kind: "merge", status: "open" };
    server
      .withDefaultSpace()
      .route("GET", "/v2/spaces/spc_default/memory/proposals", { json: { data: [proposal] } })
      .route("GET", "/v2/memory/proposals/mpr_1", { json: proposal })
      .route("POST", "/v2/memory/proposals/mpr_1/reject", { json: { ...proposal, status: "rejected" } })
      .route("POST", "/v2/memory/proposals/mpr_1/approve", { json: { ...proposal, status: "approved" } });
    const mb = client();
    expect((await mb.memory.proposals.list({ status: "open", dreamId: "drm_1" }).toArray()).map((item) => item.id)).toEqual(["mpr_1"]);
    const listed = server.to("GET", "/v2/spaces/spc_default/memory/proposals")[0];
    expect(listed?.query.get("status")).toBe("open");
    expect(listed?.query.get("dream_id")).toBe("drm_1");
    expect((await mb.memory.proposals.get("mpr_1")).kind).toBe("merge");
    expect((await mb.memory.proposals.reject("mpr_1")).status).toBe("rejected");
    const reject = server.to("POST", "/v2/memory/proposals/mpr_1/reject")[0];
    expect(JSON.parse(String(reject?.body))).toEqual({});
    expect(reject?.headers["idempotency-key"]).toBeDefined();
    expect((await mb.memory.proposals.approve("mpr_1")).status).toBe("approved");
    const approve = server.to("POST", "/v2/memory/proposals/mpr_1/approve")[0];
    expect(JSON.parse(String(approve?.body))).toEqual({});
    expect(approve?.headers["idempotency-key"]).toBeDefined();
  });

  test("a project memory goes to the default Space", async () => {
    server.withDefaultSpace().route("POST", "/v2/memories", { status: 201, json: { id: "mem_1" } });
    await client().memories.create({ scope: "project", kind: "fact", text: "x" });
    expect(JSON.parse(String(server.to("POST", "/v2/memories")[0]?.body)).space_id).toBe("spc_default");
  });
});

describe("branches", () => {
  test("branches address the default Space and merge with an idempotency key", async () => {
    const merge = "/v2/spaces/spc_default/branches/brn_1/merge";
    server
      .withDefaultSpace()
      .route("POST", "/v2/spaces/spc_default/branches", { status: 201, json: { id: "brn_1" } })
      .route("POST", merge, {
        json: { branch_id: "brn_1", state: "merged", merged: ["/a.md"], skipped: [], merged_items: [], skipped_items: [] },
      });
    const mb = client();
    const branch = await mb.branches.create({ name: "try" });
    await mb.branches.merge(branch.id, { message: "done", on_conflict: "abort" });
    expect(server.to("POST", merge)[0]?.headers["idempotency-key"]).toBeTruthy();
  });

  test("startMerge and tree.start ask for a job; merge and apply do not", async () => {
    const merge = "/v2/spaces/spc_default/branches/brn_1/merge";
    const operations = "/v2/spaces/spc_default/tree/operations";
    server
      .withDefaultSpace()
      .route("POST", merge, { status: 202, json: { job_id: "tjb_1" } })
      .route("POST", operations, { status: 202, json: { job_id: "tjb_2" } })
      .route("GET", "/v2/jobs/tjb_2", { json: { id: "tjb_2", status: "running", stage: "tree.delete", progress: { done: 200, total: 254 } } });
    const mb = client();
    expect(await mb.branches.startMerge("brn_1", { message: "all" })).toEqual({ job_id: "tjb_1" });
    expect(await mb.tree.start({ op: "delete", path: "/big", recursive: true })).toEqual({ job_id: "tjb_2" });
    expect((await mb.jobs.get("tjb_2")).progress).toEqual({ done: 200, total: 254 });
    expect(server.to("POST", merge)[0]?.headers["prefer"]).toBe("respond-async");
    expect(JSON.parse(String(server.to("POST", operations)[0]?.body))).toEqual({ operations: [{ op: "delete", path: "/big", recursive: true }] });
    expect(server.to("POST", operations)[0]?.headers["prefer"]).toBe("respond-async");
    server.route("POST", operations, { json: { delete_batch_id: "dlb_1" } });
    await mb.tree.delete("/small", { recursive: true });
    expect(server.to("POST", operations)[1]?.headers["prefer"]).toBeUndefined();
  });

  test("a merge conflict exposes the conflicting paths", async () => {
    const conflict = { path: "/a.md", base_version_id: "ver_1", main_version_id: "ver_2", branch_version_id: "abc" };
    server.withDefaultSpace().route("POST", "/v2/spaces/spc_default/branches/brn_1/merge", {
      status: 409,
      json: { error: { code: "merge_conflict", message: "conflict", conflicts: [conflict] } },
    });
    const error = await client()
      .branches.merge("brn_1", { message: "done" })
      .catch((caught: unknown) => caught);
    expect(error).toMatchObject({ code: "merge_conflict", conflicts: [conflict] });
  });

  test("files, tree and uploads pass the branch through", async () => {
    const files = "/v2/spaces/spc_default/files";
    server
      .withDefaultSpace()
      .route("PUT", files, { json: { branch_id: "brn_1", etag: "\"abc\"", version_id: "abc" } })
      .route("POST", "/v2/spaces/spc_default/tree/operations", { json: { results: [] } });
    const mb = client();
    const written = await mb.files.write("/a.md", "x", { branch: "brn_1", mode: "755" });
    expect(written.branch_id).toBe("brn_1");
    await mb.tree.apply([{ op: "symlink", path: "/l", target: "a.md" }], { branch: "brn_1" });
    const put = server.to("PUT", files)[0]?.query;
    expect(put?.get("branch")).toBe("brn_1");
    expect(put?.get("mode")).toBe("755");
    expect(server.to("POST", "/v2/spaces/spc_default/tree/operations")[0]?.query.get("branch")).toBe("brn_1");
  });

  test("a branch feed keeps a high-water mark per source", async () => {
    const changes = "/v2/spaces/spc_default/changes";
    const event = (source: string, seq: number) => ({ source, seq, op: "update", created_at: "2026-11-06T00:00:00Z" });
    server.withDefaultSpace().route("GET", changes, {
      json: { data: [event("branch", 9), event("main", 3)], cursor: "c1", has_more: false },
    });
    const seen: string[] = [];
    for await (const change of client().changes.watch({ branch: "brn_1", waitSeconds: 0 })) {
      seen.push(`${change.source}:${change.seq}`);
      if (seen.length === 2) break;
    }
    expect(seen).toEqual(["branch:9", "main:3"]);
  });
});

describe("proposals", () => {
  test("submit sends Prefer: handling=proposal and returns the 202 receipt; review calls reach their routes", async () => {
    const receipt = { applied: false, proposal_id: "prop_1", entry_id: "ent_1", base_version_id: "ver_1", proposed_version_id: "ver_2" };
    const reviewed = { id: "prop_1", status: "approved" };
    server
      .withDefaultSpace()
      .route("PUT", FILES, { status: 202, json: receipt })
      .route("GET", "/v2/spaces/spc_default/proposals", { json: { data: [reviewed] } })
      .route("POST", "/v2/proposals/prop_1/approve", { json: reviewed })
      .route("GET", "/v2/proposals/prop_1/diff", { json: { identical: false } });
    const mb = client();
    expect(await mb.proposals.submit("/theirs.md", "agent text")).toEqual(receipt);
    expect(server.to("PUT", FILES)[0]?.headers.prefer).toBe("handling=proposal");
    expect(await mb.proposals.list({ status: "approved" }).toArray()).toEqual([reviewed]);
    expect(server.to("GET", "/v2/spaces/spc_default/proposals")[0]?.query.get("status")).toBe("approved");
    expect(await mb.proposals.approve("prop_1", { message: "ok" })).toEqual(reviewed);
    expect(JSON.parse(server.to("POST", "/v2/proposals/prop_1/approve")[0]?.body.toString() ?? "")).toEqual({ message: "ok" });
    await mb.proposals.diff("prop_1", { against: "latest" });
    expect(server.to("GET", "/v2/proposals/prop_1/diff")[0]?.query.get("against")).toBe("latest");
  });
});
