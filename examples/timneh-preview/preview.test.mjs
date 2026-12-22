// No network, no engine, no key: both notes are synthetic and live in memory.
import assert from "node:assert/strict";
import { test } from "node:test";
import { controlNote, selectedNote } from "./fixtures.mjs";
import { decide, memoryNode, previewEntry } from "./preview.mjs";

const entryId = selectedNote.entry.id;

async function previewOf(notes = [selectedNote, controlNote]) {
  const node = memoryNode(notes);
  return { node, preview: await previewEntry({ node, entryId }) };
}

test("previews one sentence and the destination, and nothing else", async () => {
  const { preview } = await previewOf();

  assert.deepEqual(preview, {
    status: "active",
    version: 4,
    sentence: "Quokka ships on Monday.",
    space_id: "example-quokka-project",
    path: "/decisions/quokka.md",
  });
});

test("approval builds the first mira.files.write arguments", async () => {
  const { node, preview } = await previewOf();

  const result = await decide({ node, entryId, preview, decision: "approve" });

  assert.deepEqual(result, {
    decision: "approve",
    write: {
      space_id: "example-quokka-project",
      path: "/decisions/quokka.md",
      content: "Quokka ships on Monday.\n",
      create_only: true,
    },
  });
});

test("cancellation builds no write request and reads nothing more", async () => {
  const { node, preview } = await previewOf();
  const readsAfterPreview = node.reads.length;

  const result = await decide({ node, entryId, preview, decision: "cancel" });

  assert.deepEqual(result, { decision: "cancel", write: null });
  assert.equal(node.reads.length, readsAfterPreview);
});

test("skips an entry whose version changed since the preview", async () => {
  const { node, preview } = await previewOf();
  node.replace(entryId, {
    ...selectedNote,
    entry: { ...selectedNote.entry, version: selectedNote.entry.version + 1, text: "Quokka ships on Tuesday." },
  });

  const result = await decide({ node, entryId, preview, decision: "approve" });

  assert.deepEqual(result, { decision: "skip", reason: "changed", write: null });
});

test("skips an entry archived after the preview, at the same version", async () => {
  const { node, preview } = await previewOf();
  node.replace(entryId, { ...selectedNote, entry: { ...selectedNote.entry, status: "archived" } });

  const result = await decide({ node, entryId, preview, decision: "approve" });

  assert.deepEqual(result, { decision: "skip", reason: "inactive", write: null });
});

test("skips an archived entry", async () => {
  const archived = { ...selectedNote, entry: { ...selectedNote.entry, status: "archived" } };
  const { node, preview } = await previewOf([archived, controlNote]);

  assert.deepEqual(preview, { status: "archived", version: 4, skipped: "inactive" });
  assert.deepEqual(await decide({ node, entryId, preview, decision: "approve" }), {
    decision: "skip",
    reason: "inactive",
    write: null,
  });
});

test("private metadata, the previous date and the control note stay on the node", async () => {
  const { node, preview } = await previewOf();
  const approved = await decide({ node, entryId, preview, decision: "approve" });
  const output = JSON.stringify([preview, approved]);

  const kept = [
    entryId,
    selectedNote.entry.node,
    ...selectedNote.entry.profiles,
    "Quokka launch",
    "PRIVATE-QUOKKA-7F3",
    "2026-12-21",
    "Friday",
    "2026-12-18",
    "Tuesday",
    controlNote.entry.id,
    "CONTROL-QUOKKA-9Z1",
    "Sunday",
    "control note",
  ];
  for (const text of kept) assert.ok(!output.includes(text), `${text} must stay out of the output`);
  assert.deepEqual(node.reads, [entryId, entryId], "the control note is never read");
});
