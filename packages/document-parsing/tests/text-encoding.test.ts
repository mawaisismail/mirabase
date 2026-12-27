import { describe, expect, test } from "vitest"

import { decodeTextBytes, decodeTextFile, PermanentProcessingError } from "../src/index.js"
import type { FilePayload } from "../src/index.js"

function file(bytes: readonly number[], filename = "notes.txt", mime = "text/plain"): FilePayload {
  return { bytes: Uint8Array.from(bytes), filename, mime }
}

// GBK bytes of `微信聊天记录`.
const GBK_WECHAT = [0xce, 0xa2, 0xd0, 0xc5, 0xc1, 0xc4, 0xcc, 0xec, 0xbc, 0xc7, 0xc2, 0xbc]
// Big5 bytes of `測試中文`.
const BIG5_TRADITIONAL = [0xb4, 0xfa, 0xb8, 0xd5, 0xa4, 0xa4, 0xa4, 0xe5]
// Shift_JIS bytes of `日本語テスト`.
const SJIS_JAPANESE = [0x93, 0xfa, 0x96, 0x7b, 0x8c, 0xea, 0x83, 0x65, 0x83, 0x58, 0x83, 0x67]
// windows-1252 bytes of `café résumé`.
const LATIN1_FRENCH = [0x63, 0x61, 0x66, 0xe9, 0x20, 0x72, 0xe9, 0x73, 0x75, 0x6d, 0xe9]

describe("legacy encodings without a BOM are not silently stored as garbage", () => {
  test("GBK Chinese decodes as gbk to the original text, not to U+FFFD", () => {
    const decoded = decodeTextBytes(file(GBK_WECHAT))

    expect(decoded.text).toBe("微信聊天记录")
    expect(decoded.text).not.toContain("�")
    expect(decoded.encoding).toBe("gbk")
  })

  test("a sniffed encoding leaves a downgrade note naming the encoding used", () => {
    const decoded = decodeTextBytes(file(GBK_WECHAT))

    expect(decoded.source).toBe("sniffed")
    expect(decoded.notes.join("；")).toContain("decoded as gbk")
    expect(decoded.notes[0]).toContain("strict UTF-8 decoding failed")
  })

  test("Big5 traditional Chinese is not taken by the higher-priority gbk", () => {
    const decoded = decodeTextBytes(file(BIG5_TRADITIONAL))

    expect(decoded.text).toBe("測試中文")
    expect(decoded.encoding).toBe("big5")
  })

  test("Shift-JIS Japanese decodes correctly", () => {
    const decoded = decodeTextBytes(file(SJIS_JAPANESE))

    expect(decoded.text).toBe("日本語テスト")
    expect(decoded.encoding).toBe("shift_jis")
  })

  test("Western European text decodes as windows-1252 and is not taken by CJK candidates", () => {
    const decoded = decodeTextBytes(file(LATIN1_FRENCH))

    expect(decoded.text).toBe("café résumé")
    expect(decoded.encoding).toBe("windows-1252")
  })

  // Each of these bytes followed by an ASCII letter is also a common Shift_JIS or Big5 character.
  test.each([
    ["an English apostrophe", "We don’t ship on Fridays. It’s the team’s rule.", { "’": 0x92 }],
    ["a French apostrophe", "C’est la vie, d’accord", { "’": 0x92 }],
    ["an apostrophe before an accented letter", "un fait d’âge", { "’": 0x92, "â": 0xe2 }],
    ["a French ligature", "a nice cœur", { "œ": 0x9c }],
    ["a bullet", "•first item\n•second item", { "•": 0x95 }],
    ["Spanish opening marks", "¡Hola! ¿Como estas?", { "¡": 0xa1, "¿": 0xbf }],
    ["a German capital umlaut", "Die Änderung gilt ab heute", { "Ä": 0xc4 }],
  ] as const)("windows-1252 text with %s is not decoded as Shift_JIS or Big5", (_, text, high) => {
    const table: Readonly<Record<string, number>> = high
    const decoded = decodeTextBytes(file([...text].map((char) => table[char] ?? char.charCodeAt(0))))

    expect(decoded.text).toBe(text)
    expect(decoded.encoding).toBe("windows-1252")
  })

  test("short CJK text next to ASCII is not taken by windows-1252", () => {
    // Shift_JIS bytes of `テスト`, `Tシャツ`, `100円 OK` and `カ is a kana`; Big5 bytes of `A型 blood`.
    expect(decodeTextFile(file([0x83, 0x65, 0x83, 0x58, 0x83, 0x67]))).toBe("テスト")
    expect(decodeTextFile(file([0x54, 0x83, 0x56, 0x83, 0x83, 0x83, 0x63]))).toBe("Tシャツ")
    expect(decodeTextFile(file([0x31, 0x30, 0x30, 0x89, 0x7e, 0x20, 0x4f, 0x4b]))).toBe("100円 OK")
    expect(decodeTextFile(file([0x83, 0x4a, ...Buffer.from(" is a kana")]))).toBe("カ is a kana")
    expect(decodeTextFile(file([0x41, 0xab, 0xac, ...Buffer.from(" blood")]))).toBe("A型 blood")
  })

  test("a Shift_JIS kanji that starts with the byte of an apostrophe is not taken by windows-1252", () => {
    // `中` is 92 86, and 0x92 alone is `’` in windows-1252.
    for (const [bytes, text] of [
      [[0x92, 0x86, ...Buffer.from("test")], "中test"],
      [[0x78, 0x92, 0x86, 0x79], "x中y"],
    ] as const) {
      const decoded = decodeTextBytes(file([...bytes]))
      expect(decoded.text).toBe(text)
      expect(decoded.encoding).toBe("shift_jis")
    }
  })

  test("GBK with full-width punctuation still decodes as gbk", () => {
    // GBK bytes of `会议纪要：明天下午三点开会，请准时参加。`.
    const meeting = [
      0xbb, 0xe1, 0xd2, 0xe9, 0xbc, 0xcd, 0xd2, 0xaa, 0xa3, 0xba, 0xc3, 0xf7, 0xcc, 0xec, 0xcf, 0xc2, 0xce, 0xe7,
      0xc8, 0xfd, 0xb5, 0xe3, 0xbf, 0xaa, 0xbb, 0xe1, 0xa3, 0xac, 0xc7, 0xeb, 0xd7, 0xbc, 0xca, 0xb1, 0xb2, 0xce,
      0xbc, 0xd3, 0xa1, 0xa3,
    ]
    // GBK bytes of `你好，世界。今天天气很好！`.
    const greeting = [
      0xc4, 0xe3, 0xba, 0xc3, 0xa3, 0xac, 0xca, 0xc0, 0xbd, 0xe7, 0xa1, 0xa3, 0xbd, 0xf1, 0xcc, 0xec, 0xcc, 0xec,
      0xc6, 0xf8, 0xba, 0xdc, 0xba, 0xc3, 0xa3, 0xa1,
    ]

    const first = decodeTextBytes(file(meeting))
    const second = decodeTextBytes(file(greeting))

    expect(first.encoding).toBe("gbk")
    expect(first.text).toBe("会议纪要：明天下午三点开会，请准时参加。")
    expect(second.encoding).toBe("gbk")
    expect(second.text).toBe("你好，世界。今天天气很好！")
  })

  test("real EUC-KR Korean decodes as euc-kr and is not taken by gbk", () => {
    // EUC-KR bytes of `안녕하세요, 세계. 오늘 날씨가 좋습니다.`. The Hangul syllable range overlaps the GBK level-1 hanzi range and
    // both score the same; word spacing breaks the tie.
    const korean = [
      0xbe, 0xc8, 0xb3, 0xe7, 0xc7, 0xcf, 0xbc, 0xbc, 0xbf, 0xe4, 0x2c, 0x20, 0xbc, 0xbc, 0xb0, 0xe8, 0x2e, 0x20,
      0xbf, 0xc0, 0xb4, 0xc3, 0x20, 0xb3, 0xaf, 0xbe, 0xbe, 0xb0, 0xa1, 0x20, 0xc1, 0xc1, 0xbd, 0xc0, 0xb4, 0xcf,
      0xb4, 0xd9, 0x2e,
    ]

    const decoded = decodeTextBytes(file(korean))

    expect(decoded.encoding).toBe("euc-kr")
    expect(decoded.text).toBe("안녕하세요, 세계. 오늘 날씨가 좋습니다.")
  })

  test("EUC-JP Japanese decodes as euc-jp: kana rows are outside the GBK common range", () => {
    // EUC-JP bytes of `今日は良い天気です。明日も晴れるでしょう。`.
    const japanese = [
      0xba, 0xa3, 0xc6, 0xfc, 0xa4, 0xcf, 0xce, 0xc9, 0xa4, 0xa4, 0xc5, 0xb7, 0xb5, 0xa4, 0xa4, 0xc7, 0xa4, 0xb9,
      0xa1, 0xa3, 0xcc, 0xc0, 0xc6, 0xfc, 0xa4, 0xe2, 0xc0, 0xb2, 0xa4, 0xec, 0xa4, 0xeb, 0xa4, 0xc7, 0xa4, 0xb7,
      0xa4, 0xe7, 0xa4, 0xa6, 0xa1, 0xa3,
    ]

    const decoded = decodeTextBytes(file(japanese))

    expect(decoded.encoding).toBe("euc-jp")
    expect(decoded.text).toBe("今日は良い天気です。明日も晴れるでしょう。")
  })

  test("a charset declared in the mime type takes precedence over sniffing", () => {
    // Sniffing would say gbk for these bytes; the mime type says big5, so big5 is used even though it yields other
    // characters.
    const decoded = decodeTextBytes(file(GBK_WECHAT, "notes.txt", "text/plain; charset=big5"))

    expect(decoded.source).toBe("declared")
    expect(decoded.encoding).toBe("big5")
    expect(decoded.text).toBe("峚陓謐毞暮翹")
  })

  test("UTF-8 that decodes directly leaves no downgrade note", () => {
    const utf8 = [...new TextEncoder().encode("第一行\n第二行")]
    const decoded = decodeTextBytes(file(utf8))

    expect(decoded.source).toBe("utf-8")
    expect(decoded.notes).toEqual([])
  })

  test("when no encoding fits, the file is rejected with the real reason of each step", () => {
    // No known encoding decodes 0x90/0xFF: every CJK candidate is invalid and windows-1252 yields C1 controls.
    const garbage = file([0x90, 0xff, 0x90, 0xff], "x.txt", "")

    expect(() => decodeTextBytes(garbage)).toThrow(/not text in any known encoding/)
    expect(() => decodeTextBytes(garbage)).toThrow(/gbk/)
    expect(() => decodeTextBytes(garbage)).toThrow(/windows-1252/)
  })
})

describe("binary gate and BOM", () => {
  test("binary signatures are checked before the UTF-8 attempt: a docx header is valid UTF-8", () => {
    expect(() => decodeTextFile(file([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00], "报告.docx", ""))).toThrow("zip container")
  })

  test("an unknown file with NUL bytes and no BOM is rejected with an error that names encoding as a possible cause", () => {
    expect(() => decodeTextFile(file([0x61, 0x62, 0x00, 0x63], "x.bin", ""))).toThrow(/UTF-16/)
  })

  test("UTF-16 with a BOM is real text and decodes as declared", () => {
    const text = "记一笔\n第二行"
    const utf16 = [
      0xff,
      0xfe,
      ...[...text].flatMap((char) => {
        const code = char.charCodeAt(0)
        return [code & 0xff, code >> 8]
      }),
    ]

    expect(decodeTextFile(file(utf16))).toBe(text)
  })

  test("UTF-32 is unsupported by the runtime decoder and the error says what to do", () => {
    expect(() => decodeTextFile(file([0xff, 0xfe, 0x00, 0x00, 0x61, 0x00, 0x00, 0x00], "a.txt", ""))).toThrow(
      "save it as UTF-8",
    )
  })

  test("a UTF-8 BOM is stripped from the text", () => {
    expect(decodeTextFile(file([0xef, 0xbb, 0xbf, ...new TextEncoder().encode("正文")], "a.md", "text/markdown"))).toBe(
      "正文",
    )
  })

  test("real text still passes the encoding gate", () => {
    expect(decodeTextFile(file([...new TextEncoder().encode("第一行\n第二行")]))).toBe("第一行\n第二行")
  })

  test("a Matroska/WebM container is not treated as plain text", () => {
    expect(() => decodeTextFile(file([0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x02], "clip.webm", ""))).toThrow("Matroska")
  })
})

// A declared BOM must not bypass fatal decoding and index replacement characters.
describe("malformed BOM-encoded input fails permanently", () => {
  test.each([
    ["UTF-8", [0xef, 0xbb, 0xbf, 0xc3]],
    ["UTF-16LE truncated code unit", [0xff, 0xfe, 0x61]],
    ["UTF-16BE lone surrogate", [0xfe, 0xff, 0xd8, 0x00]],
  ])("%s is rejected instead of indexing replacement text", (_label, bytes) => {
    expect(() => decodeTextBytes(file(bytes as number[]))).toThrow(PermanentProcessingError)
  })
})
