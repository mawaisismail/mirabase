import { PermanentProcessingError } from "./permanent.js"
import type { FilePayload } from "./document.js"

// Byte gate for files of the text modality: decides whether the bytes are text and which encoding decodes them.
//
// The two mistakes cost differently. Taking text for binary only rejects it on the spot, visibly. Decoding with the
// wrong encoding chunks, embeds and publishes garbage that competes in retrieval and leaves no trace. So several
// encodings are tried and the file is rejected explicitly when none fits; it is never decoded leniently with U+FFFD.

export function startsWithBytes(bytes: Uint8Array, magic: readonly number[]): boolean {
  return magic.every((byte, index) => bytes[index] === byte)
}

// classifyFile falls back to "text", so anything unrecognized (.docx, .zip, an image with the wrong extension) would be
// decoded as plain text and indexed as garbage. Common binary headers are recognized first and rejected explicitly.
const BINARY_SIGNATURES: readonly { readonly magic: readonly number[]; readonly label: string }[] = [
  { magic: [0x50, 0x4b, 0x03, 0x04], label: "a zip container (docx/xlsx/pptx/zip)" },
  { magic: [0x25, 0x50, 0x44, 0x46], label: "a PDF" },
  { magic: [0x89, 0x50, 0x4e, 0x47], label: "a PNG image" },
  { magic: [0xff, 0xd8, 0xff], label: "a JPEG image" },
  { magic: [0x47, 0x49, 0x46, 0x38], label: "a GIF image" },
  { magic: [0x52, 0x49, 0x46, 0x46], label: "a RIFF container (wav/webp/avi)" },
  { magic: [0x4f, 0x67, 0x67, 0x53], label: "Ogg media" },
  { magic: [0x1f, 0x8b], label: "a gzip archive" },
  { magic: [0x37, 0x7a, 0xbc, 0xaf], label: "a 7z archive" },
  { magic: [0x52, 0x61, 0x72, 0x21], label: "a RAR archive" },
  { magic: [0x7f, 0x45, 0x4c, 0x46], label: "an ELF executable" },
  { magic: [0xd0, 0xcf, 0x11, 0xe0], label: "a legacy Office document (doc/xls/ppt)" },
  { magic: [0x1a, 0x45, 0xdf, 0xa3], label: "Matroska/WebM media" },
]

const NUL_SCAN_BYTES = 8192

// UTF-16/32 text contains NUL bytes by nature, so a NUL check alone would reject real text. With a BOM the matching
// encoding is used; without one the bytes cannot be told apart reliably and are rejected, with an error that names
// encoding as the possible cause.
// Only encodings TextDecoder supports are listed (the WHATWG set has no UTF-32; "utf-32le" throws RangeError). A UTF-32
// BOM is detected separately to give an actionable error.
const TEXT_BOMS: readonly { readonly magic: readonly number[]; readonly encoding: string }[] = [
  { magic: [0xef, 0xbb, 0xbf], encoding: "utf-8" },
  { magic: [0xff, 0xfe, 0x00, 0x00], encoding: "" },
  { magic: [0x00, 0x00, 0xfe, 0xff], encoding: "" },
  { magic: [0xfe, 0xff], encoding: "utf-16be" },
  { magic: [0xff, 0xfe], encoding: "utf-16le" },
]

function detectTextBom(bytes: Uint8Array): { readonly encoding: string } | undefined {
  const bom = TEXT_BOMS.find((candidate) => startsWithBytes(bytes, candidate.magic))
  return bom === undefined ? undefined : { encoding: bom.encoding }
}

export function detectBinarySignature(bytes: Uint8Array): string | undefined {
  for (const { magic, label } of BINARY_SIGNATURES) {
    if (startsWithBytes(bytes, magic)) return label
  }
  const scanned = bytes.subarray(0, NUL_SCAN_BYTES)
  if (!scanned.includes(0)) return undefined
  return "binary content, or UTF-16/UTF-32 text without a BOM (it contains NUL bytes, so the two cannot be told apart reliably; save it as UTF-8 or add a BOM)"
}

type ByteRange = readonly [number, number]

/** A block of the common range: the lead byte falls in `lead` and the second byte in one of `trail`. */
type CoreBlock = { readonly lead: ByteRange; readonly trail: readonly ByteRange[] }

type SniffCandidate = {
  readonly label: string
  /**
   * Double-byte ranges of this encoding's common range. Several encodings often decode the same bytes (GBK bytes almost
   * always decode as some Big5 characters), and the share of hits in the common range tells them apart: text that
   * really is in this encoding falls almost entirely in it, while a forced decode scatters into rare ranges.
   * Every multi-byte candidate must have one: a candidate without it would score 100% and win any text it can decode.
   */
  readonly core?: readonly CoreBlock[]
  /**
   * High bytes that are single-byte characters in this encoding (half-width katakana in Shift_JIS) and do not consume
   * the next byte.
   */
  readonly singleHigh?: ByteRange
  /**
   * A single-byte encoding decodes almost any bytes, so it needs a separate gate: non-ASCII characters do not come in
   * long runs.
   */
  readonly singleByte?: true
  /**
   * On a tied score this candidate wins when the text has Korean-style spaces between words. See SNIFF_CANDIDATES: the
   * EUC-KR Hangul syllable range lies entirely inside the GBK level-1 hanzi range, so bytes alone cannot tell them
   * apart.
   */
  readonly winsSpacedTie?: true
  /**
   * On a tied score this candidate wins when the high bytes sit in the text as Western European letters and marks do.
   * See looksLatinScript.
   */
  readonly winsLatinTie?: true
}

const TRAIL_A1_FE: readonly ByteRange[] = [[0xa1, 0xfe]]
const SJIS_TRAIL: readonly ByteRange[] = [[0x40, 0x7e], [0x80, 0xfc]]

// Order is priority: on a tied score the earlier candidate wins. Simplified Chinese comes first because the main source
// of such files is GBK text exported on Windows.
//
// The common range of each candidate lists the bytes the language really uses:
// - GBK: A1-A3 (punctuation, full-width symbols, letters and digits), A6-A9 (Greek/Cyrillic letters, pinyin, box
//   drawing), B0-F7 (level-1 and level-2 hanzi). The kana rows A4/A5 are excluded: they are byte-identical to the
//   EUC-JP kana rows, and counting them would let GBK tie with and win every EUC-JP text.
// - Big5: A1-C6 (symbols and frequent characters; less frequent ones start at C9).
// - Shift_JIS: 81-84 (symbols, full-width letters, hiragana/katakana) and 88-9F (level-1 kanji); A1-DF are single-byte
//   half-width katakana, which do not consume the next byte and are not counted.
// - EUC-JP: A1-A8 (symbols, kana, Greek/Cyrillic, box drawing) and B0-CF (level-1 kanji).
// - EUC-KR: A1-A4 (symbols, full-width, jamo) and B0-C8 (Hangul syllables).
//
// Bytes still cannot separate EUC-KR from GBK: the Hangul syllable range B0-C8 lies inside the GBK level-1 hanzi range,
// so pure Korean scores 100% in both. Writing habit separates them: Korean puts spaces between words, Chinese does not.
// EUC-KR therefore comes later and wins only a tie on text with Korean-style word spacing. A short Korean passage
// without spaces is still decoded as gbk; the downgrade note records the sniffed encoding.
//
// windows-1252 has the same problem: a high byte before an ASCII letter can be a common character of Shift_JIS
// (`’t` is 稚) or Big5, so English text whose only high bytes are apostrophes scores 100% there too. windows-1252 wins
// that tie when the high bytes are placed as in Latin-script text.
const SNIFF_CANDIDATES: readonly SniffCandidate[] = [
  {
    label: "gbk",
    core: [
      { lead: [0xa1, 0xa3], trail: TRAIL_A1_FE },
      { lead: [0xa6, 0xa9], trail: TRAIL_A1_FE },
      { lead: [0xb0, 0xf7], trail: TRAIL_A1_FE },
    ],
  },
  { label: "big5", core: [{ lead: [0xa1, 0xc6], trail: [[0x40, 0x7e], [0xa1, 0xfe]] }] },
  {
    label: "shift_jis",
    core: [
      { lead: [0x81, 0x84], trail: SJIS_TRAIL },
      { lead: [0x88, 0x9f], trail: SJIS_TRAIL },
    ],
    singleHigh: [0xa1, 0xdf],
  },
  {
    label: "euc-jp",
    core: [
      { lead: [0xa1, 0xa8], trail: TRAIL_A1_FE },
      { lead: [0xb0, 0xcf], trail: TRAIL_A1_FE },
    ],
  },
  {
    label: "euc-kr",
    core: [
      { lead: [0xa1, 0xa4], trail: TRAIL_A1_FE },
      { lead: [0xb0, 0xc8], trail: TRAIL_A1_FE },
    ],
    winsSpacedTie: true,
  },
  { label: "windows-1252", singleByte: true, winsLatinTie: true },
]

// Scoring scans only the first 64KB: sniffing is statistical and more bytes do not change the result.
const SCORE_SCAN_BYTES = 64 * 1024
// Real Western European text has only scattered accented letters, while mis-decoded CJK is runs of high bytes. No
// Latin-script word has a longer run of accented letters than this, which gates the single-byte encodings.
const MAX_NON_ASCII_RUN = 4
// Above this share of control or private-use code points the guess is wrong.
const MAX_IMPLAUSIBLE_RATIO = 0.01
// Korean-style word spacing: at least this many runs of non-ASCII text, with spaces in more than half of the gaps
// between adjacent runs.
const MIN_SPACED_RUNS = 3
const MIN_SPACED_GAP_RATIO = 0.5
// Latin-script text: at least this share of the runs of high bytes sit where a Western letter or mark does.
const MIN_LATIN_RUN_RATIO = 0.9
const RIGHT_SINGLE_QUOTE = 0x92
const CAPITAL_OE = 0x8c
const SMALL_OE = 0x9c

function inRange(value: number, [low, high]: ByteRange): boolean {
  return value >= low && value <= high
}

function coreSequenceRatio(bytes: Uint8Array, candidate: SniffCandidate): number {
  const core = candidate.core ?? []
  let total = 0
  let inCore = 0
  const limit = Math.min(bytes.length, SCORE_SCAN_BYTES)
  for (let index = 0; index < limit; index += 1) {
    const lead = bytes[index]
    if (lead === undefined || lead < 0x81) continue
    if (candidate.singleHigh !== undefined && inRange(lead, candidate.singleHigh)) {
      total += 1
      continue
    }
    const trail = bytes[index + 1]
    index += 1
    if (trail === undefined) break
    total += 1
    if (core.some((block) => inRange(lead, block.lead) && block.trail.some((range) => inRange(trail, range)))) {
      inCore += 1
    }
  }
  // Without double-byte sequences (ASCII plus a few high bytes) no judgment is made; other gates decide.
  return total === 0 ? 1 : inCore / total
}

/**
 * Whether the text has Korean-style word spacing: treating each run of high bytes as one piece of text, the share of
 * ASCII gaps between adjacent runs that contain a space. Chinese text runs on within a sentence (full-width punctuation
 * is high bytes too), while Korean has a space every two or three syllables.
 */
function looksWordSpaced(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, SCORE_SCAN_BYTES)
  let runs = 0
  let gaps = 0
  let spacedGaps = 0
  let inRun = false
  let gapHasSpace = false
  for (let index = 0; index < limit; index += 1) {
    const byte = bytes[index] ?? 0
    if (byte >= 0x80) {
      if (!inRun) {
        if (runs > 0) {
          gaps += 1
          if (gapHasSpace) spacedGaps += 1
        }
        runs += 1
        inRun = true
        gapHasSpace = false
      }
    } else {
      inRun = false
      if (byte === 0x20) gapHasSpace = true
    }
  }
  return runs >= MIN_SPACED_RUNS && gaps > 0 && spacedGaps / gaps >= MIN_SPACED_GAP_RATIO
}

function isAsciiLetter(byte: number | undefined): boolean {
  return byte !== undefined && ((byte >= 0x41 && byte <= 0x5a) || (byte >= 0x61 && byte <= 0x7a))
}

/** An accented or other non-ASCII letter of windows-1252: 0xC0 and up, and `Œ` and `œ`. */
function isWesternLetter(byte: number | undefined): boolean {
  return byte !== undefined && (byte >= 0xc0 || byte === CAPITAL_OE || byte === SMALL_OE)
}

/**
 * Whether the high bytes sit as in Latin-script text: one alone (or an apostrophe and an accented letter, `d’âge`),
 * either inside a word (`don’t`) or before a word (`•item`, `¿Como`). High bytes one ASCII byte apart do not count:
 * they are double-byte characters in a row (`テスト` in Shift_JIS). The limit of the rule: a lone double-byte character
 * whose second byte is an ASCII letter can look the same, so the Shift_JIS text `3年B組` is read as windows-1252 on a tie.
 */
function looksLatinScript(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, SCORE_SCAN_BYTES)
  let runs = 0
  let latinRuns = 0
  let index = 0
  while (index < limit) {
    if ((bytes[index] ?? 0) < 0x80) {
      index += 1
      continue
    }
    const start = index
    while (index < limit && (bytes[index] ?? 0) >= 0x80) index += 1
    runs += 1
    const length = index - start
    const alone = (bytes[start - 2] ?? 0) < 0x80 && (bytes[index + 1] ?? 0) < 0x80
    // 0x92 also starts common Shift_JIS kanji (`中` is 92 86), so only a letter may follow the apostrophe.
    const elided = length === 2 && bytes[start] === RIGHT_SINGLE_QUOTE && isWesternLetter(bytes[start + 1])
    if (!alone || (length !== 1 && !elided)) continue
    if (isAsciiLetter(bytes[index]) && (isAsciiLetter(bytes[start - 1]) || isAsciiLetter(bytes[index + 1]))) latinRuns += 1
  }
  return runs > 0 && latinRuns / runs >= MIN_LATIN_RUN_RATIO
}

function maxNonAsciiRun(bytes: Uint8Array): number {
  let best = 0
  let run = 0
  const limit = Math.min(bytes.length, SCORE_SCAN_BYTES)
  for (let index = 0; index < limit; index += 1) {
    const byte = bytes[index]
    if (byte !== undefined && byte >= 0x80) {
      run += 1
      if (run > best) best = run
    } else {
      run = 0
    }
  }
  return best
}

function implausibleRatio(text: string): number {
  let total = 0
  let bad = 0
  for (const char of text) {
    total += 1
    const code = char.codePointAt(0)
    if (code === undefined) continue
    const isAllowedWhitespace = code === 0x09 || code === 0x0a || code === 0x0c || code === 0x0d
    if (code === 0xfffd) bad += 1
    else if (code < 0x20 && !isAllowedWhitespace) bad += 1
    // C1 control range. windows-1252 maps most of 0x80-0x9F to printable characters; only 81/8D/8F/90/9D are undefined
    // and fall through to C1 per WHATWG. Decoding to C1 therefore means the bytes are not Western European text.
    else if (code === 0x7f || (code >= 0x80 && code <= 0x9f)) bad += 1
    else if (code >= 0xe000 && code <= 0xf8ff) bad += 1
  }
  return total === 0 ? 0 : bad / total
}

function decodeFatal(bytes: Uint8Array, label: string): string | undefined {
  try {
    // An unknown label throws RangeError in the constructor and invalid bytes throw TypeError in decode; both mean this
    // candidate failed.
    return new TextDecoder(label, { fatal: true }).decode(bytes)
  } catch {
    return undefined
  }
}

/** A charset in the mime type is a declaration, not a guess, and takes precedence over sniffing. */
function charsetFromMime(mime: string): string | undefined {
  const match = /;\s*charset\s*=\s*"?([^";]+)"?/i.exec(mime)
  const label = match?.[1]?.trim().toLowerCase()
  return label === undefined || label === "" ? undefined : label
}

export type DecodedText = {
  readonly text: string
  readonly encoding: string
  /** How the encoding was determined: BOM, strict UTF-8 decode, mime declaration, or sniffing. */
  readonly source: "bom" | "utf-8" | "declared" | "sniffed"
  /**
   * Downgrade notes. Empty when UTF-8 decodes directly; filled only when sniffing decided, and then they name the
   * encoding used.
   */
  readonly notes: readonly string[]
}

/**
 * Decodes bytes to text. The order matters:
 *
 * 1. BOM: decode as declared; the NUL bytes of UTF-16 must not be taken for binary.
 * 2. Binary signatures: must come before the UTF-8 attempt, because a header of low bytes such as `50 4b 03 04` (docx)
 *    is valid UTF-8 and a zip would get through.
 * 3. Strict UTF-8: the common case; no downgrade note.
 * 4. The charset declared in the mime type: a declaration, so it precedes sniffing.
 * 5. Candidate encodings, tried and scored: this result always leaves a note.
 * 6. Nothing fits: reject explicitly with the real reason of each step; never decode leniently with U+FFFD.
 */
export function decodeTextBytes(file: FilePayload): DecodedText {
  const bom = detectTextBom(file.bytes)
  if (bom !== undefined) {
    if (bom.encoding === "") {
      throw new PermanentProcessingError(
        `unsupported file type: ${file.filename} is UTF-32 text, which the runtime decoder does not support; save it as UTF-8`,
      )
    }
    const text = decodeFatal(file.bytes, bom.encoding)
    if (text === undefined) {
      throw new PermanentProcessingError(
        `unsupported file type: ${file.filename} declares a ${bom.encoding} BOM, but its bytes are not valid in that encoding; fix the file or save it as UTF-8`,
      )
    }
    return { text, encoding: bom.encoding, source: "bom", notes: [] }
  }

  const binary = detectBinarySignature(file.bytes)
  if (binary !== undefined) {
    // A type recognized by byte signature does not change on a rerun, so the failure is permanent.
    throw new PermanentProcessingError(
      `unsupported file type: ${file.filename} looks like ${binary}, not text that can be indexed directly; ` +
        `supported inputs are plain text, web links, email (.eml), PDF and images (OCR); audio needs MIRABASE_WHISPER_CMD`,
    )
  }

  const utf8 = decodeFatal(file.bytes, "utf-8")
  if (utf8 !== undefined) return { text: utf8, encoding: "utf-8", source: "utf-8", notes: [] }

  const attempts: string[] = ["strict UTF-8 decoding failed (the bytes are not valid UTF-8)"]

  const declared = charsetFromMime(file.mime)
  if (declared !== undefined && declared !== "utf-8") {
    const text = decodeFatal(file.bytes, declared)
    if (text !== undefined) {
      return {
        text,
        encoding: declared,
        source: "declared",
        notes: [...attempts, `decoded with the charset declared by the MIME type instead (charset=${declared})`],
      }
    }
    attempts.push(`the MIME type declares charset=${declared}, but strict decoding with it failed too`)
  }

  let best: { readonly candidate: SniffCandidate; readonly text: string; readonly score: number } | undefined
  for (const candidate of SNIFF_CANDIDATES) {
    const text = decodeFatal(file.bytes, candidate.label)
    if (text === undefined) {
      attempts.push(`${candidate.label}: invalid bytes`)
      continue
    }
    if (candidate.singleByte === true && maxNonAsciiRun(file.bytes) > MAX_NON_ASCII_RUN) {
      attempts.push(`${candidate.label}: long runs of non-ASCII bytes, unlikely to be Western European text`)
      continue
    }
    const implausible = implausibleRatio(text)
    if (implausible > MAX_IMPLAUSIBLE_RATIO) {
      attempts.push(`${candidate.label}: decodes to ${(implausible * 100).toFixed(1)}% control or private-use code points`)
      continue
    }
    const score = candidate.core === undefined ? 1 : coreSequenceRatio(file.bytes, candidate)
    attempts.push(`${candidate.label}: decodes, ${(score * 100).toFixed(0)}% of characters in the common range`)
    const winsTie = score === best?.score &&
      ((candidate.winsSpacedTie === true && looksWordSpaced(file.bytes)) ||
        (candidate.winsLatinTie === true && looksLatinScript(file.bytes)))
    if (best === undefined || score > best.score || winsTie) best = { candidate, text, score }
  }

  if (best === undefined) {
    throw new PermanentProcessingError(
      `unsupported file type: ${file.filename} is not text in any known encoding; tried: ${attempts.join("; ")}; save it as UTF-8`,
    )
  }
  return {
    text: best.text,
    encoding: best.candidate.label,
    source: "sniffed",
    notes: [...attempts, `decoded as ${best.candidate.label} (sniffed, not declared)`],
  }
}

/**
 * For callers that need only the text. Use decodeTextBytes when the encoding used must be written to
 * documents.meta.downgrades.
 */
export function decodeTextFile(file: FilePayload): string {
  return decodeTextBytes(file).text
}
