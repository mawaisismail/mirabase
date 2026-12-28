import { readFile, writeFile } from "node:fs/promises";

import { Mirabase } from "@mirabase/sdk/developer";

import { runReviewer, type CursorStore } from "./reviewer.ts";

const baseUrl = process.env.MIRABASE_API_URL;
const spaceId = process.env.MIRABASE_SPACE_ID;
if (!baseUrl || !spaceId || !process.env.MIRABASE_API_KEY) {
  throw new Error("Run setup first, then use the reviewer command it prints (see README.md).");
}
const reviewer = new Mirabase({ baseUrl, spaceId });

// The cursor lives in a local file. Stop this process, run the writer, start it again:
// the change made while it was down is reviewed once, and older ones are not replayed.
const cursorFile = new URL("./.reviewer-cursor", import.meta.url);
const store: CursorStore = {
  async load() {
    try {
      // The file names its Space first: a cursor from an earlier setup run belongs to a
      // different Space and is discarded instead of failing with 422.
      const [savedSpace, cursor] = (await readFile(cursorFile, "utf8")).trim().split("\n");
      return savedSpace === spaceId && cursor ? cursor : undefined;
    } catch {
      return undefined;
    }
  },
  async save(cursor) {
    await writeFile(cursorFile, `${spaceId}\n${cursor}\n`);
  },
};

const controller = new AbortController();
process.on("SIGINT", () => controller.abort());
console.log("Reviewer watching /drafts/plan.md. Ctrl-C stops it; the cursor is saved.");
await runReviewer(reviewer, { store, signal: controller.signal });
