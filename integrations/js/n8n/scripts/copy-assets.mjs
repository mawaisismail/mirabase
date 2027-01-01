#!/usr/bin/env node
// Copies each node's icon next to its compiled file: n8n loads `file:mirabase.svg` relative to the node in dist/.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const file of ["nodes/Mirabase/mirabase.svg", "nodes/MirabaseTrigger/mirabase.svg", "credentials/mirabase.svg"]) {
  mkdirSync(dirname(join(root, "dist", file)), { recursive: true });
  copyFileSync(join(root, file), join(root, "dist", file));
}
