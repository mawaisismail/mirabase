import { Mirabase } from "@mirabase/sdk/developer";

import { DRAFT_PATH } from "./reviewer.ts";

const baseUrl = process.env.MIRABASE_API_URL;
const spaceId = process.env.MIRABASE_SPACE_ID;
if (!baseUrl || !spaceId || !process.env.MIRABASE_API_KEY) {
  throw new Error("Run setup first, then use the writer command it prints (see README.md).");
}
const writer = new Mirabase({ baseUrl, spaceId });

// Each run publishes the next version of the plan; the reviewer answers it in /reviews/plan.md.
const version = process.argv[2] ?? new Date().toISOString();
const draft = `# Launch plan\n\nVersion ${version}.\n\nTODO: pick a launch date.\n`;
const written = await writer.files.write(DRAFT_PATH, draft, { contentType: "text/markdown" });
console.log(`Wrote ${DRAFT_PATH} version ${written.version_id}.`);
