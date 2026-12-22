// Offline preview of a Timneh handoff: one approved sentence becomes one Mirabase file write.
// No Timneh account, Mirabase server, model key or network call: the notes live in memory (fixtures.mjs).
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { controlNote, selectedNote } from "./fixtures.mjs";

// Where the approved sentence would go: one project Space and one decision file.
export const destination = Object.freeze({
  space_id: "example-quokka-project",
  path: "/decisions/quokka.md",
});

// A note's text can hold several sentences. Only the one the owner selects leaves the node.
export function selectSentence(text, index = 0) {
  const sentences = text
    .split(/(?<=[.!?])\s+/u)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  if (!Number.isInteger(index) || index < 0 || index >= sentences.length) {
    throw new RangeError(`sentence ${index} is not in the entry (it has ${sentences.length})`);
  }
  return sentences[index];
}

// Stands in for TimnehNode.getEntry(id). Reads return copies, so a caller cannot change the fixture by accident.
export function memoryNode(notes) {
  const entries = new Map(notes.map((note) => [note.entry.id, structuredClone(note)]));
  const reads = [];
  return {
    reads,
    async getEntry(id) {
      reads.push(id);
      const note = entries.get(id);
      if (note === undefined) throw new Error(`no entry ${id}`);
      return structuredClone(note);
    },
    // What editing the note on a real node does: the next getEntry returns a new version.
    replace(id, note) {
      entries.set(id, structuredClone(note));
    },
  };
}

// The review step: what the owner sees before deciding. The entry ID, node, profiles, metadata and earlier
// versions stay on the node.
export async function previewEntry({ node, entryId, sentence = 0, to = destination }) {
  const { entry } = await node.getEntry(entryId);
  if (entry.status !== "active") {
    return { status: entry.status, version: entry.version, skipped: "inactive" };
  }
  return {
    status: entry.status,
    version: entry.version,
    sentence: selectSentence(entry.text, sentence),
    space_id: to.space_id,
    path: to.path,
  };
}

// The consent step. Cancel builds nothing. Approve re-reads the entry and stops if it is no longer active or
// changed since the preview; otherwise it builds the arguments of a first mira.files.write.
export async function decide({ node, entryId, preview, decision }) {
  if (decision === "cancel") return { decision, write: null };
  if (decision !== "approve") throw new Error(`unknown decision ${decision}`);
  if (preview.skipped !== undefined) return { decision: "skip", reason: preview.skipped, write: null };
  const { entry } = await node.getEntry(entryId);
  if (entry.status !== "active") return { decision: "skip", reason: "inactive", write: null };
  if (entry.version !== preview.version) return { decision: "skip", reason: "changed", write: null };
  return {
    decision,
    write: {
      space_id: preview.space_id,
      path: preview.path,
      content: `${preview.sentence}\n`,
      create_only: true,
    },
  };
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const node = memoryNode([selectedNote, controlNote]);
  const entryId = selectedNote.entry.id;
  const preview = await previewEntry({ node, entryId });

  console.log("Timneh entry preview (synthetic, in memory)");
  console.log(`  selected sentence: ${preview.sentence}`);
  console.log(`  destination: ${preview.space_id} ${preview.path}`);
  console.log(`  entry version: ${preview.version}`);

  for (const decision of ["cancel", "approve"]) {
    const result = await decide({ node, entryId, preview, decision });
    console.log(`\n${decision}`);
    if (result.write === null) {
      console.log("  no write request");
    } else {
      const write = JSON.stringify(result.write, null, 2)
        .split("\n")
        .map((line) => `  ${line}`)
        .join("\n");
      console.log(`  mira.files.write\n${write}`);
    }
  }
}
