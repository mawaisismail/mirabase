/** Cuts a file into pieces: one statement each, with the line it starts on and the heading it stands under. */
import type { Cut } from "./registry.js";

export interface Piece {
  readonly text: string;
  /** From 1. */
  readonly line: number;
  readonly lastLine: number;
  /** The nearest heading, or the sentence that introduces the list. */
  readonly heading?: string;
  /** Every heading above it, the outermost first. */
  readonly headings?: readonly string[];
  /** The sentence that introduces its list. "Never:" turns around everything below it. */
  readonly lead?: string;
  /** What Codex says the piece applies to: a folder. */
  readonly folder?: string;
  /** Not one statement by its form: a code block, a table, numbered steps, a longer paragraph. */
  readonly block?: true;
  /** Only names another file: `@other.md`, or a line of an index. */
  readonly points?: "import_line" | "index";
}

export interface Front {
  /** The lines the front matter takes. */
  readonly lines: number;
  readonly fields: Readonly<Record<string, string>>;
  /** The files a rule is for, when it is not for all: `*.py`. */
  readonly only: readonly string[];
}

/** What Cursor, Claude Code, Copilot, Windsurf and Kiro call it. */
const ONLY_FOR = /^(?:globs|paths|applyTo|fileMatchPattern):\s*(.*?)\s*$/iu;

/** The files a rule file says it is for. None when it is for all of them. */
function onlyFor(lines: readonly string[], fields: Readonly<Record<string, string>>): string[] {
  if (/^true$/iu.test(fields.alwaysapply ?? "") || /^always/iu.test(fields.trigger ?? fields.inclusion ?? "")) return [];
  const found = lines.flatMap((line, at) => {
    const value = ONLY_FOR.exec(line)?.[1];
    if (value === undefined) return [];
    if (value !== "") return value.replace(/^(["']?)\[?(.*?)\]?\1$/u, "$2").split(/,(?![^{]*\})/u);
    const below = lines.slice(at + 1);
    const end = below.findIndex((next) => !/^\s*-\s/u.test(next));
    return below.slice(0, end === -1 ? below.length : end).map((next) => next.replace(/^\s*-\s+/u, ""));
  });
  const patterns = found.map((value) => value.trim().replace(/^["']|["']$/gu, "").replace(/^(?:\.\/)?(?:\*\*\/)+(?=.)/u, "")).filter((value) => value !== "");
  return patterns.some((value) => /^\*+$/u.test(value)) ? [] : [...new Set(patterns)].sort();
}

/** The front matter at the top of a Markdown file, as flat fields. Nested ones are found by their own name (`type`). */
export function frontOf(lines: readonly string[]): Front {
  if (lines[0]?.replace(/^\uFEFF/u, "").trim() !== "---") return { lines: 0, fields: {}, only: [] };
  const closed = lines.findIndex((line, index) => index > 0 && /^(?:---|\.\.\.)\s*$/u.test(line));
  // Without the closing line it ends where the fields do.
  const end = closed === -1 ? lines.findIndex((line, index) => index > 0 && !/^(?:[a-z_][\w-]*:(?:\s|$)|\s+\S)/u.test(line)) : closed;
  if (end === -1) return { lines: lines.length, fields: {}, only: [] };
  const fields: Record<string, string> = {};
  for (const line of lines.slice(1, end)) {
    const match = /^\s*([A-Za-z_][\w-]*):\s*(.+?)\s*$/u.exec(line);
    if (match?.[1] !== undefined && match[2] !== undefined) fields[match[1].toLowerCase()] ??= match[2].replace(/^(["'])(.*)\1$/u, "$2");
  }
  return { lines: closed === -1 ? end : end + 1, fields, only: onlyFor(lines.slice(1, end), fields) };
}

/** Blanks out HTML comments without moving any line. */
function withoutComments(text: string): string {
  return text.replace(/<!--[\s\S]*?(?:-->|$)/gu, (comment) => comment.replace(/[^\n]/gu, ""));
}

export function splitFile(text: string, cut: Cut): { pieces: Piece[]; front: Front } {
  const front = frontOf(text.split("\n"));
  const lines = withoutComments(text)
    .split("\n")
    .map((line, index) => (index < front.lines ? "" : line.replace(/^\uFEFF/u, "")));
  if (cut === "one") return { pieces: whole(lines), front };
  if (cut === "section_sign") return { pieces: entries(lines, /^\s*§\s*$/u), front };
  if (cut === "goose") return { pieces: goose(lines), front };
  return { pieces: blocks(lines), front };
}

/** `lines[from..to)` as one piece, or nothing when they are blank. */
function piece(lines: readonly string[], from: number, to: number, more: Omit<Piece, "text" | "line" | "lastLine"> = {}): Piece[] {
  let start = from;
  let end = to;
  while (start < end && lines[start]?.trim() === "") start += 1;
  while (end > start && lines[end - 1]?.trim() === "") end -= 1;
  if (start === end) return [];
  return [{ text: lines.slice(start, end).join("\n").trim(), line: start + 1, lastLine: end, ...more }];
}

function whole(lines: readonly string[]): Piece[] {
  return piece(lines, 0, lines.length);
}

/** Entries that a line of its own keeps apart. Hermes also writes the sign inside a line; that one is part of the text. */
function entries(lines: readonly string[], separator: RegExp): Piece[] {
  const pieces: Piece[] = [];
  let from = 0;
  for (let index = 0; index <= lines.length; index += 1) {
    if (index < lines.length && !separator.test(lines[index] as string)) continue;
    pieces.push(...piece(lines, from, index));
    from = index + 1;
  }
  return pieces;
}

/** Goose writes `# tag tag`, the text, and a blank line. */
function goose(lines: readonly string[]): Piece[] {
  return entries(lines, /^\s*$/u).flatMap((entry) => {
    if (!entry.text.startsWith("#")) return [entry];
    const [tags = "", ...rest] = entry.text.split("\n");
    const text = rest.join("\n").trim();
    const heading = tags.replace(/^#+\s*/u, "").trim();
    return text === "" ? [] : [{ text, line: entry.line + 1, lastLine: entry.lastLine, ...(heading === "" ? {} : { heading }) }];
  });
}

const BULLET = /^[-*+•]\s+/u;
/** `1. Build`, `2)Test` or `3、发布`, but not `3.12`, `10.0.0.5` or `2.x`: those belong to the text. */
const STEP = /^\d{1,3}(?:[.](?!\d|x\b)|[)、])\s*/iu;
const FENCE = /^\s*(```+|~~~+)/u;
const HEADING = /^#{1,6}\s+(.*?)\s*#*\s*$/u;
const RULE = /^\s*(?:[-*_=]\s*){3,}$/u;
const IMPORT = /^@[^\s@]+(?:\.[\w-]+|\/[^\s]*)$/u;
/** `[testing.md](testing.md) - how tests are run`: a line that is about another file. */
const INDEX = /^\[[^\]]+\]\([^)\s]+\.(?:md|txt)\)(?:\s*[-–—:：].*)?$/iu;

/** A list file, block by block: top-level bullets, paragraphs, numbered steps, code and tables. */
function blocks(lines: readonly string[]): Piece[] {
  const pieces: Piece[] = [];
  let headings: readonly { readonly level: number; readonly text: string }[] = [];
  let lead: string | undefined;
  let folder: string | undefined;
  let codex = false;
  let index = 0;
  const about = () => {
    const above = lead ?? headings[headings.length - 1]?.text;
    return { ...(above === undefined ? {} : { heading: above }), ...(headings.length === 0 ? {} : { headings: headings.map(({ text }) => text) }), ...(lead === undefined ? {} : { lead }), ...(folder === undefined ? {} : { folder }) };
  };
  const line = (at: number): string => lines[at] ?? "";
  const blank = (at: number) => line(at).trim() === "";
  /** The end of a list entry: what is indented below it, or runs on without a blank line. */
  const entryEnd = (from: number): number => {
    let at = from + 1;
    for (;;) {
      if (at >= lines.length) return at;
      if (blank(at)) {
        let next = at;
        while (next < lines.length && blank(next)) next += 1;
        if (next >= lines.length || !/^(?:\t| {2,})/u.test(line(next))) return at;
        at = next;
      } else if (/^\s/u.test(line(at))) at += 1;
      else if (BULLET.test(line(at)) || STEP.test(line(at)) || HEADING.test(line(at)) || FENCE.test(line(at)) || RULE.test(line(at)) || IMPORT.test(line(at).trim())) return at;
      else at += 1;
    }
  };
  while (index < lines.length) {
    const current = line(index);
    if (current.trim() === "" || RULE.test(current)) {
      index += 1;
      continue;
    }
    const title = HEADING.exec(current);
    if (title !== null) {
      const level = current.search(/[^#]/u);
      headings = [...headings.filter((above) => above.level < level), ...(title[1] === undefined || title[1] === "" ? [] : [{ level, text: title[1] }])];
      lead = undefined;
      index += 1;
      if (/^#\s/u.test(current)) {
        // A new group of Codex: what the last one applied to is over.
        folder = undefined;
        codex = /^Task Group\b/iu.test(title[1] ?? "");
      }
      // Codex's own index of its sessions: file names and search words, no memories.
      if (codex && /^(?:rollout_summary_files|keywords)$/iu.test(title[1] ?? "")) while (index < lines.length && !HEADING.test(line(index))) index += 1;
      continue;
    }
    if (FENCE.test(current)) {
      lead = undefined;
      const fence = (FENCE.exec(current) as RegExpExecArray)[1] as string;
      let end = index + 1;
      while (end < lines.length && !line(end).trim().startsWith(fence)) end += 1;
      pieces.push(...piece(lines, index, Math.min(end + 1, lines.length), { ...about(), block: true }));
      index = end + 1;
      continue;
    }
    if (BULLET.test(current)) {
      const end = entryEnd(index);
      for (const found of piece(lines, index, end, about())) {
        const text = found.text.replace(BULLET, "").trim();
        if (text !== "") pieces.push({ ...found, text, ...pointsTo(text) });
      }
      index = end;
      continue;
    }
    // A sentence that introduces a list ends with that list.
    lead = undefined;
    if (STEP.test(current)) {
      // Numbered entries that follow each other are the steps of one thing.
      let end = entryEnd(index);
      let count = 1;
      for (;;) {
        let next = end;
        while (next < lines.length && blank(next)) next += 1;
        if (next >= lines.length || !STEP.test(line(next))) break;
        end = entryEnd(next);
        count += 1;
      }
      if (count > 1) pieces.push(...piece(lines, index, end, { ...about(), block: true }));
      else for (const found of piece(lines, index, end, about())) pieces.push({ ...found, text: found.text.replace(STEP, "").trim() });
      index = end;
      continue;
    }
    let end = index + 1;
    while (end < lines.length && !blank(end) && !BULLET.test(line(end)) && !STEP.test(line(end)) && !HEADING.test(line(end)) && !FENCE.test(line(end))) end += 1;
    const text = lines.slice(index, end).join("\n").trim();
    const applies = /^applies_to:.*?\bcwd\s*=\s*([^;\n]+)/imu.exec(text);
    if (/^(?:scope|applies_to):/imu.test(text)) {
      // The head of a Codex group. It says where the group applies, and is not a memory.
      folder = absolute(applies?.[1]);
    } else if (/[:：]$/u.test(text) && !text.includes("\n") && (BULLET.test(line(end)) || BULLET.test(line(nextFilled(lines, end))))) {
      lead = text.replace(/[:：]$/u, "");
    } else {
      const points = pointsTo(text);
      pieces.push(...piece(lines, index, end, { ...about(), ...points, ...(points.points === undefined && (current.trimStart().startsWith("|") || sentences(text) > 1) ? { block: true as const } : {}) }));
    }
    index = end;
  }
  return pieces;
}

function nextFilled(lines: readonly string[], from: number): number {
  let at = from;
  while (at < lines.length && lines[at]?.trim() === "") at += 1;
  return at;
}

function pointsTo(text: string): { points?: "import_line" | "index" } {
  if (IMPORT.test(text)) return { points: "import_line" };
  return INDEX.test(text) ? { points: "index" } : {};
}

/** One folder on this computer, or nothing: Codex also writes a family of folders or a workflow there. */
function absolute(value: string | undefined): string | undefined {
  const path = value?.trim().replace(/^[`"']|[`"']$/gu, "").replace(/[/\\]+$/u, "");
  return path !== undefined && /^(?:\/|[A-Za-z]:[\\/])[^*,\s]*$/u.test(path) ? path : undefined;
}

/** How many sentences a text holds. A full stop inside a word or number (`config.ts`, `2.5`) ends none. */
export function sentences(text: string): number {
  const plain = text.replace(/`[^`]*`/gu, "x").trim();
  if (plain === "") return 0;
  const ends = plain.match(/[。！？]|[.!?](?=\s+[\p{Lu}\p{Script=Han}])/gu)?.length ?? 0;
  return /[。！？]$/u.test(plain) ? ends : ends + 1;
}
