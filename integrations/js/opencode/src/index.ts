/**
 * Mirabase for OpenCode 2. OpenCode loads the default export, a plugin definition (`Plugin.define` returns its
 * argument unchanged, so the object is written out and `@opencode/plugin` stays a type-only dependency).
 */
import type { Plugin } from "@opencode/plugin";

import { setup } from "./hooks.js";

const mirabase = {
  id: "mirabase",
  setup: (ctx) => setup(ctx),
} satisfies Plugin.Plugin;

export default mirabase;
