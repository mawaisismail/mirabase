import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, test } from "vitest";

import { applyPlan, detectAll, detectSource, expandInputs, placementProblem, type Plan, planInputs, provenance, pullOpenwebui, type Target } from "../src/index.js";
import { folderZip } from "./zip-fixture.js";

const KEY = "sk-test-00000000000000000000000000000000";
const URL_ = "http://localhost:3000";
const ME = "03bf7448-abf9-411e-bbe4-e7d055d1383b";
const user = { id: ME, name: "Nora", role: "admin", email: "nora@example.com" };
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x00, 0xff, 0xfe, 0x0a]);

const memory = (id: string, content: string) => ({ id, user_id: ME, type: "context", path: null, folder_id: null, content, meta: { created_by: "manual" }, updated_at: 1798380638, created_at: 1798380600, user: { id: ME, name: "Nora" } });
const knowledge = (id: string, name: string, file_count: number, meta: unknown = null) => ({ id, user_id: ME, name, description: "Rooms", meta, access_grants: [], created_at: 1798380600, updated_at: 1798380638, user, file_count, write_access: true });
const file = (id: string, name: string, directory_path = "") => ({ id, user_id: ME, hash: "f6", filename: name, data: null, meta: { name, content_type: "application/octet-stream", size: 20 }, created_at: 1798380600, updated_at: 1798380638, directory_id: null, directory_path, has_original: true, user });
const page = (items: unknown[], total: number) => ({ items, total });

/** What Open WebUI 0.14.3 answers, with a page of knowledge bases and one of files split in two. */
const current = (): Record<string, unknown> => ({
  "/api/version": { version: "0.14.3", deployment_id: "" },
  "/api/v1/memories/": [memory("m1", "Nora prefers matt tiles."), memory("m2", "Second memory.")],
  "/api/v1/knowledge/?page=1": page([knowledge("k1", "House / notes", 3)], 4),
  "/api/v1/knowledge/search?view_option=created&page=1": page([knowledge("k1", "House / notes", 3)], 3),
  "/api/v1/knowledge/search?view_option=created&page=2": page([knowledge("k2", "House notes", 1), knowledge("k3", "Wiki", 0, { source: "external" })], 3),
  "/api/v1/knowledge/k1/files?page=1": page([file("f1", "tiles.md"), file("f2", "Tiles.md", "old/2025")], 3),
  "/api/v1/knowledge/k1/files?page=2": page([file("f3", "floor plan.pdf")], 3),
  "/api/v1/knowledge/k2/files?page=1": page([file("f4", "../../gone.md")], 1),
  "/api/v1/files/f1/content": "# Tiles\n\nMatt porcelain.\n",
  "/api/v1/files/f1/data/content": { content: "# Tiles\n\nMatt porcelain." },
  "/api/v1/files/f2/content": "Glossy.\n",
  "/api/v1/files/f2/data/content": { content: "Glossy, not matt." },
  "/api/v1/files/f3/content": PDF,
  "/api/v1/files/f3/data/content": { content: "Floor plan in words" },
  "/api/v1/files/f4/data/content": { content: "" },
});

/** What Open WebUI 0.6.15 answers: one array, each knowledge base with its files. */
const older = (): Record<string, unknown> => {
  const { user: _user, ...f1 } = file("f1", "rooms.csv");
  const base = (id: string, user_id: string, files: unknown[]) => ({ id, user_id, name: "Plans", description: "x", data: { file_ids: ["f1"] }, meta: null, access_control: null, created_at: 1798380637, updated_at: 1798380637, user, files });
  return {
    "/api/version": { version: "0.6.15" },
    "/api/v1/memories/": [{ id: "m1", user_id: ME, content: "Second memory.", updated_at: 1798380637, created_at: 1798380637 }],
    "/api/v1/auths/": user,
    "/api/v1/knowledge/?page=1": [base("k1", ME, [f1]), base("k9", "someone-else", [f1])],
    "/api/v1/files/f1/content": "room,size\nkitchen,8\n",
    "/api/v1/files/f1/data/content": { content: "room: kitchen\nsize: 8" },
  };
};

function fake(answers: Record<string, unknown>, override: (path: string, attempt: number) => Response | undefined = () => undefined) {
  const seen: string[] = [];
  const fetch = (async (url: string, init: RequestInit) => {
    const parsed = new URL(url);
    expect(parsed.origin).toBe(URL_);
    expect(init.method).toBe("GET");
    const path = `${parsed.pathname}${parsed.search}`;
    seen.push(path);
    // The key goes nowhere until the address has answered as an Open WebUI.
    expect((init.headers as Record<string, string>).Authorization).toBe(path === "/api/version" ? undefined : `Bearer ${KEY}`);
    const special = override(path, seen.filter((other) => other === path).length);
    if (special !== undefined) return special;
    const body = answers[path];
    if (body === undefined) return new Response('{"detail":"not found"}', { status: 404 });
    return new Response(typeof body === "string" || body instanceof Uint8Array ? (body as BodyInit) : JSON.stringify(body), { status: 200 });
  }) as typeof globalThis.fetch;
  return { fetch, seen };
}

const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const sleep = async () => undefined;

describe("pull openwebui", () => {
  let dir: string;
  let out: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "mirabase-pull-openwebui-"));
    out = join(dir, "pulled");
  });

  test("saves memories and every file of the account's own knowledge bases, with ids and dates, and never the key", async () => {
    const lines: string[] = [];
    const { fetch } = fake(current());
    const result = await pullOpenwebui({ key: KEY, out, sourceUrl: `${URL_}/`, fetch, sleep, log: (line) => lines.push(line) });
    expect(result).toEqual({ memories: 2, knowledgeBases: 2, files: 3, unavailable: 1, folder: out });

    expect(json(join(out, "memories.json"))[0]).toEqual({ id: "m1", user_id: ME, type: "context", path: null, folder_id: null, content: "Nora prefers matt tiles.", meta: { created_by: "manual" }, updated_at: 1798380638, created_at: 1798380600 });
    const manifest = json(join(out, "openwebui.json"));
    expect(manifest).toMatchObject({ format: "mirabase-pull-openwebui", format_version: 1, openwebui_version: "0.14.3" });
    expect(manifest.knowledge.map((base: { id: string; name: string }) => [base.id, base.name])).toEqual([["k1", "House / notes"], ["k2", "House notes"]]);
    const [tiles, old, plan] = manifest.knowledge[0].files;
    // A text file whose text Open WebUI did not change is saved once.
    expect(tiles).toEqual({ id: "f1", user_id: ME, name: "tiles.md", content_type: "application/octet-stream", created_at: 1798380600, updated_at: 1798380638, path: "files/House-notes/tiles.md" });
    expect(readFileSync(join(out, tiles.path), "utf8")).toBe("# Tiles\n\nMatt porcelain.\n");
    // The same name in another case gets a name of its own, and an edited text is saved beside the upload.
    expect(old).toMatchObject({ directory: "old/2025", path: "files/House-notes/Tiles-2.md", text_path: "text/House-notes/Tiles.md.txt" });
    expect(readFileSync(join(out, old.path), "utf8")).toBe("Glossy.\n");
    expect(readFileSync(join(out, old.text_path), "utf8")).toBe("Glossy, not matt.");
    expect(new Uint8Array(readFileSync(join(out, plan.path)))).toEqual(PDF);
    expect(plan).toMatchObject({ path: "files/House-notes/floor-plan.pdf", text_path: "text/House-notes/floor-plan.pdf.txt" });
    expect(readFileSync(join(out, plan.text_path), "utf8")).toBe("Floor plan in words");
    // Listed, but gone: still named, without a path.
    expect(manifest.knowledge[1].files).toEqual([{ id: "f4", user_id: ME, name: "../../gone.md", content_type: "application/octet-stream", created_at: 1798380600, updated_at: 1798380638 }]);

    expect(lines).toContain("  Left out: 1 knowledge base of other people that your account can open.");
    expect(lines).toContain("  Left out: 1 knowledge base kept in another system.");
    expect(lines).toContain("  1 file is listed, but Open WebUI holds no content for it.");
    expect(lines.at(-1)).toBe(`Saved 2 memories and 3 files of 2 knowledge bases to ${out}.`);
    const everything = `${readFileSync(join(out, "openwebui.json"), "utf8")}${readFileSync(join(out, "memories.json"), "utf8")}${lines.join("\n")}`;
    expect(everything).not.toContain(KEY);
    expect(everything).not.toContain("nora@example.com");
    if (process.platform !== "win32") {
      expect(statSync(out).mode & 0o777).toBe(0o700);
      expect(statSync(join(out, tiles.path)).mode & 0o777).toBe(0o600);
    }
    expect(readdirSync(dir)).toEqual(["pulled"]);
  });

  test("reads the single list of Open WebUI 0.6.15 and keeps to the account's own knowledge bases", async () => {
    const lines: string[] = [];
    const result = await pullOpenwebui({ key: KEY, out, sourceUrl: URL_, fetch: fake(older()).fetch, sleep, log: (line) => lines.push(line) });
    expect(result).toMatchObject({ memories: 1, knowledgeBases: 1, files: 1 });
    expect(readFileSync(join(out, "files/Plans/rooms.csv"), "utf8")).toBe("room,size\nkitchen,8\n");
    expect(readFileSync(join(out, "text/Plans/rooms.csv.txt"), "utf8")).toBe("room: kitchen\nsize: 8");
    expect(lines).toContain("  Left out: 1 knowledge base of other people that your account can open.");
  });

  test.each([404, 403])("memories that Open WebUI does not give (%i) are reported, and the files are still saved", async (status) => {
    const lines: string[] = [];
    const { fetch } = fake(current(), (path) => (path === "/api/v1/memories/" ? new Response("{}", { status }) : undefined));
    const result = await pullOpenwebui({ key: KEY, out, sourceUrl: URL_, fetch, sleep, log: (line) => lines.push(line) });
    expect(result).toMatchObject({ memories: undefined, files: 3 });
    expect(existsSync(join(out, "memories.json"))).toBe(false);
    expect(lines.join("\n")).toContain(`Memories left out: they are turned off in this Open WebUI, or your account may not use them (${String(status)}).`);
  });

  test.each([
    ["a file that fails", "/api/v1/files/f3/content", new Response("{}", { status: 500 }), /files\/f3\/content: 500/u],
    ["a list of knowledge bases that stays short", "/api/v1/knowledge/search?view_option=created&page=2", new Response('{"items":[],"total":3}'), /Knowledge bases: read 1 of 3/u],
    ["a page that stays short", "/api/v1/knowledge/k1/files?page=2", new Response('{"items":[],"total":3}'), /House \/ notes: read 2 of 3/u],
    ["a list that is suddenly empty", "/api/v1/knowledge/k1/files?page=1", new Response('{"items":[],"total":0}'), /House \/ notes: read 0 of 3/u],
    ["a list of another shape", "/api/v1/knowledge/k1/files?page=1", new Response('{"rows":[]}'), /shape this command does not know/u],
  ])("%s leaves nothing behind that could be taken for the whole", async (_name, at, answer, message) => {
    const { fetch } = fake(current(), (path) => (path === at ? answer.clone() : undefined));
    await expect(pullOpenwebui({ key: KEY, out, sourceUrl: URL_, fetch, sleep })).rejects.toThrow(message);
    expect(readdirSync(dir)).toEqual([]);
  });

  test("a list that repeats the same page for ever ends, and is reported as short", async () => {
    // Only pages 1 to 9 are answered, so that without the end this test fails instead of hanging.
    const repeated = page([file("f1", "tiles.md"), file("f2", "Tiles.md", "old/2025")], 3);
    const { fetch, seen } = fake(current(), (path) => (/^\/api\/v1\/knowledge\/k1\/files\?page=\d$/u.test(path) ? new Response(JSON.stringify(repeated)) : undefined));
    await expect(pullOpenwebui({ key: KEY, out, sourceUrl: URL_, fetch, sleep })).rejects.toThrow(/House \/ notes: read 2 of 3/u);
    expect(seen.filter((path) => path.startsWith("/api/v1/knowledge/k1/files"))).toHaveLength(2);
    expect(readdirSync(dir)).toEqual([]);
  });

  test("a download that is cut off is tried again", async () => {
    const cut = () => new Response(new ReadableStream({ start: (controller) => controller.error(new Error("terminated")) }));
    const { fetch, seen } = fake(current(), (path, attempt) => (path === "/api/v1/files/f3/content" && attempt === 1 ? cut() : undefined));
    await pullOpenwebui({ key: KEY, out, sourceUrl: URL_, fetch, sleep });
    expect(seen.filter((path) => path === "/api/v1/files/f3/content")).toHaveLength(2);
    expect(new Uint8Array(readFileSync(join(out, "files/House-notes/floor-plan.pdf")))).toEqual(PDF);
  });

  test("refuses a folder that exists, an address that is not an Open WebUI and a shortened or wrong key", async () => {
    const { fetch, seen } = fake(current());
    mkdirSync(out);
    await expect(pullOpenwebui({ key: KEY, out, sourceUrl: URL_, fetch, sleep })).rejects.toThrow(/exists already/u);
    expect(seen).toEqual([]);

    const other = join(dir, "other");
    const website = fake(current(), () => new Response("<!doctype html>"));
    await expect(pullOpenwebui({ key: KEY, out: other, sourceUrl: URL_, fetch: website.fetch, sleep })).rejects.toThrow("GET /api/version: the response is not JSON. Check --source-url.");
    expect(website.seen).toEqual(["/api/version"]);
    for (const sourceUrl of ["localhost:3000", "file:///etc", "http://nora:secret@localhost:3000", "nothing"]) {
      await expect(pullOpenwebui({ key: KEY, out: other, sourceUrl, fetch, sleep })).rejects.toThrow(/--source-url must be/u);
    }

    const shortened = pullOpenwebui({ key: "sk-…3cb", out: other, sourceUrl: URL_, fetch, sleep });
    await expect(shortened).rejects.toThrow("The API key is not complete.");
    expect(seen).toEqual([]);

    const refused = fake(current(), (path) => (path === "/api/version" ? undefined : new Response('{"detail":"401 Unauthorized"}', { status: 401 })));
    const error = await pullOpenwebui({ key: KEY, out: other, sourceUrl: URL_, fetch: refused.fetch, sleep }).catch((caught: Error) => caught);
    expect(String(error)).toContain("GET /api/v1/memories/: 401. Check the key.");
    expect(String(error)).not.toContain(KEY);
    expect(readdirSync(dir)).toEqual(["pulled"]);
  });
});

describe("import of a pulled folder", () => {
  const NORA = "2026-12-27T14:10:00.000Z";
  let dir: string;
  let out: string;
  const pull = async (answers: Record<string, unknown>, to = out) => {
    await pullOpenwebui({ key: KEY, out: to, sourceUrl: URL_, fetch: fake(answers).fetch, sleep });
    return planInputs("openwebui", expandInputs([to]));
  };
  const skippedOf = (plan: Plan) => Object.fromEntries(plan.skipped.map(({ reason, count }) => [reason, count]));
  const filesOf = (plan: Plan) => Object.fromEntries(plan.items.flatMap((item) => (item.type === "file" ? [[item.path, item.text]] : [])));
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "mirabase-import-openwebui-"));
    out = join(dir, "pulled");
  });

  test("memories become memories and knowledge files become files, with their owner, ids and dates", async () => {
    const plan = await pull(current());
    expect(plan.read).toBe(plan.items.length + plan.skipped.reduce((sum, entry) => sum + entry.count, 0));
    expect(plan.items.flatMap((item) => (item.type === "memory" ? [[item.sourceId, item.text, item.owner, item.occurredAt]] : []))).toEqual([
      ["m1", "Nora prefers matt tiles.", ME, NORA],
      ["m2", "Second memory.", ME, NORA],
    ]);
    // As uploaded; as edited in Open WebUI, in its directory; and the text of a PDF.
    expect(filesOf(plan)).toEqual({
      "/imports/openwebui/House-notes/tiles.md": "# Tiles\n\nMatt porcelain.\n",
      "/imports/openwebui/House-notes/old/2025/Tiles.md": "Glossy, not matt.",
      "/imports/openwebui/House-notes/floor-plan.pdf.txt": "Floor plan in words",
    });
    expect(skippedOf(plan)).toEqual({ document_without_text: 1 });
    const pdf = plan.items.find((item) => item.sourceId === "f3");
    expect(provenance(pdf as never, plan.source)).toEqual({
      imported_from: "openwebui",
      source_id: "f3",
      source_owner: ME,
      source_kind: "knowledge_file",
      source_knowledge_base: "House / notes",
      source_created_at: NORA,
      source_updated_at: "2026-12-27T14:10:38.000Z",
    });
  });

  test("a table keeps the shape it was uploaded in, and a file belongs to the account that made the knowledge base", async () => {
    const answers = older() as any;
    answers["/api/v1/knowledge/?page=1"][0].files[0].user_id = "someone-else";
    const plan = await pull(answers);
    expect(filesOf(plan)).toEqual({ "/imports/openwebui/Plans/rooms.csv": "room,size\nkitchen,8\n" });
    expect(new Set(plan.items.map((item) => item.owner))).toEqual(new Set([ME]));
  });

  test.each([["PDF", "%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n"], ["RTF", "{\\rtf1\\ansi Floor plan}"]])("a %s of plain characters only is not taken for text", async (_kind, uploaded) => {
    const files = filesOf(await pull({ ...current(), "/api/v1/files/f3/content": uploaded }));
    expect(files["/imports/openwebui/House-notes/floor-plan.pdf.txt"]).toBe("Floor plan in words");
    expect(Object.keys(files)).toHaveLength(3);
  });

  test("what Open WebUI changes in every text it stores is not taken for an edit", async () => {
    const uploaded = "“Matt”，不要亮面。\n";
    const plan = await pull({ ...current(), "/api/v1/files/f2/content": uploaded, "/api/v1/files/f2/data/content": { content: '"Matt",不要亮面。' } });
    expect(filesOf(plan)["/imports/openwebui/House-notes/old/2025/Tiles.md"]).toBe(uploaded);
  });

  test("knowledge bases and files that share a name stay apart, in whatever order they are listed", async () => {
    const answers = (reversed: boolean) => {
      const files = [file("f1", "tiles.md"), { ...file("f2", "Tiles.md"), created_at: 1798380601 }];
      return {
        ...current(),
        "/api/v1/knowledge/k1/files?page=1": page(reversed ? files.reverse() : files, 2),
        "/api/v1/knowledge/search?view_option=created&page=1": page(["k1", "k2"].map((id) => knowledge(id, "House notes", id === "k1" ? 2 : 1)).sort(() => (reversed ? -1 : 1)), 2),
        "/api/v1/knowledge/?page=1": page([], 2),
        "/api/v1/knowledge/k2/files?page=1": page([file("f3", "tiles.md")], 1),
      };
    };
    const first = await pull(answers(false));
    const paths = Object.keys(filesOf(first));
    expect(paths).toEqual(["/imports/openwebui/House-notes/tiles.md", expect.stringMatching(/^\/imports\/openwebui\/House-notes\/Tiles-[0-9a-f]{8}\.md$/u), expect.stringMatching(/^\/imports\/openwebui\/House-notes-[0-9a-f]{8}\/tiles\.md\.txt$/u)]);
    expect(filesOf(await pull(answers(true), join(dir, "again")))).toEqual(filesOf(first));
  });

  test("the folders of two accounts stay two users, also beside a chat export", async () => {
    const other = JSON.parse(JSON.stringify(older()).replaceAll(ME, "omar").replaceAll("m1", "m9")) as Record<string, unknown>;
    await pull(current());
    await pull(other, join(dir, "omar"));
    const plan = planInputs("openwebui", expandInputs([out, join(dir, "omar")]));
    expect(new Set(plan.items.map((item) => item.owner))).toEqual(new Set([ME, "omar"]));
    expect(placementProblem(plan, {})).toMatch(/2 different users/u);
    expect(placementProblem(plan, { spacePerOwner: true })).toBeUndefined();

    const chats = fileURLToPath(new URL("./fixtures/openwebui-0.14.3.json", import.meta.url));
    expect(detectAll(expandInputs([out, chats]))).toMatchObject({ detection: { source: "openwebui" } });
    const together = planInputs("openwebui", expandInputs([out, chats]));
    expect(new Set(together.items.map((item) => item.type))).toEqual(new Set(["memory", "file", "conversation"]));
    expect(placementProblem(together, {})).toBeUndefined();
  });

  test("two accounts with files of one name get the same names and write keys in one run as in separate runs", async () => {
    // As with two real accounts: the same knowledge base and file names, other ids, and one text that differs.
    const other = JSON.parse(JSON.stringify({ ...current(), "/api/v1/files/f3/content": "Floor plan in words", "/api/v1/files/f1/content": "# Tiles\n\nOmar's own.\n", "/api/v1/files/f1/data/content": { content: "# Tiles\n\nOmar's own." } }).replaceAll(ME, "omar").replace(/\b([fkm])([1-4])\b/gu, "$1$2-omar")) as Record<string, unknown>;
    await pull(current());
    await pull(other, join(dir, "omar"));
    /** Every file write of the runs, each a list of folders: the Space, the path, the text and the options with the key. */
    const writes = async (runs: readonly string[][]) => {
      const written: unknown[][] = [];
      const at = (space: string): Target => ({
        memories: { create: async () => ({}) },
        entries: { ingest: async () => ({}) },
        conversations: { add: async () => ({}) },
        files: { write: async (...args) => written.push([space, ...args]) },
        space: at,
        spaceFor: async (id) => at(id),
      });
      for (const run of runs) await applyPlan(at("default"), planInputs("openwebui", expandInputs(run), { spacePerOwner: true }), { spacePerOwner: true });
      return written.sort((left, right) => (JSON.stringify(left) < JSON.stringify(right) ? -1 : 1));
    };
    const together = await writes([[out, join(dir, "omar")]]);
    expect(together).toEqual(await writes([[out], [join(dir, "omar")]]));
    const tiles = together.filter(([, path]) => path === "/imports/openwebui/House-notes/tiles.md");
    expect(tiles.map(([space, , body]) => [space, body])).toEqual([[ME, "# Tiles\n\nMatt porcelain.\n"], ["omar", "# Tiles\n\nOmar's own.\n"]]);
    expect(new Set(together.map(([, , , options]) => (options as { idempotencyKey: string }).idempotencyKey)).size).toBe(together.length);

    // In one Space the second file would replace the first, so there it gets a name of its own.
    const paths = Object.keys(filesOf(planInputs("openwebui", expandInputs([out, join(dir, "omar")]))));
    expect(new Set(paths).size).toBe(together.length);
    expect(paths).toContainEqual(expect.stringMatching(/\/House-notes\/tiles-[0-9a-f]{8}\.md$/u));
  });

  test("is recognised as a folder and as a ZIP archive of it, whatever the user's files are called", async () => {
    const answers = { ...current(), "/api/v1/knowledge/k1/files?page=1": page([file("f1", "MEMORY.md"), file("f2", "openwebui.json")], 3) };
    const plan = await pull(answers);
    const zip = join(dir, "pulled.zip");
    writeFileSync(zip, folderZip(out));
    const wrapped = join(dir, "wrapped");
    mkdirSync(wrapped);
    for (const input of expandInputs([out, zip])) {
      expect(detectSource(input)).toEqual({ source: "openwebui", confidence: "sure", what: "Open WebUI memories and knowledge folder" });
      expect(planInputs("openwebui", [input])).toEqual(plan);
    }
    renameSync(out, join(wrapped, "pulled"));
    const nested = join(dir, "nested.zip");
    writeFileSync(nested, folderZip(wrapped));
    expect(detectSource({ path: nested, kind: "zip" })?.source).toBe("openwebui");
    expect(planInputs("openwebui", [{ path: nested, kind: "zip" }])).toEqual(plan);
  });

  test("says what the folder no longer holds, and what it holds that Open WebUI did not", async () => {
    await pull(current());
    rmSync(join(out, "files/House-notes/tiles.md"));
    rmSync(join(out, "memories.json"));
    writeFileSync(join(out, "files/mine.md"), "Mine.");
    writeFileSync(join(out, ".DS_Store"), "");
    const plan = planInputs("openwebui", expandInputs([out]));
    expect(skippedOf(plan)).toEqual({ document_without_text: 1, file_not_in_folder: 1, file_not_listed: 1 });
    expect(plan.items.map((item) => item.type)).toEqual(["file", "file"]);
  });

  test("refuses another folder, the list on its own and a format it does not know", async () => {
    mkdirSync(join(dir, "notes"));
    writeFileSync(join(dir, "notes/a.md"), "A");
    const load = (path: string) => () => planInputs("openwebui", expandInputs([path]));
    expect(load(join(dir, "notes"))).toThrow(/is not a folder that `pull openwebui` saved/u);
    await pull(current());
    const list = join(out, "openwebui.json");
    expect(detectSource({ path: list, kind: "file" })?.source).toBe("openwebui");
    expect(load(list)).toThrow(/pass the folder it is in/u);
    writeFileSync(list, JSON.stringify({ ...json(list), format_version: 2 }));
    expect(load(out)).toThrow(/newer version/u);
  });
});
