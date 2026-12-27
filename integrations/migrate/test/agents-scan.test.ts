import fs from "node:fs";
import { chmodSync, mkdirSync, symlinkSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import net from "node:net";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { stateFolder } from "../src/agents/index.js";
import { AGENTS } from "../src/agents/registry.js";
import { counts, review } from "../src/agents/review.js";
import { scan } from "../src/agents/scan.js";
import { isMemory } from "../src/agents/sort.js";
import { splitFile } from "../src/agents/split.js";
import type { Review, ScanOptions } from "../src/agents/types.js";
import { encoded, homeWith, newFolder, put, removeFolders, snapshot } from "./agents-home.js";

afterEach(removeFolders);

const look = async (options: ScanOptions): Promise<Review> => review(await scan(options), undefined);
const said = (result: Review) => {
  const names = new Map(result.projects.map((project) => [project.id, project.name === "" ? "(not named)" : project.name]));
  return result.memories.map((memory) => `${memory.project === undefined ? "*" : names.get(memory.project)} | ${memory.text}`);
};
const MARKER = "NEVER-READ-THIS";

/** One of everything, for a home folder and a place for VS Code. */
const everyAgent = (home: string, vscode: string): Record<string, string> => ({
  [`.claude/projects/${encoded(`${home}/work/lamplight`)}/memory/MEMORY.md`]: "- [pnpm](pnpm.md) - package manager",
  [`.claude/projects/${encoded(`${home}/work/lamplight`)}/memory/pnpm.md`]: "---\nname: pnpm\nmetadata:\n  type: project\n---\n\nUse pnpm, not npm.\n\n**Why:** the lock file is pnpm's.",
  [`.claude/projects/${encoded(`${home}/work/orchard`)}/memory/feedback/tone.md`]: "---\ntype: feedback\n---\nWrite short commit messages.",
  ".claude/agent-memory/reviewer/MEMORY.md": "- Look for missing tests first",
  ".claude/CLAUDE.md": "# Rules\n\n- Reply in English\n- @other.md\n",
  ".claude/rules/style.md": "- Two spaces, no tabs",
  ".codex/AGENTS.md": "- Reply in English.\n- Ask before you delete a file",
  ".codex/memories/MEMORY.md": `# Task Group: lamplight builds\n\nscope: builds of lamplight\napplies_to: cwd=${home}/work/lamplight; reuse_rule=safe\n\n## Task 1: fix the build, success\n\n### rollout_summary_files\n\n- rollout_summaries/x.md (cwd=/x)\n\n### keywords\n\n- vite, pnpm\n\n## User preferences\n\n- Use pnpm, not npm\n\n## Reusable knowledge\n\n- The build needs 4 GB of memory\n`,
  ".codex/memories/extensions/ad_hoc/notes/one.md": "The staging server is rebuilt every night.",
  ".cursor/rules/ui.mdc": "---\nalwaysApply: true\n---\n- Buttons say what they do",
  ".gemini/GEMINI.md": "## Gemini Added Memories\n- Measure in metric units\n",
  ".gemini/tmp/orchard/memory/notes.md": "- Apples are sorted by weight",
  ".hermes/memories/MEMORY.md": "The printer is on the second floor\n§\nBackups run at 02:00",
  ".hermes/memories/USER.md": "Prefers tea to coffee",
  ".hermes/SOUL.md": `You are a pirate. ${MARKER}`,
  ".copilot/copilot-instructions.md": "- Prefer small functions",
  [`${vscode}/globalStorage/github.copilot-chat/memory-tool/memories/debug.md`]: "- Read the log before you guess",
  [`${vscode}/workspaceStorage/0a1b2c3d4e5f60718293a4b5c6d7e8f9/github.copilot-chat/memory-tool/memories/repo/build.md`]: "- Run make before make test",
  ".openclaw/workspace/MEMORY.md": "- The garden gate code changes in May",
  ".openclaw/workspace/USER.md": "- Lives in a town by the sea",
  ".openclaw/workspace/SOUL.md": MARKER,
  ".openclaw/workspace/memory/2026-12-01.md": MARKER,
  ".qwen/QWEN.md": "- Explain in simple words",
  [`.qwen/projects/${encoded(`${home}/work/lamplight`)}/memory/ports.md`]: "The dev server of lamplight listens on port 5180.",
  ".config/goose/memory/development.txt": "# python style\nFormat Python with ruff\n\n# tests\nRun one test file at a time\n\n",
  ".config/opencode/AGENTS.md": "- Show the diff first",
  "Documents/Cline/Rules/api.md": "- Every endpoint has a test",
  ".kiro/steering/product.md": "- The product is for gardeners",
  ".devin/rules/names.md": "- Name branches after the ticket",
  // Not on the list, or never to be opened.
  ".claude/.credentials.json": MARKER,
  ".claude/settings.json": MARKER,
  ".claude/history.jsonl": MARKER,
  ".claude.json": MARKER,
  [`.claude/projects/${encoded(`${home}/work/lamplight`)}/session.jsonl`]: MARKER,
  [`.claude/projects/${encoded(`${home}/work/lamplight`)}/memory/credentials.md`]: MARKER,
  ".codex/auth.json": MARKER,
  ".codex/config.toml": MARKER,
  ".codex/sessions/2026/12/01/rollout.jsonl": MARKER,
  ".codex/memories/memory_summary.md": MARKER,
  ".cursor/mcp.json": MARKER,
  ".gemini/oauth_creds.json": MARKER,
  ".gemini/settings.json": MARKER,
  ".gemini/tmp/orchard/chats/session.json": MARKER,
  ".hermes/.env": MARKER,
  ".hermes/auth.json": MARKER,
  ".copilot/config.json": MARKER,
  ".openclaw/openclaw.json": MARKER,
  ".openclaw/credentials/token.md": MARKER,
  ".qwen/oauth_creds.json": MARKER,
  ".config/goose/config.yaml": MARKER,
  ".ssh/id_ed25519": MARKER,
  "work/lamplight/CLAUDE.md": `- A rule of a repository ${MARKER}`,
});

describe("reading the agents of a computer", () => {
  it.each([
    ["linux", ".config/Code/User"],
    ["darwin", "Library/Application Support/Code/User"],
    ["win32", "AppData/Roaming/Code/User"],
  ] as const)("finds every agent on %s, and opens nothing else", async (platform, vscode) => {
    const home = newFolder();
    put(home, everyAgent(home, vscode));
    const before = snapshot(home);
    const opened: string[] = [];
    const real = { openSync: fs.openSync, readFileSync: fs.readFileSync, open: fs.open, readFile: fs.readFile, createReadStream: fs.createReadStream };
    for (const name of Object.keys(real) as (keyof typeof real)[]) {
      (fs as unknown as Record<string, unknown>)[name] = (path: unknown, ...rest: unknown[]) => {
        if (typeof path === "string") opened.push(path);
        return (real[name] as (...args: unknown[]) => unknown)(path, ...rest);
      };
    }
    syncBuiltinESMExports();
    const connect = vi.spyOn(net.Socket.prototype, "connect");
    let result: Review;
    try {
      result = await look({ home, env: {}, platform });
    } finally {
      Object.assign(fs, real);
      syncBuiltinESMExports();
    }
    expect(connect).not.toHaveBeenCalled();
    connect.mockRestore();

    const expected = AGENTS.map((agent) => agent.id).filter((id) => id !== "antigravity" && (platform !== "win32" || id !== "goose"));
    expect(result.agents.map((agent) => agent.agent)).toEqual(expected);
    expect(result.agents.every((agent) => agent.complete)).toBe(true);
    // `.gemini/GEMINI.md` belongs to two agents, and both are named.
    expect(result.memories.find((memory) => memory.text === "Measure in metric units")?.origins.map((origin) => origin.agent)).toEqual(["gemini-cli", "antigravity"]);

    const inHome = opened.filter((path) => path.startsWith(home));
    expect(inHome.length).toBe(result.agents.reduce((sum, agent) => sum + agent.files, 0));
    for (const path of inHome) expect(real.readFileSync(path, "utf8")).not.toContain(MARKER);
    expect(JSON.stringify(result)).not.toContain(MARKER);
    expect(JSON.stringify(result.leftOut)).not.toContain(home);
    expect(snapshot(home)).toEqual(before);
  });

  it("names projects, merges across agents, and keeps what holds everywhere apart", async () => {
    const home = newFolder();
    put(home, everyAgent(home, ".config/Code/User"));
    const result = await look({ home, env: {}, platform: "linux" });
    const lines = said(result);
    expect(lines).toContain("lamplight | The build needs 4 GB of memory");
    expect(lines).toContain("lamplight | The dev server of lamplight listens on port 5180.");
    expect(lines).toContain("work-orchard | Write short commit messages.");
    expect(lines).toContain("orchard | Apples are sorted by weight");
    expect(lines).toContain("project 0a1b2c | Run make before make test");
    expect(lines).toContain("(not named) | Backups run at 02:00");
    expect(lines).toContain("* | Prefers tea to coffee");
    expect(lines.join("\n")).not.toMatch(/rollout_summaries|vite, pnpm|safe/u);
    const english = result.memories.filter((memory) => /Reply in English/u.test(memory.text));
    expect(english.map((memory) => memory.origins.map((origin) => `${origin.agent} ${origin.file}:${String(origin.line)}`))).toEqual([["claude-code ~/.claude/CLAUDE.md:3", "codex ~/.codex/AGENTS.md:1"]]);
    expect(result.memories.find((memory) => memory.text === "Write short commit messages.")?.kind).toBe("preference");
    expect(result.leftOut.map((left) => `${left.reason} ${left.origin.file}:${String(left.origin.line)}`).sort()).toEqual([
      "daily_note ~/.openclaw/workspace/memory/2026-12-01.md:1",
      "import_line ~/.claude/CLAUDE.md:4",
      `index ~/.claude/projects/${encoded(`${home}/work/lamplight`)}/memory/MEMORY.md:1`,
      "persona ~/.hermes/SOUL.md:1",
      "persona ~/.openclaw/workspace/SOUL.md:1",
      `secret ~/.claude/projects/${encoded(`${home}/work/lamplight`)}/memory/credentials.md:1`,
    ]);
  });

  it("follows the folders that variables move", async () => {
    const other = newFolder();
    put(other, { "claude/CLAUDE.md": "- Write tests first", "codex/AGENTS.md": "- Write docs last", "copilot/copilot-instructions.md": "- Keep it short", "claw/workspace/MEMORY.md": "- The shed is blue" });
    const options = homeWith({}, { env: { CLAUDE_CONFIG_DIR: join(other, "claude"), CODEX_HOME: join(other, "codex"), COPILOT_HOME: join(other, "copilot"), OPENCLAW_CONFIG_DIR: join(other, "claw") } });
    expect(said(await look(options)).sort()).toEqual(["(not named) | The shed is blue", "* | Keep it short", "* | Write docs last", "* | Write tests first"]);
  });

  it("finds nothing in an empty home", async () => {
    expect(await look(homeWith({}))).toEqual({ agents: [], projects: [], memories: [], texts: [], questions: [], alike: [], leftOut: [] });
  });

  it("reads the override of Codex and not the file it replaces", async () => {
    expect(said(await look(homeWith({ ".codex/AGENTS.override.md": "- New rule", ".codex/AGENTS.md": "- Old rule" })))).toEqual(["* | New rule"]);
  });
});

describe("links and files that cannot be read", () => {
  it("follows a link to a rules file, but not to a login, and not out of a listed folder", async () => {
    const options = homeWith({ "dotfiles/rules.md": "- Be kind", "private/token.md": MARKER, "elsewhere/x.md": MARKER, ".claude/rules/real.md": "- Be exact" });
    mkdirSync(join(options.home, ".codex"));
    mkdirSync(join(options.home, ".cursor"));
    symlinkSync(join(options.home, "dotfiles/rules.md"), join(options.home, ".claude/CLAUDE.md"));
    symlinkSync(join(options.home, "dotfiles/rules.md"), join(options.home, ".codex/AGENTS.md"));
    symlinkSync(join(options.home, "private/token.md"), join(options.home, ".cursor/AGENTS.md"));
    symlinkSync(join(options.home, "elsewhere/x.md"), join(options.home, ".claude/rules/x.md"));
    symlinkSync(join(options.home, ".claude/rules"), join(options.home, ".claude/rules/loop"));
    const result = await look(options);
    expect(said(result).sort()).toEqual(["* | Be exact", "* | Be kind"]);
    const kind = result.memories.find((memory) => memory.text === "Be kind");
    expect(kind?.origins.map((origin) => origin.agent)).toEqual(["claude-code", "codex"]);
    expect(result.agents.map((agent) => [agent.agent, agent.files])).toEqual([["claude-code", 2]]);
    expect(result.leftOut.map((left) => `${left.reason} ${left.origin.file}`).sort()).toEqual(["link_outside ~/.claude/rules/x.md", "secret ~/.cursor/AGENTS.md"]);
    expect(JSON.stringify(result)).not.toContain(MARKER);
  });

  it("says so when a file cannot be read, and reads the rest", async () => {
    const options = homeWith({ ".claude/rules/a.md": "- Be kind", ".claude/rules/b.md": "- Be exact", ".claude/rules/c.md": "x" });
    chmodSync(join(options.home, ".claude/rules/b.md"), 0);
    fs.writeFileSync(join(options.home, ".claude/rules/c.md"), Buffer.from([0x2d, 0x20, 0xff, 0xfe]));
    const result = await look(options);
    expect(said(result)).toEqual(["* | Be kind"]);
    expect(result.leftOut.map((left) => left.reason)).toEqual(["unreadable", "unreadable"]);
    expect(result.agents).toEqual([{ agent: "claude-code", files: 1, found: 1, afterMerge: 1, complete: false }]);
  });

  it("says so when a file is too large", async () => {
    const options = homeWith({ ".claude/rules/a.md": `- ${"x".repeat(16 * 1024 * 1024)}` });
    const result = await look(options);
    expect(result.leftOut.map((left) => left.reason)).toEqual(["too_large"]);
    expect(result.agents[0]?.complete).toBe(false);
  });

  it("stops at the limit of files and says so", async () => {
    const files = Object.fromEntries(Array.from({ length: 5_003 }, (_, index) => [`.claude/rules/${String(index)}.md`, `- Rule ${String(index)} holds`]));
    const result = await look(homeWith(files));
    expect(result.agents).toEqual([{ agent: "claude-code", files: 5_000, found: 5_000, afterMerge: 5_000, complete: false }]);
    expect(result.leftOut.map((left) => left.reason)).toEqual(["limit"]);
  }, 60_000);

  it("stops when asked to", async () => {
    await expect(scan(homeWith({ ".claude/CLAUDE.md": "- Be kind" }), AbortSignal.abort())).rejects.toThrow();
  });
});

describe("credentials in the agents' files", () => {
  it("leaves a memory with one out whole, and names its line", async () => {
    const result = await look(homeWith({ ".codex/AGENTS.md": "# Notes\n\n- Reply in English\n- The staging password is maple-tree-42\n- Use tabs" }));
    expect(said(result)).toEqual(["* | Reply in English", "* | Use tabs"]);
    expect(result.leftOut).toEqual([{ reason: "secret", rule: "password", origin: { agent: "codex", file: "~/.codex/AGENTS.md", line: 4 } }]);
    expect(JSON.stringify(result)).not.toContain("maple");
  });

  it("replaces the paragraph in a text that is kept", async () => {
    const key = ["-----BEGIN ", "RSA PRIVATE KEY-----\nabcdef\n\nghijkl\n-----END ", "RSA PRIVATE KEY-----"].join("");
    const file = `# Release\n\n1. Build\n2. Tag\n\nThe registry password is maple-tree-42\nand it is shared.\n\n${key}\n\n## After\n\nTell the team.`;
    const result = await look(homeWith({ ".codex/memories/extensions/ad_hoc/notes/release.md": file }));
    expect(result.memories).toEqual([]);
    expect(result.texts).toHaveLength(1);
    expect(result.texts[0]?.text).toBe("# Release\n\n1. Build\n2. Tag\n\n[left out: looks like a password]\n\n## After\n\nTell the team.\n");
    expect(result.leftOut.map((left) => [left.rule, left.origin.line])).toEqual([["password", 6], ["private_key", 9]]);
  });

  it("does not keep a heading that is one", async () => {
    const result = await look(homeWith({ ".codex/AGENTS.md": "## password: swordfish\n\n- pnpm\n\n1. Build\n2. Tag" }));
    expect(JSON.stringify(result)).not.toContain("swordfish");
  });
});

describe("cutting files into statements", () => {
  const pieces = (text: string) => splitFile(text, "list").pieces.map((piece) => `${String(piece.line)}${piece.heading === undefined ? "" : ` [${piece.heading}]`}${piece.block === true ? " block" : ""} ${isMemory(piece, false) ? "memory" : "file"}: ${piece.text.replaceAll("\n", "/")}`);

  it("keeps bullets apart, with what is indented below them", () => {
    expect(pieces("# Rules\n\n- Use pnpm\n  because of the lock file\n  - also in CI\n- [x] Run the tests\n* Tag releases\n\n## Style\nTwo spaces, no tabs.")).toEqual([
      "3 [Rules] memory: Use pnpm/  because of the lock file/  - also in CI",
      "6 [Rules] file: [x] Run the tests",
      "7 [Rules] memory: Tag releases",
      "10 [Style] memory: Two spaces, no tabs.",
    ]);
  });

  it("reads front matter that is never closed as far as its fields go", () => {
    const { pieces, front } = splitFile('---\nglobs: ["*.go"]\n- Wrap errors.\n- Name receivers.', "list");
    expect([front.only, pieces.map(({ text }) => text)]).toEqual([["*.go"], ["Wrap errors.", "Name receivers."]]);
    expect(splitFile("---\nNever: push on Fridays.", "list").pieces.map(({ text }) => text)).toEqual(["Never: push on Fridays."]);
    expect(splitFile("---\n\nA rule under a line.", "list").pieces.map(({ text }) => text)).toEqual(["A rule under a line."]);
  });

  it("does not take a line that names another file for the end of a bullet", () => {
    expect(splitFile("- Dates are written YYYY-MM-DD\n@other.md", "list").pieces.map(({ text, points }) => [text, points])).toEqual([["Dates are written YYYY-MM-DD", undefined], ["@other.md", "import_line"]]);
  });

  it("takes the sentence before a list as its heading", () => {
    expect(pieces("# Rules\n\nWhen you review:\n\n- Look for tests\n- Be kind\n\nSay thanks.")).toEqual(["5 [When you review] memory: Look for tests", "6 [When you review] memory: Be kind", "8 [Rules] memory: Say thanks."]);
  });

  it("keeps steps, code, tables and longer paragraphs together, for a file", () => {
    expect(pieces("1. Build\n2. Tag\n\n```sh\nmake\n\nmake test\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\nThe gate is old. It sticks in winter.")).toEqual([
      "1 block file: 1. Build/2. Tag",
      "4 block file: ```sh/make//make test/```",
      "10 block file: | a | b |/|---|---|/| 1 | 2 |",
      "14 block file: The gate is old. It sticks in winter.",
    ]);
  });

  it("does not take a version, an address or an amount at the start of a line for a step", () => {
    const texts = (text: string) => splitFile(text, "list").pieces.map((piece) => piece.text);
    expect(texts("3.12 is the oldest Python we support.\n\n10.0.0.5 is the staging server.\n\n2.x is no longer supported.")).toEqual(["3.12 is the oldest Python we support.", "10.0.0.5 is the staging server.", "2.x is no longer supported."]);
    expect(texts("The build needs\n2.5 GB of memory.")).toEqual(["The build needs\n2.5 GB of memory."]);
    expect(texts("- Python is pinned to\n3.12 for every service")).toEqual(["Python is pinned to\n3.12 for every service"]);
    expect(texts("1. Use pnpm.\n\nText.\n\n2.使用 pnpm")).toEqual(["Use pnpm.", "Text.", "使用 pnpm"]);
  });

  it("passes over comments, rules and front matter, and keeps the line numbers", () => {
    expect(pieces("---\nname: x\n---\n<!-- generated\n- not a rule -->\n- A rule\n\n---\n\n- Another")).toEqual(["6 memory: A rule", "10 memory: Another"]);
  });

  it("cuts Chinese the same way", () => {
    expect(pieces("## 偏好\n- 回复用中文\n- 先说结论，再说理由。\n\n发布：先跑测试，再打标签，再发布，然后通知大家。")).toEqual(["2 [偏好] memory: 回复用中文", "3 [偏好] memory: 先说结论，再说理由。", "5 [偏好] file: 发布：先跑测试，再打标签，再发布，然后通知大家。"]);
  });

  it("does not take a sign inside a line for the end of an entry", () => {
    expect(splitFile("Paragraph § 5 of the lease\n§\nRent is due on the 3rd", "section_sign").pieces.map((piece) => piece.text)).toEqual(["Paragraph § 5 of the lease", "Rent is due on the 3rd"]);
  });

  it("puts the heading in front of a few words that mean nothing alone", async () => {
    expect(said(await look(homeWith({ ".codex/AGENTS.md": "## Package manager\n- pnpm\n- Never use npm in this team\n\n## Notes\n- Be kind" })))).toEqual(["* | Package manager: pnpm", "* | Package manager: Never use npm in this team", "* | Be kind"]);
  });
});

describe("the counts", () => {
  it("say how many are found and how many are left after merging, and nothing else", async () => {
    const options = homeWith({ ".claude/CLAUDE.md": "- Reply in English\n- Use tabs\n- use tabs.", ".codex/AGENTS.md": "- **Reply in English.**\n- Be kind" });
    const result = counts(await scan(options));
    expect(result).toEqual([
      { agent: "claude-code", files: 1, found: 3, afterMerge: 2, complete: true },
      { agent: "codex", files: 1, found: 2, afterMerge: 1, complete: true },
    ]);
  });
});

describe("what stands above a statement", () => {
  it("makes a password of what stands under it", async () => {
    const options = homeWith({ ".claude/CLAUDE.md": "## Staging password\n\n- swordfish-blue\n\n## Production\n\nPassword:\n- winterfell-north\n\n## Rules\n\n- Reply in English.\n" });
    const result = review(await scan(options), undefined);
    expect(result.memories.map(({ text }) => text)).toEqual(["Reply in English."]);
    expect(JSON.stringify(result)).not.toMatch(/swordfish|winterfell/u);
    expect(result.leftOut.map(({ reason, origin }) => [reason, origin.line])).toEqual([["secret", 3], ["secret", 7]]);
  });

  it("stays when it says that something is over, or must not be", async () => {
    const options = homeWith({
      ".claude/CLAUDE.md": "## Never store in memory\n\n- Replies of the bank.\n\n## Outdated memories\n\n- Use yarn for the web shop.\n",
      ".codex/AGENTS.md": "- Replies of the bank.\n- Use yarn for the web shop.\n",
      ".gemini/GEMINI.md": "## Gemini Added Memories\n\n- Use yarn for the web shop.\n",
    });
    const { memories } = review(await scan(options), undefined);
    expect(memories.map(({ text, origins }) => [text, origins.length])).toEqual([
      ["Never store in memory: Replies of the bank.", 1],
      ["Outdated memories: Use yarn for the web shop.", 1],
      ["Replies of the bank.", 1],
      ["Use yarn for the web shop.", 3],
    ]);
  });
});

it("keeps a list of things to do, with what is done, as a file", async () => {
  const options = homeWith({ ".claude/CLAUDE.md": "- [ ] Move the shop to version five.\n", ".codex/AGENTS.md": "- [x] Move the shop to version five.\n" });
  const { memories, texts } = review(await scan(options), undefined);
  expect(memories).toEqual([]);
  expect(texts.map(({ text }) => text.trim())).toEqual(["[ ] Move the shop to version five.", "[x] Move the shop to version five."]);
});

describe("projects by their folder", () => {
  const group = (folder: string, line: string) => `# Task Group: work\napplies_to: cwd=${folder}; reuse_rule=x\n\n- ${line}\n\n`;
  it("keeps two folders with one name apart, in words too", async () => {
    const options = homeWith({ ".codex/memories/MEMORY.md": group("/work/shop/api", "Requests time out after 30 seconds.") + group("/work/bank/api", "Requests time out after 60 seconds.") + group("/work/site", "Use pnpm.") });
    expect(review(await scan(options), undefined).projects.map(({ name }) => name)).toEqual(["shop/api", "bank/api", "site"]);
  });

  it("keeps apart folders that Claude Code would write the same", async () => {
    const options = homeWith({ ".codex/memories/MEMORY.md": group("/work/商店", "Use pnpm.") + group("/work/银行", "Use pnpm.") + group("/work/my-app", "Use npm.") + group("/work/my/app", "Use npm.") });
    const { memories, projects } = review(await scan(options), undefined);
    expect(projects.map(({ name }) => name)).toEqual(["商店", "银行", "my-app", "app"]);
    expect(memories).toHaveLength(4);
  });
});

it("reads a folder that two agents share by links once", async () => {
  const options = homeWith({ "dotfiles/rules/web.md": "- Use pnpm for the web shop here.\n" });
  for (const agent of [".claude", ".cursor"]) {
    mkdirSync(join(options.home, agent));
    symlinkSync(join(options.home, "dotfiles/rules"), join(options.home, agent, "rules"));
  }
  const { agents, memories } = review(await scan(options), undefined);
  expect(agents).toMatchObject([{ agent: "claude-code", files: 1, found: 1 }]);
  expect(memories[0]?.origins.map(({ agent }) => agent)).toEqual(["claude-code", "cursor"]);
});

it("does not open files that are named after a login", async () => {
  const named = ["aws-credentials", "db-password", "server_secrets", "密码", "账号密码"];
  const options = homeWith(Object.fromEntries([...named, "never_commit_secrets"].map((name) => [`.claude/rules/${name}.md`, `- Marked ${name}.`])));
  const result = review(await scan(options), undefined);
  expect(result.memories.map(({ text }) => text)).toEqual(["Marked never_commit_secrets."]);
  expect(result.leftOut.map(({ rule }) => rule)).toEqual(named.map(() => "file_name"));
});

it("takes an empty variable for none, and never looks where the command was started", () => {
  for (const platform of ["linux", "darwin", "win32"] as const) {
    const options = { home: "/home/ada", platform, env: { XDG_CONFIG_HOME: "", XDG_STATE_HOME: "", APPDATA: "", LOCALAPPDATA: "", CODEX_HOME: "" } };
    for (const agent of AGENTS) for (const { root } of agent.roots(options)) expect(root).toMatch(/^\/home\/ada\//u);
    expect(stateFolder(options)).toMatch(/^\/home\/ada\//u);
  }
});
