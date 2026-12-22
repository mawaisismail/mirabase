import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { apiError, FakeDeveloperServer, sha256Base64 } from "../../test-support/fake-developer-server.js";
import { type ContentView, MAX_PUT_BYTES, Mirabase, MirabaseConfigError, MirabaseError } from "./index.js";

const FILES = "/v2/spaces/spc_default/files";
const UPLOADS = "/v2/spaces/spc_default/uploads";
const wrote = { entry: { id: "ent_1" }, version_id: "ver_1", version_created: true };
const fileHeaders = {
  ETag: '"ver_1"',
  "Mirabase-Entry-Id": "ent_1",
  "Mirabase-Version-Id": "ver_1",
  "Mirabase-Knowledge-State": "searchable",
};

let server: FakeDeveloperServer;
let mb: Mirabase;

beforeEach(async () => {
  server = (await new FakeDeveloperServer().start()).withDefaultSpace();
  mb = new Mirabase({ apiKey: "mb_live_test", baseUrl: server.url, sleep: async () => undefined });
});

afterEach(() => server.stop());

describe("files", () => {
  test("readIfChanged downloads only a new version", async () => {
    server.route("GET", FILES, (request) =>
      request.headers["if-none-match"] === '"ver_1"'
        ? { status: 304, headers: { ETag: '"ver_1"' } }
        : { text: "new body", headers: { ...fileHeaders, ETag: '"ver_2"' } },
    );
    await expect(mb.files.readIfChanged("/a.md", '"ver_1"')).resolves.toBeUndefined();
    const changed = await mb.files.readIfChanged("/a.md", '"ver_0"');
    expect(changed?.text()).toBe("new body");
    expect(changed?.etag).toBe('"ver_2"');
  });

  test("write and edit carry the session id as a query parameter", async () => {
    const receipt = { json: { entry: { id: "e1" }, version_id: "ver_1", version_created: true } };
    server.route("PUT", FILES, receipt).route("PATCH", FILES, receipt);
    await mb.files.write("/a.md", "a", { sessionId: "sess-1" });
    await mb.files.edit("/a.md", { old_text: "a", new_text: "b" }, { sessionId: "sess-2" });
    await mb.files.write("/b.md", "b");
    expect(server.to("PUT", FILES).map((request) => request.query.get("session_id"))).toEqual(["sess-1", null]);
    expect(server.to("PATCH", FILES)[0]?.query.get("session_id")).toBe("sess-2");
  });

  test("write and edit carry the message and base version as query parameters, only when given", async () => {
    const receipt = { json: { entry: { id: "e1" }, version_id: "ver_1", version_created: true } };
    server.route("PUT", FILES, receipt).route("PATCH", FILES, receipt);
    await mb.files.write("/a.md", "a", { message: "why", baseVersionId: "ver_0" });
    await mb.files.write("/a.md", "a", { message: "" });
    await mb.files.write("/a.md", "a");
    await mb.files.edit("/a.md", { old_text: "a", new_text: "b" }, { message: "fix" });
    await mb.files.edit("/a.md", { old_text: "b", new_text: "c" });
    expect(
      server.to("PUT", FILES).map((request) => [request.query.get("message"), request.query.get("base_version_id")]),
    ).toEqual([
      ["why", "ver_0"],
      ["", null],
      [null, null],
    ]);
    expect(server.to("PATCH", FILES).map((request) => request.query.get("message"))).toEqual(["fix", null]);
    expect(server.to("PATCH", FILES).every((request) => !request.query.has("base_version_id"))).toBe(true);
  });

  test("write carries occurredAt, metadata and memoryExclude in the query, and only when given", async () => {
    server.route("PUT", FILES, { json: { entry: { id: "e1" }, version_id: "ver_1", version_created: true } });
    await mb.files.write("/clip.md", "a", {
      occurredAt: new Date("2024-03-05T02:00:00Z"),
      metadata: { device: "cam-01", tags: ["door", "night"] },
      memoryExclude: true,
    });
    await mb.files.write("/clip.md", "a", { occurredAt: "2024-03-05T10:00:00+08:00", memoryExclude: false });
    await mb.files.write("/plain.md", "b");
    const queries = server.to("PUT", FILES).map((request) => request.query);
    expect(queries.map((query) => query.get("occurred_at"))).toEqual(["2024-03-05T02:00:00.000Z", "2024-03-05T10:00:00+08:00", null]);
    expect(JSON.parse(queries[0]?.get("metadata") ?? "null")).toEqual({ device: "cam-01", tags: ["door", "night"] });
    expect(queries.map((query) => query.get("memory_exclude"))).toEqual(["true", "false", null]);
    expect(queries[2]?.has("metadata")).toBe(false);
  });

  test("readRange asks for the bytes it names", async () => {
    server.route("GET", FILES, { status: 206, text: "0123456789", headers: fileHeaders });
    const bytes = await mb.files.readRange("/big.bin", { start: 100, end: 110 });
    expect(new TextDecoder().decode(bytes)).toBe("0123456789");
    expect(server.to("GET", FILES)[0]?.headers["range"]).toBe("bytes=100-109");
  });

  test("read asks for a window of the text only when offset or maxChars is given", async () => {
    const window = { offset: 16000, returned_chars: 10, total_chars: 40000, truncated: true, next_offset: 16010 };
    server.route("GET", FILES, {
      json: { entry_id: "ent_1", version_id: "ver_1", view: "text", text: "0123456789", content_window: window },
    });
    const content = await mb.files.read("/talk.md", { view: "text", offset: 16000, maxChars: 10 });
    expect(content.content_window).toEqual(window);
    await mb.files.read("/talk.md", { view: "text", branch: "draft", offset: 5 });
    await mb.files.read("/talk.md", { view: "text" });
    const [windowed, onBranch, plain] = server.to("GET", FILES);
    expect(windowed?.query.get("offset")).toBe("16000");
    expect(windowed?.query.get("max_chars")).toBe("10");
    expect(onBranch?.query.get("branch")).toBe("draft");
    expect(onBranch?.query.get("offset")).toBe("5");
    expect(onBranch?.query.has("max_chars")).toBe(false);
    expect(plain?.query.has("offset")).toBe(false);
    expect(plain?.query.has("max_chars")).toBe(false);
  });

  test("offset and maxChars are typed on the text view only", () => {
    // Never called: `pnpm --filter @mirabase/sdk typecheck` fails if a window is accepted on another view.
    const otherViews = () => {
      // @ts-expect-error the table view answers 422 to a window
      void mb.files.read("/t.csv", { view: "table", offset: 0 });
      // @ts-expect-error the recognized view answers 422 to a window
      void mb.entries.content("ent_1", { view: "recognized", maxChars: 10 });
    };
    expect(typeof otherViews).toBe("function");
  });

  test("a view held in a variable still typechecks, as it did before the window options", () => {
    // Never called: `pnpm --filter @mirabase/sdk typecheck` fails if a `ContentView` variable stops matching.
    const anyView = (view: ContentView) => {
      void mb.files.read("/notes/a.md", { view });
      void mb.entries.content("ent_1", { view });
    };
    expect(typeof anyView).toBe("function");
  });

  test("versions and revert work by path", async () => {
    server
      .queue("GET", `${FILES}/versions`, { json: { data: [{ id: "ver_2" }], next_cursor: "c2" } })
      .queue("GET", `${FILES}/versions`, { json: { data: [{ id: "ver_1" }] } })
      .route("POST", `${FILES}/revert`, { json: { id: "ent_1", latest_version_id: "ver_3" } });
    const versions = await mb.files.versions("/a.md").toArray();
    expect(versions.map((version) => version.id)).toEqual(["ver_2", "ver_1"]);
    expect(server.to("GET", `${FILES}/versions`)[0]?.query.get("path")).toBe("/a.md");
    const entry = await mb.files.revert("/a.md", "ver_1", { ifMatch: '"ver_2"' });
    expect(entry.latest_version_id).toBe("ver_3");
    const request = server.to("POST", `${FILES}/revert`)[0];
    expect(request?.query.get("path")).toBe("/a.md");
    expect(JSON.parse(String(request?.body))).toEqual({ version_id: "ver_1" });
    expect(request?.headers["if-match"]).toBe('"ver_2"');
  });

  test("write sends the path, the bytes, the type and the preconditions", async () => {
    server.route("PUT", FILES, { status: 201, json: wrote });
    await expect(mb.files.write("/docs/a b.md", "héllo", { createOnly: true })).resolves.toEqual(wrote);
    const request = server.to("PUT", FILES)[0];
    expect(request?.query.get("path")).toBe("/docs/a b.md");
    expect(request?.body.toString("utf8")).toBe("héllo");
    expect(request?.headers["content-type"]).toBe("text/plain");
    expect(request?.headers["if-none-match"]).toBe("*");
  });

  test("write keeps bytes exact and takes the type of a Blob", async () => {
    server.route("PUT", FILES, { json: wrote });
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x0d, 0x0a, 0x00]);
    await mb.files.write("/a.bin", bytes, { ifMatch: '"ver_0"' });
    await mb.files.write("/b.png", new Blob([bytes], { type: "image/png" }));
    const [first, second] = server.to("PUT", FILES);
    expect([...(first?.body ?? [])]).toEqual([...bytes]);
    expect(first?.headers["content-type"]).toBe("application/octet-stream");
    expect(first?.headers["if-match"]).toBe('"ver_0"');
    expect(second?.headers["content-type"]).toBe("image/png");
  });

  test("waitSeconds asks the service to hold the response", async () => {
    server.route("PUT", FILES, { json: wrote });
    await mb.files.write("/a.md", "a", { waitSeconds: 5 });
    expect(server.to("PUT", FILES)[0]?.headers.prefer).toBe("wait=5");
  });

  test("read returns bytes with the version headers", async () => {
    server.route("GET", FILES, { text: "body", headers: { ...fileHeaders, "content-type": "text/markdown" } });
    const file = await mb.files.read("/a.md", { version: "ver_1" });
    expect(file.text()).toBe("body");
    expect(file.etag).toBe('"ver_1"');
    expect(file.stat).toMatchObject({
      entryId: "ent_1",
      versionId: "ver_1",
      knowledgeState: "searchable",
      contentType: "text/markdown",
    });
    expect(server.to("GET", FILES)[0]?.query.get("version")).toBe("ver_1");
  });

  test("the JSON views come back parsed", async () => {
    server.route("GET", FILES, (request) => ({
      json:
        request.query.get("view") === "meta"
          ? { id: "ent_1" }
          : { entry_id: "ent_1", version_id: "v", view: "text", text: "parsed" },
    }));
    await expect(mb.files.read("/a.pdf", { view: "meta" })).resolves.toEqual({ id: "ent_1" });
    await expect(mb.files.readText("/a.pdf")).resolves.toBe("parsed");
  });

  test("stream hands over the body without buffering", async () => {
    server.route("GET", FILES, { text: "streamed", headers: fileHeaders });
    const { body, stat } = await mb.files.stream("/a.md");
    expect(stat.etag).toBe('"ver_1"');
    expect(await new Response(body).text()).toBe("streamed");
  });

  test("stat reads the headers of a HEAD", async () => {
    server.route("HEAD", FILES, { headers: { ...fileHeaders, "content-length": "42" } });
    await expect(mb.files.stat("/a.md")).resolves.toMatchObject({ entryId: "ent_1", size: 42 });
  });

  test("a failed HEAD still reports its status", async () => {
    server.route("HEAD", FILES, { status: 404 });
    const error = await mb.files.stat("/a.md").catch((caught: unknown) => caught);
    expect(error).toMatchObject({ status: 404, code: "http_404" });
  });

  test("edit takes one edit or several", async () => {
    server.route("PATCH", FILES, { json: wrote });
    await mb.files.edit("/a.md", { old_text: "a", new_text: "b" });
    await mb.files.edit("/a.md", [{ old_text: "c", new_text: "d", replace_all: true }], { ifMatch: '"v"' });
    const [first, second] = server.to("PATCH", FILES);
    expect(JSON.parse(String(first?.body)).edits).toHaveLength(1);
    expect(JSON.parse(String(second?.body)).edits[0].replace_all).toBe(true);
    expect(second?.headers["if-match"]).toBe('"v"');
    expect(first?.headers["idempotency-key"]).toBeTruthy();
  });

  test("delete and batch", async () => {
    server
      .route("DELETE", FILES, { json: { entry_id: "ent_1", deleted: true } })
      .route("POST", `${FILES}/batch`, { json: { data: [{ path: "/a", status: 200 }] } });
    await expect(mb.files.delete("/a.md")).resolves.toMatchObject({ deleted: true });
    await expect(mb.files.batch([{ op: "put", path: "/a", content: "x" }])).resolves.toEqual([
      { path: "/a", status: 200 },
    ]);
    // The session a batch came from goes in the body, once for the whole batch; without it the key is absent.
    await mb.files.batch([{ op: "put", path: "/a", content: "y" }], { sessionId: "sess-9" });
    expect(server.to("POST", `${FILES}/batch`).map((request) => JSON.parse(String(request.body)).session_id)).toEqual([
      undefined,
      "sess-9",
    ]);
  });
});

describe("large files", () => {
  const PART_SIZE = 8 * 1024 * 1024;
  const size = MAX_PUT_BYTES + 1;
  const parts = Math.ceil(size / PART_SIZE);
  const content = new Uint8Array(size).map((_, index) => index % 251);

  function stubUpload(): void {
    server
      .route("POST", UPLOADS, {
        status: 201,
        json: { id: "upl_1", path: "/big.bin", part_size: PART_SIZE, expires_at: "2026-11-07T00:00:00Z" },
      })
      .route("POST", "/v2/uploads/upl_1/parts", (request) => ({
        json: {
          data: JSON.parse(String(request.body)).part_numbers.map((part_number: number) => ({
            part_number,
            url: `${server.url}/store/${part_number}?sig=abc`,
          })),
          expires_at: "2026-11-07T00:00:00Z",
          required_headers: { "content-type": "application/zip" },
        },
      }))
      .route("POST", "/v2/uploads/upl_1/complete", { json: wrote })
      .route("POST", "/v2/uploads/upl_1/abort", { status: 204 });
    for (let part = 1; part <= parts; part += 1) {
      server.route("PUT", `/store/${part}`, { headers: { ETag: `"etag-${part}"` } });
    }
  }

  test("a large write refuses message or baseVersionId before anything is sent", async () => {
    await expect(mb.files.write("/big.bin", content, { message: "why" })).rejects.toBeInstanceOf(MirabaseConfigError);
    await expect(mb.files.write("/big.bin", content, { baseVersionId: "ver_0" })).rejects.toBeInstanceOf(MirabaseConfigError);
    expect(server.to("POST", UPLOADS)).toEqual([]);
    expect(server.to("PUT", FILES)).toEqual([]);
  });

  test("a large write carries its session id on the completion", async () => {
    stubUpload();
    await mb.files.write("/big.bin", content, { contentType: "application/zip", sessionId: "sess-big" });
    await mb.files.write("/big.bin", content, { contentType: "application/zip" });
    expect(server.to("POST", "/v2/uploads/upl_1/complete").map((request) => JSON.parse(String(request.body)).session_id)).toEqual([
      "sess-big",
      undefined,
    ]);
  });

  test("a large write carries occurredAt, metadata and memoryExclude on the completion", async () => {
    stubUpload();
    await mb.files.write("/big.bin", content, {
      contentType: "application/zip",
      occurredAt: new Date("2024-03-05T02:00:00Z"),
      metadata: { device: "cam-01" },
      memoryExclude: true,
    });
    const body = JSON.parse(String(server.to("POST", "/v2/uploads/upl_1/complete")[0]?.body));
    expect(body).toMatchObject({ occurred_at: "2024-03-05T02:00:00.000Z", metadata: { device: "cam-01" }, memory_exclude: true });
  });

  test("exactly 16 MiB still goes through PUT", async () => {
    server.route("PUT", FILES, { json: wrote });
    await mb.files.write("/edge.bin", new Uint8Array(MAX_PUT_BYTES));
    expect(server.to("POST", UPLOADS)).toHaveLength(0);
  });

  test("one byte more goes through uploads, end to end", async () => {
    stubUpload();
    const result = await mb.files.write("/big.bin", content, { contentType: "application/zip", createOnly: true });
    expect(result).toEqual(wrote);
    expect(server.to("PUT", FILES)).toHaveLength(0);

    const created = server.to("POST", UPLOADS)[0];
    expect(JSON.parse(String(created?.body))).toEqual({
      path: "/big.bin",
      size,
      media_type: "application/zip",
      checksum_sha256: sha256Base64(content),
    });
    expect(created?.headers["idempotency-key"]).toBeTruthy();

    const stored = Buffer.concat(
      Array.from({ length: parts }, (_, index) => server.to("PUT", `/store/${index + 1}`)[0]?.body ?? Buffer.alloc(0)),
    );
    expect(stored.equals(Buffer.from(content))).toBe(true);

    const part = server.to("PUT", "/store/1")[0];
    expect(part?.headers.authorization).toBeUndefined();
    expect(part?.headers["content-type"]).toBe("application/zip");
    expect(part?.query.get("sig")).toBe("abc");

    const complete = server.to("POST", "/v2/uploads/upl_1/complete")[0];
    expect(complete?.headers["if-none-match"]).toBe("*");
    expect(JSON.parse(String(complete?.body)).parts).toEqual(
      Array.from({ length: parts }, (_, index) => ({ part_number: index + 1, etag: `"etag-${index + 1}"` })),
    );
  });

  test("a Blob is read in slices", async () => {
    stubUpload();
    await mb.files.write("/big.bin", new Blob([content]));
    expect(server.to("POST", "/v2/uploads/upl_1/complete")).toHaveLength(1);
    expect(JSON.parse(String(server.to("POST", UPLOADS)[0]?.body)).checksum_sha256).toBe(sha256Base64(content));
  });

  test("a failing part is retried", async () => {
    server.queue("PUT", "/store/2", { status: 503, text: "slow down" });
    stubUpload();
    await mb.files.write("/big.bin", content);
    expect(server.to("PUT", "/store/2")).toHaveLength(2);
  });

  test("an expired URL is signed again", async () => {
    server.queue("PUT", "/store/1", { status: 403, text: "expired" });
    stubUpload();
    await mb.files.write("/big.bin", content);
    expect(server.to("PUT", "/store/1")).toHaveLength(2);
    expect(server.to("POST", "/v2/uploads/upl_1/parts")).toHaveLength(2);
  });

  test("a failure abandons the session and reports the cause", async () => {
    stubUpload();
    server.queue("POST", "/v2/uploads/upl_1/complete", apiError(413, "too_large"));
    const error = await mb.files.write("/big.bin", content).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(MirabaseError);
    expect((error as MirabaseError).code).toBe("too_large");
    expect(server.to("POST", "/v2/uploads/upl_1/abort")).toHaveLength(1);
  });
});

describe("changes.watch", () => {
  const CHANGES = "/v2/spaces/spc_default/changes";
  const change = (seq: number) => ({ seq, op: "update", entry_id: `ent_${seq}`, created_at: "2026-11-06T00:00:00Z" });
  const page = (cursor: string, ...seqs: number[]) => ({
    json: { data: seqs.map(change), cursor, has_more: false },
  });

  async function take(stream: AsyncIterator<{ seq: number }>, count: number): Promise<number[]> {
    const seqs: number[] = [];
    while (seqs.length < count) {
      const next = await stream.next();
      if (next.done) break;
      seqs.push(next.value.seq);
    }
    return seqs;
  }

  test("flows across long polls, following the cursor", async () => {
    server.queue("GET", CHANGES, page("c1", 1, 2)).queue("GET", CHANGES, page("c2")).queue("GET", CHANGES, page("c3", 3));
    const stream = mb.changes.watch();
    await expect(take(stream, 3)).resolves.toEqual([1, 2, 3]);
    const requests = server.to("GET", CHANGES);
    expect(requests[0]?.query.get("cursor")).toBeNull();
    expect(requests[0]?.query.get("wait")).toBe("30");
    expect(requests[1]?.query.get("cursor")).toBe("c1");
    expect(requests[2]?.query.get("cursor")).toBe("c2");
    await stream.return?.();
  });

  test("resumes from the last cursor after a drop, a 5xx and a 429", async () => {
    server
      .queue("GET", CHANGES, page("c1", 1))
      .queue("GET", CHANGES, { drop: true })
      .queue("GET", CHANGES, apiError(503, "unavailable"))
      .queue("GET", CHANGES, { ...apiError(429, "too_many_waiters"), headers: { "Retry-After": "1" } })
      .queue("GET", CHANGES, page("c2", 2));
    const stream = mb.changes.watch();
    await expect(take(stream, 2)).resolves.toEqual([1, 2]);
    const cursors = server.to("GET", CHANGES).map((request) => request.query.get("cursor"));
    expect(cursors).toEqual([null, "c1", "c1", "c1", "c1"]);
    await stream.return?.();
  });

  test("starts from a saved cursor and reports where it got to", async () => {
    server.queue("GET", CHANGES, page("c8", 7)).route("GET", CHANGES, page("c9", 8));
    const stream = mb.changes.watch({ cursor: "c7" });
    expect(stream.cursor).toBe("c7");
    await take(stream, 2);
    expect(server.to("GET", CHANGES)[0]?.query.get("cursor")).toBe("c7");
    expect(stream.cursor).toBe("c8");
    await stream.return?.();
  });

  test("never yields a sequence number twice", async () => {
    server.queue("GET", CHANGES, page("c1", 1, 2)).queue("GET", CHANGES, page("c2", 2, 3));
    const stream = mb.changes.watch();
    await expect(take(stream, 3)).resolves.toEqual([1, 2, 3]);
    await stream.return?.();
  });

  test("an expired cursor ends the stream with the way forward", async () => {
    server.route("GET", CHANGES, apiError(410, "cursor_expired", { action: "resync_from_tree", retryable: false }));
    const stream = mb.changes.watch({ cursor: "old" });
    const error = await stream.next().catch((caught: unknown) => caught);
    expect(error).toMatchObject({ code: "cursor_expired", action: "resync_from_tree" });
  });

  test("lost access ends the stream instead of retrying forever", async () => {
    server.route("GET", CHANGES, apiError(401, "unauthorized", { action: "check_api_key" }));
    await expect(mb.changes.watch().next()).rejects.toMatchObject({ code: "unauthorized" });
    expect(server.to("GET", CHANGES)).toHaveLength(1);
  });

  test("a quota-style refusal is not retried either", async () => {
    server.route("GET", CHANGES, apiError(429, "quota_exceeded", { retryable: false }));
    await expect(mb.changes.watch().next()).rejects.toMatchObject({ code: "quota_exceeded" });
  });

  test("an abort ends the stream quietly", async () => {
    const controller = new AbortController();
    server.queue("GET", CHANGES, page("c1", 1)).route("GET", CHANGES, () => {
      controller.abort();
      return page("c2");
    });
    const seqs: number[] = [];
    for await (const item of mb.changes.watch({ signal: controller.signal })) seqs.push(item.seq);
    expect(seqs).toEqual([1]);
  });

  test("a loop can break out", async () => {
    server.route("GET", CHANGES, page("c1", 1, 2));
    for await (const item of mb.changes.watch()) {
      expect(item.seq).toBe(1);
      break;
    }
    expect(server.to("GET", CHANGES)).toHaveLength(1);
  });
});

describe("tree, entries, versions", () => {
  const TREE = "/v2/spaces/spc_default/tree";
  const OPERATIONS = `${TREE}/operations`;

  test("lists a directory across pages", async () => {
    server
      .queue("GET", TREE, { json: { data: [{ path: "/a" }], next_cursor: "n2", changes_cursor: "ch1" } })
      .queue("GET", TREE, { json: { data: [{ path: "/b" }], changes_cursor: "ch2" } });
    const paths = (await mb.tree("/", { recursive: true }).toArray()).map((node) => node.path);
    expect(paths).toEqual(["/a", "/b"]);
    expect(server.to("GET", TREE)[0]?.query.get("recursive")).toBe("true");
  });

  test("snapshot keeps the first page's changes cursor", async () => {
    server
      .queue("GET", TREE, { json: { data: [{ path: "/a" }], next_cursor: "n2", changes_cursor: "ch1" } })
      .queue("GET", TREE, { json: { data: [{ path: "/b" }], changes_cursor: "ch2" } });
    const snapshot = await mb.tree.snapshot();
    expect(snapshot.nodes).toHaveLength(2);
    expect(snapshot.changesCursor).toBe("ch1");
  });

  test("the shortcuts send the matching operation", async () => {
    server.route("POST", OPERATIONS, { json: {} });
    await mb.tree.mkdir("/a");
    await mb.tree.move("/a", "/b");
    await mb.tree.delete("/b", { recursive: true });
    await mb.tree.restore({ delete_batch_id: "del_1" });
    const operations = server.to("POST", OPERATIONS).map((request) => JSON.parse(String(request.body)).operations[0]);
    expect(operations).toEqual([
      { op: "mkdir", path: "/a" },
      { op: "move", from: "/a", to: "/b" },
      { op: "delete", path: "/b", recursive: true },
      { op: "restore", delete_batch_id: "del_1" },
    ]);
  });

  test("versions take an id or a path", async () => {
    server
      .route("HEAD", FILES, { headers: fileHeaders })
      .route("GET", "/v2/entries/ent_1/versions", { json: { data: [{ id: "ver_1" }] } });
    await expect(mb.versions.list({ path: "/a.md" }).toArray()).resolves.toEqual([{ id: "ver_1" }]);
    await expect(mb.versions.list("ent_1").toArray()).resolves.toHaveLength(1);
    expect(server.to("HEAD", FILES)).toHaveLength(1);
  });

  test("revert names the version in the body and guards with If-Match", async () => {
    server.route("POST", "/v2/entries/ent_1/revert", { json: { id: "ent_1" } });
    await mb.versions.revert("ent_1", "ver_0", { ifMatch: '"ver_1"' });
    const request = server.to("POST", "/v2/entries/ent_1/revert")[0];
    expect(JSON.parse(String(request?.body))).toEqual({ version_id: "ver_0" });
    expect(request?.headers["if-match"]).toBe('"ver_1"');
  });

  test("ingest goes to the default Space", async () => {
    server.route("POST", "/v2/spaces/spc_default/ingest", {
      status: 202,
      json: { entry_id: "e", version_id: "v", job_id: "j" },
    });
    await expect(mb.entries.ingest({ kind: "url", url: "https://example.com" })).resolves.toMatchObject({
      job_id: "j",
    });
  });

  test("ids are escaped in paths", async () => {
    server.route("GET", "/v2/entries/a%2Fb", { json: { id: "a/b" } });
    await expect(mb.entries.get("a/b")).resolves.toEqual({ id: "a/b" });
  });
});
