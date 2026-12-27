/**
 * The fixtures are what Open WebUI wrote for two made-up accounts: `openwebui-0.14.3.json` is its export of all chats,
 * `openwebui-0.6.15.json` the same chats in that older version, and `openwebui-legacy.json` those chats without the
 * row around them, as exports were before.
 */
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

import { detectSource, expandInputs, placementProblem, type Plan, planExport, planInputs, provenance } from "../src/index.js";
import { HEAD_BYTES } from "../src/detect.js";

const at = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
const read = (name: string): any => JSON.parse(readFileSync(at(name), "utf8"));
const load = (...names: string[]) => planInputs("openwebui", expandInputs(names.map(at)));
const skippedOf = (plan: Plan) => Object.fromEntries(plan.skipped.map(({ reason, count }) => [reason, count]));
const reconciled = (plan: Plan) => plan.read === plan.items.length + plan.skipped.reduce((sum, entry) => sum + entry.count, 0);
const chats = (plan: Plan) =>
  plan.items.flatMap((item) => (item.type === "conversation" ? [{ id: item.sessionId, title: item.title, turns: item.messages.map((message) => `${message.role}: ${message.content}`) }] : []));

const TILES = ["user: Which tiles for a small kitchen?", "assistant: Small hexagon tiles.", "user: And which grout?", "assistant: Grey epoxy grout, 2 mm joints."];
const PACKING = ["user: What is missing from my packing list?", "assistant: Your list has a tent and a stove. Add a torch."];

/** One chat of the given messages, in a list the way it is exported. */
const chat = (messages: Record<string, unknown>, currentId: unknown, more: Record<string, unknown> = {}) => [{ id: "c-1", user_id: "nora", title: "A chat", chat: { history: { messages, currentId } }, ...more }];
const user = (content: string, parentId: string | null = null, more: Record<string, unknown> = {}) => ({ role: "user", content, parentId, timestamp: 1798379798, ...more });
const answer = (content: string, parentId: string, more: Record<string, unknown> = {}) => ({ role: "assistant", content, parentId, timestamp: 1798379799, ...more });

describe("Open WebUI", () => {
  test("imports the branch being shown, with its owner, times and tags, and counts what it leaves out", () => {
    const plan = load("openwebui-0.14.3.json");
    expect(chats(plan)).toEqual([
      { id: "openwebui-562897a8-70d8-439b-ba25-45a8c4ac38d6", title: "Packing list", turns: PACKING },
      { id: "openwebui-4e75eb2c-baa4-4fe2-87e6-0d313267aba3", title: "Kitchen tiles", turns: TILES },
    ]);
    expect(skippedOf(plan)).toEqual({ attachment_without_text: 1, message_thinking: 1, other_branch: 1 });
    expect(reconciled(plan)).toBe(true);
    const tiles = plan.items[1];
    expect(tiles).toMatchObject({ owner: "03bf7448-abf9-411e-bbe4-e7d055d1383b", occurredAt: "2026-12-27T13:56:38.000Z" });
    expect(tiles?.type === "conversation" && tiles.messages[0]?.timestamp).toBe("2026-12-27T13:56:38.000Z");
    expect(tiles === undefined ? {} : provenance(tiles, "openwebui")).toMatchObject({
      imported_from: "openwebui",
      source_categories: ["home"],
      source_created_at: "2026-12-27T13:56:38.000Z",
      source_updated_at: "2026-12-27T13:56:44.000Z",
    });
  });

  test("reads what an older version wrote: reasoning inside the text, and the text of an attachment", () => {
    const plan = load("openwebui-0.6.15.json");
    expect(chats(plan).map(({ turns }) => turns)).toEqual([PACKING, TILES]);
    expect(plan.items.find((item) => item.type === "text")).toMatchObject({
      title: "packing-list.txt (attachment)",
      text: "Tent\nStove\nSleeping bag\n",
      owner: "008760ee-1da3-4111-88dc-aa0a5c83b918",
      meta: { source_kind: "attachment", source_session: "openwebui-6b35a6eb-4a44-4e17-8005-90b929c76c8c" },
    });
    expect(skippedOf(plan)).toEqual({ message_thinking: 1, other_branch: 1 });
    expect(reconciled(plan)).toBe(true);
  });

  test("reads chats without a row around them, under an id that stays the same when the chat grows", () => {
    const plan = load("openwebui-legacy.json");
    expect(chats(plan).map(({ title, turns }) => [title, turns])).toEqual([
      ["Packing list", PACKING],
      ["Kitchen tiles", TILES],
    ]);
    const ids = chats(plan).map(({ id }) => id);
    expect(new Set(ids).size).toBe(2);
    expect(ids.every((id) => /^openwebui-[0-9a-f]{32}$/u.test(id))).toBe(true);
    expect(plan.items.every((item) => item.owner === undefined)).toBe(true);

    const grown = read("openwebui-legacy.json");
    const { history } = grown[1];
    history.messages.next = user("Thanks!", history.currentId);
    history.currentId = "next";
    expect(chats(planExport("openwebui", grown)).map(({ id }) => id)).toEqual(ids);
  });

  test("the exports of two accounts stay under two owners, and are not put into one Space by accident", () => {
    const plan = load("openwebui-0.14.3.json", "openwebui-0.6.15.json");
    const owners = new Map<string, number>();
    for (const item of plan.items) owners.set(item.owner ?? "", (owners.get(item.owner ?? "") ?? 0) + 1);
    expect([...owners]).toEqual([
      ["03bf7448-abf9-411e-bbe4-e7d055d1383b", 2],
      ["008760ee-1da3-4111-88dc-aa0a5c83b918", 3],
    ]);
    expect(placementProblem(plan, {})).toContain("2 different users");
    expect(placementProblem(plan, { spacePerOwner: true })).toBeUndefined();
  });

  test("follows the message the export names, else the newest branch, and survives a loop", () => {
    const messages = { a: user("Hi"), b: answer("Old", "a"), c: answer("New", "a", { timestamp: 1798379900 }) };
    expect(chats(planExport("openwebui", chat(messages, "b")))[0]?.turns).toEqual(["user: Hi", "assistant: Old"]);
    for (const current of [null, "gone"]) {
      const plan = planExport("openwebui", chat(messages, current));
      expect(chats(plan)[0]?.turns).toEqual(["user: Hi", "assistant: New"]);
      expect(skippedOf(plan)).toEqual({ other_branch: 1 });
    }
    const loop = planExport("openwebui", chat({ a: user("One", "b"), b: answer("Two", "a") }, "b"));
    expect(chats(loop)[0]?.turns).toEqual(["user: One", "assistant: Two"]);
  });

  test("leaves out tool calls and code runs, and never what a person wrote or a block without an end", () => {
    const block = (type: string, body: string) => `<details type="${type}" done="true">\n<summary>x</summary>\n${body}\n</details>`;
    const typed = block("reasoning", "> I pasted this");
    const plan = planExport(
      "openwebui",
      chat(
        {
          a: user(typed),
          b: answer(`Let me look.\n${block("tool_calls", "")}\n${block("code_interpreter", "```python\nprint(1)\n```")}\n<details>\n<summary>Notes</summary>\nKept\n</details>`, "a"),
          c: answer('Half\n<details type="reasoning" done="false">\n> cut off', "b"),
          d: answer("shown twice", "c", {
            output: [{ type: "function_call" }, { type: "function_call_output" }, { type: "open_webui:code_interpreter" }, { type: "message", content: [{ type: "output_text", text: "From the output" }] }],
          }),
        },
        "d",
      ),
    );
    expect(chats(plan)[0]?.turns).toEqual([
      `user: ${typed}`,
      "assistant: Let me look.\n<details>\n<summary>Notes</summary>\nKept\n</details>",
      'assistant: Half\n<details type="reasoning" done="false">\n> cut off',
      "assistant: From the output",
    ]);
    expect(skippedOf(plan)).toEqual({ message_tool_call: 2, message_code: 2, message_tool_return_message: 1 });
  });

  test("counts system prompts, empty chats, other roles and records it does not know", () => {
    const rows = [
      ...chat({ a: user("Hi"), b: { role: "tool", content: "x", parentId: "a" }, c: answer("", "b") }, "c", {
        chat: { params: { system: "Be brief" }, history: { currentId: "c", messages: { a: user("Hi"), b: { role: "tool", content: "x", parentId: "a" }, c: answer("", "b") } } },
      }),
      ...chat({}, null, { id: "c-2" }),
      { id: "c-3", chat: { title: "No history" } },
      "text",
    ];
    const plan = planExport("openwebui", rows);
    expect(chats(plan)).toEqual([{ id: "openwebui-c-1", title: "A chat", turns: ["user: Hi"] }]);
    expect(skippedOf(plan)).toEqual({ message_role_tool: 1, no_text: 1, system_prompt: 1, empty_thread: 1, unknown_row: 1, not_an_object: 1 });
    expect(reconciled(plan)).toBe(true);
    expect(() => planExport("openwebui", { chats: [] })).toThrow("Not an Open WebUI chat export");
  });

  test("is recognised as one chat, and from the start of a large file", () => {
    const dir = mkdtempSync(join(tmpdir(), "mirabase-migrate-openwebui-"));
    const file = (name: string, value: unknown) => {
      const path = join(dir, name);
      writeFileSync(path, JSON.stringify(value));
      return path;
    };
    const one = file("one.json", read("openwebui-0.14.3.json")[0]);
    expect(detectSource({ path: one, kind: "file" })).toEqual({ source: "openwebui", confidence: "sure", what: "Open WebUI chat" });
    expect(planInputs("openwebui", expandInputs([one])).items).toHaveLength(1);

    const large = file("large.json", chat({ a: { ...user("Hi"), childrenIds: ["b"] }, b: answer("long ".repeat(HEAD_BYTES / 4), "a") }, "b"));
    expect(detectSource({ path: large, kind: "file" })).toMatchObject({ source: "openwebui", confidence: "sure" });
  });
});
