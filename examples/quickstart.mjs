// The quickstart.sh walkthrough with the TypeScript SDK. From the repository root:
//   npm install --prefix examples --no-save --no-package-lock @mirabase/sdk   # the published SDK, once
//   eval "$(docker compose -f compose.quickstart.yml exec -T engine node dist/starter/main.js env)" && node examples/quickstart.mjs
// When the published package is not installed, it uses the SDK built from this checkout
// (pnpm install && pnpm --filter @mirabase/sdk build).
const { Mirabase, MirabaseError } = await import("@mirabase/sdk").catch((error) => {
  if (error?.code !== "ERR_MODULE_NOT_FOUND") throw error;
  return import("../sdk/dist/index.js").catch(() => {
    console.error("No Mirabase SDK here: run 'npm install --prefix examples --no-save --no-package-lock @mirabase/sdk' first (examples/README.md)");
    process.exit(1);
  });
});

const mb = new Mirabase({ baseUrl: process.env.MIRABASE_API_URL });
const path = "/notes/launch-ts.md";

const v1 = await mb.files.write(path, "The launch is on March 14.\nTina owns the checklist.\n", { contentType: "text/markdown" });
const file = await mb.files.read(path);
console.log("ETag:", file.etag);
const v2 = await mb.files.edit(path, { old_text: "March 14", new_text: "March 21" }, { ifMatch: file.etag });
const versions = await mb.files.versions(path).take(2);
console.log("versions (newest first):", versions.map((version) => version.id));

const diff = await mb.versions.diff(v1.entry.id, v1.version_id, { to: v2.version_id });
console.log(diff.unified_diff);
const reverted = await mb.files.revert(path, v1.version_id);
console.log("reverted to a new version:", reverted.latest_version_id);

// Review the agent's changes on a branch before merging them into main.
const branch = await mb.branches.create({ name: `agent/checklist-${crypto.randomUUID()}` });
const draft = await mb.files.write("/notes/checklist-ts.md", "- [ ] Freeze the API\n- [ ] Publish the SDK\n", {
  branch: branch.id,
  contentType: "text/markdown",
});
console.log("branch write:", draft.path, "changed:", draft.changed);
const checkpoint = await mb.branches.checkpoints.create(branch.id, "draft-1");
console.log("checkpoint:", checkpoint.name, checkpoint.id);
for await (const item of mb.branches.diff(branch.id)) {
  console.log(item.change, item.path);
}
const merge = await mb.branches.merge(branch.id, { message: "Add the launch checklist", on_conflict: "abort" });
console.log("merge:", merge.state, "updated paths:", merge.merged);

// Indexing is asynchronous. Wait for the reverted version to appear in search.
await mb.processing.wait(reverted.latest_version_id, { until: "searchable" });
const hits = await mb.search("who owns the checklist?");
console.log("search hits:", hits.slice(0, 3).map(({ path, version_id }) => ({ path, version_id })));

try {
  const { status, answer, citations } = await mb.answer("When is the launch, and who owns the checklist?");
  console.log(status, answer);
  for (const citation of citations) console.log("source:", citation.path, citation.version_id);
} catch (error) {
  if (!(error instanceof MirabaseError) || error.code !== "answer_not_configured") throw error;
  console.log(error.code);
}
