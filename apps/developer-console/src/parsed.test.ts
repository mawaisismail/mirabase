import assert from "node:assert/strict"
import { test } from "node:test"

import { translator, type Language } from "./i18n.ts"
import type { Modality, Parsed } from "./space-data.ts"
import { parsedSummary } from "./x/parsed.ts"

const summary = (parsed: Parsed | undefined, modality: Modality, language: Language = "en"): string =>
  parsedSummary(parsed, modality, translator(language), language)

test("parsedSummary: a plain text file says its passages and characters", () => {
  assert.equal(summary({ passages: 1, characters: 12_345 }, "text"), "1 passage, 12,345 characters")
})

test("parsedSummary: a recording says its length, speakers and passages", () => {
  const recording = { passages: 14, characters: 5200, duration_ms: 150_000, speakers: 2 }
  assert.equal(summary(recording, "audio"), "3 min transcribed, 2 speakers, 14 passages")
  assert.equal(summary({ ...recording, duration_ms: 4000 }, "audio"), "1 min transcribed, 2 speakers, 14 passages")
  assert.equal(summary({ passages: 14, characters: 5200, duration_ms: 150_000 }, "audio"), "3 min transcribed, 14 passages")
})

test("parsedSummary: a table says its sheets, rows and columns", () => {
  const table = { passages: 40, characters: 90_000, sheets: 2, rows: 1000, columns: 5 }
  assert.equal(summary(table, "table"), "2 sheets, 1,000 rows, 5 columns")
  assert.equal(summary({ passages: 1, characters: 0, sheets: 1 }, "table"), "1 sheet, 0 rows, 0 columns")
})

test("parsedSummary: a file with nothing parsed says nothing", () => {
  assert.equal(summary(undefined, "text"), "")
})

test("parsedSummary: words, numbers and separators are the language's", () => {
  const table = { passages: 40, characters: 90_000, sheets: 1, rows: 12_345, columns: 5 }
  assert.equal(summary(table, "table", "es"), "1 hoja, 12.345 filas, 5 columnas")
  assert.equal(summary(table, "table", "zh"), "1 个工作表，12,345 行，5 列")
})
