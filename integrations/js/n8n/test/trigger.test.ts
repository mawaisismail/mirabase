import type { IDataObject } from "n8n-workflow";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { MirabaseTrigger } from "../nodes/MirabaseTrigger/MirabaseTrigger.node";
import { API_KEY, FakeDeveloperServer, pickedSpace, poll } from "./harness";

let server: FakeDeveloperServer;

beforeEach(async () => {
  server = await new FakeDeveloperServer().start();
});

afterEach(async () => {
  await server.stop();
});

const CHANGES = "/v2/spaces/default/changes";
const change = (seq: number, op: string, path = `/notes/${seq}.md`) => ({
  seq,
  op,
  entry_id: `ent_${seq}`,
  path,
  version_id: `ver_${seq}`,
  actor_principal_id: "pri_tina",
  actor_display_name: "Tina",
  written_by: { writer_name: "Drive sync" },
  created_at: "2027-01-01T10:00:00Z",
});
const page = (cursor: string, data: unknown[] = [], has_more = false) => ({ json: { data, cursor, has_more } });
const all = { events: ["create", "update", "move", "delete", "restore"] };

describe("description", () => {
  const { description } = new MirabaseTrigger();

  test("a polling trigger with the Mirabase credential, not offered as a tool", () => {
    expect(description).toMatchObject({ name: "mirabaseTrigger", group: ["trigger"], polling: true, inputs: [] });
    expect(description.credentials).toEqual([{ name: "mirabaseApi", required: true }]);
    expect(description.usableAsTool).toBeUndefined();
  });

  test("every content event is on by default, and the workflow's own changes are left out by default", () => {
    expect(description.properties.find((p) => p.name === "events")?.default).toEqual(["create", "update", "move", "delete", "restore"]);
    const options = description.properties.find((p) => p.name === "options")?.options as { name: string; default: unknown }[];
    expect(options.find((o) => o.name === "excludeOwn")?.default).toBe(true);
  });
});

describe("poll", () => {
  test("the first poll after activation only notes where the feed stands", async () => {
    server.queue("GET", CHANGES, page("cur_1", [change(7, "create")]));
    const saved: IDataObject = {};
    const { emitted } = await poll(server.url, all, saved);

    expect(emitted).toBeNull();
    expect(saved).toMatchObject({ cursor: "cur_1", space: "default" });
    const [request] = server.to("GET", CHANGES);
    expect(request?.headers.authorization).toBe(`Bearer ${API_KEY}`);
    expect(Object.fromEntries(request?.query ?? [])).toEqual({ limit: "100", wait: "0", exclude_actor: "me" });
  });

  test("later polls read on from the saved cursor and emit one item per change, with who made it", async () => {
    server.queue("GET", CHANGES, page("cur_2", [change(8, "create"), change(9, "update")]));
    const saved: IDataObject = { cursor: "cur_1", space: "default" };
    const { emitted } = await poll(server.url, all, saved);

    expect(server.to("GET", CHANGES)[0]?.query.get("cursor")).toBe("cur_1");
    expect(emitted?.[0]?.map((item) => item.json)).toEqual([
      { ...change(8, "create"), space_id: "default" },
      { ...change(9, "update"), space_id: "default" },
    ]);
    expect(emitted?.[0]?.[0]?.json).toMatchObject({ actor_display_name: "Tina", written_by: { writer_name: "Drive sync" } });
    expect(saved).toMatchObject({ cursor: "cur_2", lastSeq: 9 });
  });

  test("an empty page starts nothing, and the cursor still moves", async () => {
    server.queue("GET", CHANGES, page("cur_2"));
    const saved: IDataObject = { cursor: "cur_1", space: "default" };
    expect((await poll(server.url, all, saved)).emitted).toBeNull();
    expect(saved.cursor).toBe("cur_2");
  });

  test("reads the pages that are ready, following has_more", async () => {
    server
      .queue("GET", CHANGES, page("cur_2", [change(8, "create")], true))
      .queue("GET", CHANGES, page("cur_3", [change(9, "delete")], false));
    const saved: IDataObject = { cursor: "cur_1", space: "default" };
    const { emitted } = await poll(server.url, all, saved);

    expect(server.to("GET", CHANGES).map((r) => r.query.get("cursor"))).toEqual(["cur_1", "cur_2"]);
    expect(emitted?.[0]?.map((item) => item.json.seq)).toEqual([8, 9]);
    expect(saved.cursor).toBe("cur_3");
  });

  test("reads at most 10 pages in one poll and leaves the rest for the next", async () => {
    for (let n = 1; n <= 11; n++) server.queue("GET", CHANGES, page(`cur_${n + 1}`, [change(n, "update")], true));
    const saved: IDataObject = { cursor: "cur_1", space: "default" };
    const { emitted } = await poll(server.url, all, saved);
    expect(emitted?.[0]).toHaveLength(10);
    expect(saved.cursor).toBe("cur_11");
  });

  test("stops early when n8n's poll budget runs low", async () => {
    server.queue("GET", CHANGES, page("cur_2", [change(8, "create")], true)).queue("GET", CHANGES, page("cur_3", [change(9, "create")]));
    const saved: IDataObject = { cursor: "cur_1", space: "default" };
    const { emitted } = await poll(server.url, all, saved, { budgetMs: 5_000 });
    expect(server.to("GET", CHANGES)).toHaveLength(1);
    expect(emitted?.[0]?.map((item) => item.json.seq)).toEqual([8]);
    expect(saved.cursor).toBe("cur_2");
  });

  test("a change already emitted is not emitted again when a page is read twice", async () => {
    server.queue("GET", CHANGES, page("cur_3", [change(8, "create"), change(9, "update")]));
    const saved: IDataObject = { cursor: "cur_1", space: "default", lastSeq: 8 };
    const { emitted } = await poll(server.url, all, saved);
    expect(emitted?.[0]?.map((item) => item.json.seq)).toEqual([9]);
  });

  test("only the chosen events start the workflow", async () => {
    server.queue("GET", CHANGES, page("cur_2", [change(8, "create"), change(9, "update"), change(10, "delete")]));
    const saved: IDataObject = { cursor: "cur_1", space: "default" };
    const { emitted } = await poll(server.url, { events: ["delete"] }, saved);
    expect(emitted?.[0]?.map((item) => item.json.op)).toEqual(["delete"]);
    expect(saved.lastSeq).toBe(10);
  });

  test("a path keeps only changes to that file or under that folder", async () => {
    server.queue("GET", CHANGES, {
      json: {
        data: [change(1, "create", "/decisions"), change(2, "update", "/decisions/release.md"), change(3, "update", "/decisions-old/a.md"), { seq: 4, op: "delete", entry_id: "ent_4", created_at: "x" }],
        cursor: "cur_2",
        has_more: false,
      },
    });
    const saved: IDataObject = { cursor: "cur_1", space: "default" };
    const { emitted } = await poll(server.url, { ...all, options: { path: "decisions/" } }, saved);
    expect(emitted?.[0]?.map((item) => item.json.seq)).toEqual([1, 2]);
  });

  test("with Ignore This Key's Own Changes off, no exclude_actor is sent", async () => {
    server.queue("GET", CHANGES, page("cur_2"));
    await poll(server.url, { ...all, options: { excludeOwn: false } }, { cursor: "cur_1", space: "default" });
    expect(server.to("GET", CHANGES)[0]?.query.has("exclude_actor")).toBe(false);
  });

  test("the picked Space is read, and a cursor saved for another Space is not reused", async () => {
    server.queue("GET", "/v2/spaces/spc_2/changes", page("cur_x"));
    const saved: IDataObject = { cursor: "cur_1", space: "default", lastSeq: 40 };
    expect((await poll(server.url, { ...all, space: pickedSpace("spc_2") }, saved)).emitted).toBeNull();
    expect(server.to("GET", "/v2/spaces/spc_2/changes")[0]?.query.has("cursor")).toBe(false);
    expect(saved).toEqual({ cursor: "cur_x", space: "spc_2" });
  });

  test("an expired cursor (410 cursor_expired) starts again from now and says so in one item", async () => {
    server
      .queue("GET", CHANGES, { status: 410, json: { error: { code: "cursor_expired", message: "The cursor has expired." } } })
      .queue("GET", CHANGES, page("cur_now"));
    const saved: IDataObject = { cursor: "cur_old", space: "default", lastSeq: 12 };
    const { emitted } = await poll(server.url, all, saved);

    expect(server.to("GET", CHANGES).map((r) => r.query.get("cursor"))).toEqual(["cur_old", null]);
    expect(emitted).toEqual([[{ json: { op: "cursor_expired", space_id: "default", message: expect.stringContaining("read the Space's file list") } }]]);
    expect(saved).toEqual({ cursor: "cur_now", space: "default" });
  });

  test("any other error fails the poll and keeps the cursor", async () => {
    server.queue("GET", CHANGES, { status: 403, json: { error: { code: "forbidden", message: "The key cannot read this Space." } } });
    const saved: IDataObject = { cursor: "cur_1", space: "default" };
    await expect(poll(server.url, all, saved)).rejects.toThrow("The key cannot read this Space.");
    expect(saved.cursor).toBe("cur_1");
  });

  test("Fetch Test Event with nothing new says how to get an event", async () => {
    server.queue("GET", CHANGES, page("cur_1"));
    await expect(poll(server.url, all, {}, { mode: "manual" })).rejects.toThrow("No change in the Space since the last check");
    server.queue("GET", CHANGES, page("cur_2", [change(8, "create")]));
    const { emitted } = await poll(server.url, all, { cursor: "cur_1", space: "default" }, { mode: "manual" });
    expect(emitted?.[0]?.[0]?.json.seq).toBe(8);
  });

  test("no event chosen is refused", async () => {
    await expect(poll(server.url, { events: [] }, {})).rejects.toThrow("Choose at least one event.");
  });
});
