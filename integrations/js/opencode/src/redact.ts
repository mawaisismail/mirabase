/**
 * Masks credentials in a message on this machine, before it is sent. The patterns are the Claude Code plugin's
 * (mirabase/skills, `hooks/experience.mjs`), so one secret is masked the same way by both; keep them in step. The
 * service does not mask a context request's `task`, so this is the only masking the prompt gets.
 */

const PRIVATE_KEY_OPEN = /-----BEGIN [A-Z ]{0,40}PRIVATE KEY-----/gu;
const PRIVATE_KEY_CLOSE = /-----END [A-Z ]{0,40}PRIVATE KEY-----/gu;

const SECRET_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/gu, "[redacted-jwt]"],
  [/\b(Bearer|Basic|token)\s+[A-Za-z0-9._~+/=-]{16,}/giu, "$1 [redacted]"],
  [/\b(?:sk|pk|rk)-(?:(?:live|test|proj|ant)-)?[A-Za-z0-9_-]{16,}/gu, "[redacted-key]"],
  [/\b(?:ghp|gho|ghu|ghs|ghr|github_pat|glpat)[_-][A-Za-z0-9_-]{20,}/gu, "[redacted-key]"],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/gu, "[redacted-key]"],
  [/\bA[KS]IA[0-9A-Z]{16}\b/gu, "[redacted-key]"],
  [/\bAIza[0-9A-Za-z_-]{35}\b/gu, "[redacted-key]"],
  [/\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{16,}/gu, "[redacted-key]"],
  // Mirabase keys and sign-in tokens, and the keys a server is set up with that the engine masks too. A handoff is
  // written as a file, which the server stores as it is, so this list has to know all of them.
  [/\b(?:mb_live|mb_test|mb_manage|mbat|mbrt)_[A-Za-z0-9_-]{12,}/gu, "[redacted-key]"],
  // Names such as `jina_embeddings_v3` begin like these keys: a key has no `_` for 20 characters, or is longer.
  [/\b(?:cfut|jina|ntn)_(?:[A-Za-z0-9]{20}|[A-Za-z0-9_-]{36})[A-Za-z0-9_-]*/gu, "[redacted-key]"],
  // Some webhook secrets are standard base64, with `+`, `/` and `=`.
  [/\bwhsec_[A-Za-z0-9_+/=-]{12,}/gu, "[redacted-key]"],
  // Every other Mirabase token is 43 characters after its prefix. Names are shorter. At that length a token is also
  // known after `_` and after the `\n` of quoted JSON, where `\b` sees no start of a word.
  [/(?:\b|(?<=_|\\[nrt]))(?:mb_live|mb_test|mb_manage|mb[a-z]{1,4}|whsec)_[A-Za-z0-9_-]{40,}/gu, "[redacted-key]"],
  // `GITHUB_TOKEN=…`, `export DB_PASSWORD=…`, `--api-key …`: the value goes, the name stays. Upper-case names only:
  // prose such as "the password reset flow" is left alone.
  [/\b([A-Z_][A-Z0-9_]*(?:TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|ACCESS_?KEY|PRIVATE_?KEY|SECRET_?KEY|SEAL_?KEYS?|CREDENTIALS?))=(?!\[redacted)("[^"]*"|'[^']*'|[^\s"';&|]+)/gu, "$1=[redacted]"],
  [/(--?(?:password|passwd|token|secret|api-?key|auth)(?:=|\s+))(?!\[redacted)[^\s"';&|]+/giu, "$1[redacted]"],
  // The same names in YAML, JSON and TOML: `POSTGRES_PASSWORD: …`, `"MIRABASE_API_KEY": "…"`.
  [/\b([A-Z_][A-Z0-9_]*(?:TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|ACCESS_?KEY|PRIVATE_?KEY|SECRET_?KEY|SEAL_?KEYS?|CREDENTIALS?))(["']?[ \t]{0,20}[:=][ \t]{0,20}["']?)(?!\[redacted)[^\s"'&;]{6,}/gu, "$1$2[redacted]"],
  [/\b(api[_-]?key|apikey|access[_-]?token|auth[_-]?token|secret[_-]?key|client[_-]?secret|password|passwd)(["']?\s*[:=]\s*["']?)(?!\[redacted)[^\s"'&,;]{6,}/giu, "$1$2[redacted]"],
  // At the end of a longer lower-case name the value must hold a digit, so code such as `user_password: string` is kept.
  [/(?<=_)(api[_-]?key|apikey|access[_-]?token|auth[_-]?token|secret[_-]?key|client[_-]?secret|password|passwd)(["']?\s*[:=]\s*["']?)(?!\[redacted)(?=[^\s"'&,;0-9]{0,200}[0-9])[^\s"'&,;]{6,}/giu, "$1$2[redacted]"],
  // `密码：…`, `口令是 …`, `password is …`. After a word instead of a colon the value must hold a digit, so prose is kept.
  [/((?:密码|口令|密钥|令牌)["'”」]?\s{0,3}[:：=]\s{0,3}["'“「]?)(?!\[redacted)[!-~]{6,200}/gu, "$1[redacted]"],
  [/((?:密码|口令|密钥|令牌|\bpassword|\bpasswd)\s{0,3}(?:是|为|改成|改为|is)\s{0,3}["'“「]?)(?!\[redacted)(?=[!-/:-~]{0,200}[0-9])[!-~]{6,200}/giu, "$1[redacted]"],
  // Credentials in a URL: `https://user:pass@host`. The scheme is bounded so a long run such as `a.a.a.…` (every dot a
  // place a scheme could start) is read once, not once per dot.
  [/(\b[a-z][a-z0-9+.-]{0,31}:\/\/)[^\s/:@]+:[^\s/@]+@/giu, "$1[redacted]@"],
  // And in its query string: `?token=…`, `&sig=…`. Only after `?` or `&`, so `token = next()` in prose is left alone.
  [/([?&](?:token|key|sig|signature|secret|code|auth|session|jwt)=)(?!\[redacted)[^\s&#"'`<>]{6,}/giu, "$1[redacted]"],
];

/** Each private key block, up to its END line (or to the end of the text when it has none), becomes one marker. */
function withoutPrivateKeys(text: string): string {
  let out = "";
  let cursor = 0;
  for (;;) {
    PRIVATE_KEY_OPEN.lastIndex = cursor;
    const open = PRIVATE_KEY_OPEN.exec(text);
    if (open === null) return out + text.slice(cursor);
    out += `${text.slice(cursor, open.index)}[redacted-private-key]`;
    PRIVATE_KEY_CLOSE.lastIndex = open.index + open[0].length;
    const close = PRIVATE_KEY_CLOSE.exec(text);
    if (close === null) return out;
    cursor = close.index + close[0].length;
  }
}

/** The text with API keys, tokens, passwords and private keys replaced by markers such as `[redacted-key]`. */
export function redactSecrets(text: string): string {
  return SECRET_RULES.reduce((current, [pattern, replacement]) => current.replace(pattern, replacement), withoutPrivateKeys(text));
}
