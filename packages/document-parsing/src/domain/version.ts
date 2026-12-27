/**
 * The version of the built-in parser's output, read by the engine's processor registry
 * (`apps/mirabase-engine/src/processing/processor-registry.ts`): written into every normalize run and used as the
 * default parser version of the reprocess fingerprint (`processing/fingerprint.ts`).
 *
 * Bump it whenever the stored document text or its metadata changes for any input: text decoding and cleaning, page
 * joining, title rules, OCR and speech assembly, and the engine-side parse rules that build on them. The golden test
 * (`tests/parser-version.test.ts`) pins the output of a fixture together with it. Lineage used the literal "1" before
 * the registry and the reprocess fingerprint used "2"; this starts at "3" so neither is mistaken for it.
 *
 * "4": radical code points in the PDF text layer are folded to the unified ideographs, and a PDF metadata
 * title that is the file name of another format (`q4-review.html`) gives way to the first line.
 *
 * "5": HTML pages (files, mail, saved pages, e-book chapters) that leave out <html>, <head> or <body> keep their text.
 *
 * "6": PDFs are read with unpdf 3 (PDF.js 6.5), where a glyph with its own combining mark no longer splits a word and
 * a damaged page keeps the text above the damage, and e-mail with postal-mime 4, which reads recipients, repeated
 * fields, encoded forwards and charsets differently.
 *
 * "7": windows-1252 text whose only non-ASCII bytes are marks or letters next to ASCII letters (`don’t`, `¡Hola`) is no
 * longer decoded as Shift_JIS or Big5.
 */
export const PARSER_VERSION = "7"
