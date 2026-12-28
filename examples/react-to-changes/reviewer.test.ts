import assert from "node:assert/strict";
import { test } from "node:test";

import { Mirabase } from "@mirabase/sdk/developer";

import { DRAFT_PATH, REVIEW_PATH, runReviewer, type CursorStore } from "./reviewer.ts";

// The real SDK over an in-memory transport: a tiny Space with a change feed that honours
// exclude_actor the way the service does, so the reviewer's own writes never come back to it.
function fakeSpace() {
  const files = new Map<string, { text: string; version: number }>();
  const feed: { seq: number; path: string; actor: string }[] = [];
  let seq = 0;
  const reviewWrites: string[] = [];

  function write(path: string, text: string, actor: string): number {
    const version = (files.get(path)?.version ?? 0) + 1;
    files.set(path, { text, version });
    feed.push({ seq: ++seq, path, actor });
    return version;
  }

  const transport: typeof fetch = async (url, init) => {
    const req = new Request(url, init);
    const { pathname, searchParams } = new URL(req.url);
    const actor = req.headers.get("authorization") === "Bearer reviewer-key" ? "reviewer" : "writer";

    if (pathname === "/v2/spaces/spc_demo/files") {
      const path = searchParams.get("path") ?? "";
      if (req.method === "GET") {
        const file = files.get(path);
        if (!file) {
          return Response.json({ error: { code: "not_found", message: "no such file" } }, { status: 404 });
        }
        return new Response(file.text, {
          headers: { etag: `"v${file.version}"`, "mirabase-version-id": `ver_${path}_${file.version}` },
        });
      }
      assert.equal(req.method, "PUT");
      const text = await req.text();
      if (path === REVIEW_PATH) reviewWrites.push(text);
      return Response.json({ version_id: `ver_${path}_${write(path, text, actor)}` });
    }

    if (pathname === "/v2/spaces/spc_demo/changes") {
      assert.equal(searchParams.get("exclude_actor"), "me");
      const cursor = searchParams.get("cursor");
      if (cursor === "expired") {
        return Response.json(
          { error: { code: "cursor_expired", message: "too old", action: "resync_from_tree", retryable: false } },
          { status: 410 },
        );
      }
      const after = cursor === null ? seq : Number(cursor.slice(1));
      const data = feed
        .filter((change) => change.seq > after && change.actor !== actor)
        .map((change) => ({
          seq: change.seq,
          op: "update",
          entry_id: `ent_${change.seq}`,
          path: change.path,
          created_at: "2026-12-24T00:00:00Z",
        }));
      if (data.length === 0) await new Promise((resolve) => setTimeout(resolve, 5));
      return Response.json({ data, cursor: `c${seq}`, has_more: false });
    }

    if (pathname === "/v2/spaces/spc_demo/tree") {
      return Response.json({
        data: [...files.keys()].map((path) => ({ path })),
        changes_cursor: `c${seq}`,
      });
    }

    throw new Error(`unexpected request ${req.method} ${pathname}`);
  };

  const client = (apiKey: string) =>
    new Mirabase({ apiKey, baseUrl: "http://127.0.0.1:4010", spaceId: "spc_demo", fetch: transport, maxRetries: 0 });
  return { files, reviewWrites, write, reviewer: client("reviewer-key") };
}

function memoryStore(initial?: string): CursorStore & { cursor: string | undefined } {
  return {
    cursor: initial,
    async load() {
      return this.cursor;
    },
    async save(cursor) {
      this.cursor = cursor;
    },
  };
}

test("answers a draft once, ignores its own write, and a restart handles the missed change once", async () => {
  const space = fakeSpace();
  const store = memoryStore("c0");
  space.write(DRAFT_PATH, "# Launch plan\n\nTODO: pick a date.\n", "writer");

  // First run: reviews the draft. Its own review write is excluded from the feed, so the run
  // stops at maxReviews instead of answering itself forever.
  assert.equal(await runReviewer(space.reviewer, { store, maxReviews: 1, log: () => {} }), 1);
  assert.equal(space.reviewWrites.length, 1);
  assert.match(space.reviewWrites[0] ?? "", /still has a TODO/);

  // The reviewer is down while the writer publishes again.
  space.write(DRAFT_PATH, "# Launch plan\n\nLaunch on Friday.\n", "writer");

  // Restart from the saved cursor: the missed version is reviewed, the old one is not replayed.
  assert.equal(await runReviewer(space.reviewer, { store, maxReviews: 1, log: () => {} }), 1);
  assert.equal(space.reviewWrites.length, 2);
  assert.match(space.reviewWrites[1] ?? "", /ready to share/);
});

test("an expired cursor resyncs from the current files instead of stopping", async () => {
  const space = fakeSpace();
  const store = memoryStore("expired");
  space.write(DRAFT_PATH, "# Launch plan\n\nLaunch on Friday.\n", "writer");

  assert.equal(await runReviewer(space.reviewer, { store, maxReviews: 1, log: () => {} }), 1);
  assert.equal(space.reviewWrites.length, 1);
  assert.notEqual(store.cursor, "expired");
});

test("stopping before the first change still handles a change made while down, once", async () => {
  const space = fakeSpace();
  const store = memoryStore();
  const first = new AbortController();
  const seeding = runReviewer(space.reviewer, { store, signal: first.signal, log: () => {} });
  await new Promise((resolve) => setTimeout(resolve, 20));
  first.abort();
  assert.equal(await seeding, 0);
  assert.notEqual(store.cursor, undefined);
  space.write(DRAFT_PATH, "# Launch plan\n\nLaunch on Friday.\n", "writer");
  assert.equal(await runReviewer(space.reviewer, { store, maxReviews: 1, log: () => {} }), 1);
  assert.equal(space.reviewWrites.length, 1);
  const again = new AbortController();
  const rerun = runReviewer(space.reviewer, { store, signal: again.signal, log: () => {} });
  await new Promise((resolve) => setTimeout(resolve, 20));
  again.abort();
  assert.equal(await rerun, 0);
  assert.equal(space.reviewWrites.length, 1);
});
