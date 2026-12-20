import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { FakeDeveloperServer } from "../../test-support/fake-developer-server.js";
import { operationMeta } from "./generated/operations.js";
import { DEFAULT_BASE_URL, Mirabase, MirabaseConfigError } from "./index.js";

/*
 * A client pinned to a Space reads that Space only, in every call that takes a Space filter.
 *
 * `memories.list` on a pinned client still listed every Space the key can read, so per-user code leaked across users.
 * The calls with a Space filter are read from the generated client (`generated/schema.ts`), not written down by hand:
 * a new operation with a Space filter in its query or body fails the first test until it is pinned here.
 */

const generated = join(dirname(fileURLToPath(import.meta.url)), "generated", "schema.ts");
const SPACE_NAME = /space/;

function members(node: ts.TypeNode | undefined): ts.NodeArray<ts.TypeElement> | readonly ts.TypeElement[] {
  return node !== undefined && ts.isTypeLiteralNode(node) ? node.members : [];
}

function nameOf(member: ts.TypeElement): string {
  const name = member.name;
  if (name === undefined) return "";
  return ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name) ? name.text : name.getText();
}

function member(node: ts.TypeNode | undefined, name: string): ts.TypeNode | undefined {
  const found = members(node).find((item) => nameOf(item) === name);
  return found !== undefined && ts.isPropertySignature(found) ? found.type : undefined;
}

/** Operation id -> the Space-filter fields of its query and JSON body. A `{space_id}` path parameter is not a filter. */
function spaceFiltersInGeneratedClient(): Map<string, Set<string>> {
  const source = ts.createSourceFile(generated, readFileSync(generated, "utf8"), ts.ScriptTarget.Latest, true);
  const interfaces = new Map<string, ts.InterfaceDeclaration>();
  for (const statement of source.statements) {
    if (ts.isInterfaceDeclaration(statement)) interfaces.set(statement.name.text, statement);
  }
  const literal = (name: string) => ts.factory.createTypeLiteralNode([...(interfaces.get(name)?.members ?? [])]);
  const schemas = member(literal("components"), "schemas");
  /** Property names of a body type, through `components["schemas"][X]` references, `&`, `|` and `| null`. */
  const bodyFields = (node: ts.TypeNode | undefined, seen = new Set<string>()): string[] => {
    if (node === undefined) return [];
    if (ts.isTypeLiteralNode(node)) return node.members.map(nameOf);
    if (ts.isUnionTypeNode(node) || ts.isIntersectionTypeNode(node)) return node.types.flatMap((part) => bodyFields(part, seen));
    if (ts.isParenthesizedTypeNode(node)) return bodyFields(node.type, seen);
    if (ts.isIndexedAccessTypeNode(node) && ts.isLiteralTypeNode(node.indexType) && ts.isStringLiteral(node.indexType.literal)) {
      const schema = node.indexType.literal.text;
      if (seen.has(schema)) return [];
      seen.add(schema);
      return bodyFields(member(schemas, schema), seen);
    }
    return [];
  };
  const found = new Map<string, Set<string>>();
  for (const operation of members(literal("operations"))) {
    if (!ts.isPropertySignature(operation)) continue;
    const id = nameOf(operation);
    const fields = new Set<string>();
    const query = member(member(operation.type, "parameters"), "query");
    for (const name of members(query).map(nameOf)) if (SPACE_NAME.test(name)) fields.add(`query.${name}`);
    const json = member(member(member(operation.type, "requestBody"), "content"), "application/json");
    for (const name of bodyFields(json)) if (SPACE_NAME.test(name)) fields.add(`body.${name}`);
    if (fields.size > 0) found.set(id, fields);
  }
  return found;
}

type Call = (mb: Mirabase) => Promise<unknown>;
const first = async (pages: AsyncIterable<unknown>): Promise<void> => {
  for await (const _ of pages) break;
};

/** Operation id -> the field, a call, the call naming `spc_y`, and the call with `spaces: "all"` where there is one. */
const PINNED: Record<string, { field: string; call: Call; named: Call; all?: Call }> = {
  Entries_list: {
    field: "query.space_id",
    call: (mb) => first(mb.entries.list()),
    named: (mb) => first(mb.entries.list({ space: "spc_y" })),
    all: (mb) => first(mb.entries.list({ spaces: "all" })),
  },
  Memories_list: {
    field: "query.space_id",
    call: (mb) => first(mb.memories.list()),
    named: (mb) => first(mb.memories.list({ space: "spc_y" })),
    all: (mb) => first(mb.memories.list({ spaces: "all" })),
  },
  ForgetRequests_list: {
    field: "query.space_id",
    call: (mb) => first(mb.memories.forgetRequests()),
    named: (mb) => first(mb.memories.forgetRequests({ space: "spc_y" })),
    all: (mb) => first(mb.memories.forgetRequests({ spaces: "all" })),
  },
  Audit_events: {
    field: "query.space_id",
    call: (mb) => first(mb.audit.events()),
    named: (mb) => first(mb.audit.events({ space: "spc_y" })),
    all: (mb) => first(mb.audit.events({ spaces: "all" })),
  },
  Retrieval_search: {
    field: "body.space_ids",
    call: (mb) => mb.search("q"),
    named: (mb) => mb.search("q", { space: "spc_y" }),
    all: (mb) => mb.search("q", { spaces: "all" }),
  },
  Retrieval_buildContext: {
    field: "body.space_ids",
    call: (mb) => mb.context("t"),
    named: (mb) => mb.context("t", { space: "spc_y" }),
    all: (mb) => mb.context("t", { spaces: "all" }),
  },
  Retrieval_answer: {
    field: "body.space_ids",
    call: (mb) => mb.answer("w"),
    named: (mb) => mb.answer("w", { space: "spc_y" }),
    all: (mb) => mb.answer("w", { spaces: "all" }),
  },
  Knowledge_entity: {
    field: "query.space_id",
    call: (mb) => mb.knowledge.entity("ent_1"),
    named: (mb) => mb.knowledge.entity("ent_1", { space: "spc_y" }),
    all: (mb) => mb.knowledge.entity("ent_1", { spaces: "all" }),
  },
  // A project or agent memory with no `space_id` goes to the client's Space; an account memory has none.
  Memories_create: {
    field: "body.space_id",
    call: (mb) => mb.memories.create({ scope: "project", kind: "note", text: "t" }),
    named: (mb) => mb.memories.create({ scope: "project", kind: "note", text: "t", space_id: "spc_y" }),
  },
};

/** The one pinned call with a path parameter (`Knowledge_entity`) is called with `ent_1`. */
function concretePath(path: string): string {
  return path.replace("{entity_id}", "ent_1");
}

const EXEMPT: Record<string, string> = {
  ApiKeys_create: "allowed_space_ids grants Spaces to the new key; it is not a filter on what this call reads",
  UsageControl_usage: "space_id narrows the account's token report (billing, account-wide); a pinned Space must not hide the rest of the bill",
  UsageControl_exportUsage: "space_id narrows the account's token report (billing, account-wide); a pinned Space must not hide the rest of the bill",
};

const REPLIES: Record<string, { status?: number; json: unknown }> = {
  Entries_list: { json: { data: [] } },
  Memories_list: { json: { data: [] } },
  Knowledge_entity: { json: { id: "ent_1", name: "Acme", fact_count: 0, facts: [] } },
  ForgetRequests_list: { json: { data: [] } },
  Audit_events: { json: { data: [] } },
  Retrieval_search: { json: { data: [] } },
  Retrieval_buildContext: { json: { pack_id: "pack_1", items: [] } },
  Retrieval_answer: { json: { status: "answered", answer: "a", citations: [] } },
  Memories_create: { status: 201, json: { id: "mem_1", scope: "project" } },
};

let server: FakeDeveloperServer;

beforeEach(async () => {
  server = await new FakeDeveloperServer().start();
  server.withDefaultSpace();
  for (const [id, reply] of Object.entries(REPLIES)) {
    const meta = operationMeta[id as keyof typeof operationMeta];
    server.route(meta.method, concretePath(meta.path), reply);
  }
});

afterEach(async () => {
  await server.stop();
  vi.unstubAllEnvs();
});

function client(options: ConstructorParameters<typeof Mirabase>[0] = {}): Mirabase {
  return new Mirabase({ apiKey: "mb_live_test", baseUrl: server.url, ...options });
}

function configError(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error("expected MirabaseConfigError");
}

/** The Space filter each request for `id` carried: a query value, a body list, or undefined. */
function sent(id: string): unknown[] {
  const meta = operationMeta[id as keyof typeof operationMeta];
  const [place, name] = (PINNED[id]?.field ?? "").split(".") as [string, string];
  return server.to(meta.method, concretePath(meta.path)).map((request) =>
    place === "query"
      ? (request.query.get(name) ?? undefined)
      : (JSON.parse(request.body.toString("utf8")) as Record<string, unknown>)[name],
  );
}

const expected = (id: string, space: string) => (PINNED[id]?.field.endsWith("space_ids") ? [space] : space);

describe("a pinned client", () => {
  test("every Space filter in the generated client is pinned here or exempt with a reason", () => {
    const found = spaceFiltersInGeneratedClient();
    expect([...found.keys()].sort()).toEqual([...Object.keys(PINNED), ...Object.keys(EXEMPT)].sort());
    for (const [id, { field }] of Object.entries(PINNED)) expect(found.get(id), id).toContain(field);
  });

  test("sends its Space in every call that takes a Space filter", async () => {
    for (const [id, { call }] of Object.entries(PINNED)) {
      await call(client().space("spc_x"));
      await call(client({ space: "spc_x" }));
      expect(sent(id), id).toEqual([expected(id, "spc_x"), expected(id, "spc_x")]);
    }
  });

  test("a call that names a Space, or spaces: \"all\", overrides the pin", async () => {
    for (const [id, { named, all }] of Object.entries(PINNED)) {
      const pinned = client().space("spc_x");
      await named(pinned);
      if (all !== undefined) await all(pinned);
      expect(sent(id), id).toEqual(all === undefined ? [expected(id, "spc_y")] : [expected(id, "spc_y"), undefined]);
    }
  });

  test("a client that is not pinned lists every Space", async () => {
    for (const id of ["Entries_list", "Memories_list", "Audit_events"]) {
      await PINNED[id]?.call(client());
      expect(sent(id), id).toEqual([undefined]);
    }
  });

  test("spaces on a list call takes only \"all\"", () => {
    const pinned = client().space("spc_x");
    expect(() => pinned.entries.list({ spaces: ["spc_y"] as unknown as "all" })).toThrow(MirabaseConfigError);
    expect(server.to("GET", "/v2/entries")).toHaveLength(0);
  });

  test("space() and the space options refuse an invalid id before any request", () => {
    const mb = client();
    // `undefined` is refused by space() even though it is an absent client option.
    for (const id of ["", "   ", "\t\n", undefined, null, 42, true, {}] as unknown[]) {
      const error = configError(() => mb.space(id as string));
      expect(error, `space(${String(id)})`).toBeInstanceOf(MirabaseConfigError);
      expect(error).toMatchObject({ code: "invalid_space_id", action: "fix_request", status: 0 });
    }
    expect(() => client({ space: undefined, spaceId: undefined })).not.toThrow();
    for (const id of ["", "   ", "\t\n", null, 42, true, {}] as unknown[]) {
      for (const construct of [
        () => client({ space: id as string }),
        () => client({ spaceId: id as string }),
      ]) {
        const error = configError(construct);
        expect(error, `space option ${String(id)}`).toBeInstanceOf(MirabaseConfigError);
        expect(error).toMatchObject({ code: "invalid_space_id", action: "fix_request", status: 0 });
      }
    }
    expect(server.requests).toHaveLength(0);
  });

  test("a call's space or spaceId refuses an empty id instead of falling back, before any request", async () => {
    for (const mb of [client(), client({ space: "spc_x" })]) {
      for (const space of ["", "   "]) {
        // Async, so a list that refuses when it is made counts like a call that rejects.
        const calls: (() => Promise<unknown>)[] = [
          async () => mb.entries.purgeTrash({ space }),
          async () => mb.entries.purgeTrash({ spaceId: space }),
          async () => mb.entries.delete({ path: "/a.md", space }),
          async () => mb.entries.delete({ path: "/a.md", spaceId: space }),
          async () => mb.files.delete("/a.md", { space }),
          async () => mb.snapshots.list({ space }).toArray(),
          async () => mb.search("q", { space }),
        ];
        for (const call of calls) {
          await expect(call()).rejects.toMatchObject({ code: "invalid_space_id", action: "fix_request", status: 0 });
        }
      }
    }
    expect(server.requests).toHaveLength(0);
  });
});

describe("base URL", () => {
  test("MIRABASE_API_URL is used when no baseUrl is given", async () => {
    vi.stubEnv("MIRABASE_API_KEY", "mb_live_env");
    vi.stubEnv("MIRABASE_API_URL", server.url);
    server.route("GET", "/v2/whoami", { json: { tenant_id: "t" } });
    await new Mirabase().whoami();
    expect(server.to("GET", "/v2/whoami")).toHaveLength(1);
  });

  test("an explicit baseUrl wins over MIRABASE_API_URL", async () => {
    vi.stubEnv("MIRABASE_API_URL", "http://127.0.0.1:9/never");
    server.route("GET", "/v2/whoami", { json: { tenant_id: "t" } });
    await client().whoami();
    expect(server.to("GET", "/v2/whoami")).toHaveLength(1);
  });

  test("unset or empty MIRABASE_API_URL falls back to the production host", async () => {
    const seen: string[] = [];
    const fetch = (async (input: string | URL | Request) => {
      seen.push(String(input instanceof Request ? input.url : input));
      return new Response(JSON.stringify({ tenant_id: "t" }), { headers: { "content-type": "application/json" } });
    }) as typeof globalThis.fetch;
    for (const value of [undefined, "", "   "]) {
      vi.unstubAllEnvs();
      vi.stubEnv("MIRABASE_API_URL", value);
      await new Mirabase({ apiKey: "mb_live_test", fetch }).whoami();
    }
    expect(seen).toEqual([`${DEFAULT_BASE_URL}/v2/whoami`, `${DEFAULT_BASE_URL}/v2/whoami`, `${DEFAULT_BASE_URL}/v2/whoami`]);
  });
});

describe("memories.create picks a Space by scope", () => {
  const create = (mb: Mirabase, body: Record<string, unknown>) =>
    mb.memories.create({ kind: "note", text: "t", ...body } as Parameters<Mirabase["memories"]["create"]>[0]);

  test("an agent memory goes to the pinned Space", async () => {
    await create(client().space("spc_x"), { scope: "agent" });
    await create(client({ space: "spc_x" }), { scope: "agent" });
    expect(sent("Memories_create")).toEqual(["spc_x", "spc_x"]);
  });

  test("an agent memory from a client that is not pinned goes to the default Space", async () => {
    await create(client(), { scope: "agent" });
    expect(sent("Memories_create")).toEqual(["spc_default"]);
  });

  test("an agent memory that names a Space keeps it", async () => {
    await create(client().space("spc_x"), { scope: "agent", space_id: "spc_y" });
    expect(sent("Memories_create")).toEqual(["spc_y"]);
  });

  test("an account memory carries no Space", async () => {
    await create(client().space("spc_x"), { scope: "account" });
    await create(client(), { scope: "account" });
    expect(sent("Memories_create")).toEqual([undefined, undefined]);
  });
});
