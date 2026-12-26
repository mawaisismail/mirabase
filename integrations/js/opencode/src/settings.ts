/**
 * What the plugin reads from the environment and from its options in `opencode.json`, and the rule on which addresses
 * the key may be sent to. The same names and the same rule as the Claude Code plugin in mirabase/skills
 * (`hooks/mirabase.mjs`), so one shell setup serves both.
 */

export const DEFAULT_API_URL = "https://api.mirabase.io";
/** The size of the context pack, in tokens (the service accepts 500 to 16000). */
export const DEFAULT_BUDGET_TOKENS = 1500;
/** How long the first model call of a session waits for the pack before it goes out without it. */
export const DEFAULT_RECALL_TIMEOUT_MS = 3000;

export interface Settings {
  readonly apiUrl: string;
  readonly apiKey: string;
  /** Set when nothing may be sent to `apiUrl`; no request is made then. */
  readonly apiProblem: string | undefined;
  /** The Space to read. Undefined: the repository's own Space, found from its git remote. */
  readonly space: string | undefined;
  /** False: no context pack is fetched (`MIRABASE_RECALL=off`). */
  readonly recall: boolean;
  /** False: the conversation is not saved (`MIRABASE_CAPTURE=off`). */
  readonly capture: boolean;
  readonly budgetTokens: number;
  readonly recallTimeoutMs: number;
}

/** Where plain `http://` stays on the machine or a private network. */
export function privateHost(host: string): boolean {
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) return true;
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/u.exec(host);
  if (v4 !== null) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    return a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  if (host.startsWith("[")) {
    const v6 = host.slice(1, -1).toLowerCase();
    return v6 === "::1" || /^f[cd][0-9a-f]{0,2}:/u.test(v6);
  }
  // One label, such as a service name on a container network.
  return !host.includes(".");
}

/**
 * Why nothing may be sent to this address, or undefined when it is usable: https, or plain http only to a host that
 * stays private, and never an address that carries a user name or password.
 */
export function addressProblem(apiUrl: string): string | undefined {
  let url: URL;
  try {
    url = new URL(apiUrl);
  } catch {
    return "is not an address such as https://mirabase.example.com or http://127.0.0.1:4010";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "must start with https:// or http://";
  if (url.username !== "" || url.password !== "") return "has a user name or password in it; the key goes in MIRABASE_API_KEY";
  if (url.protocol === "http:" && !privateHost(url.hostname)) {
    return "uses plain http on a public host, which would send the key unencrypted; use https";
  }
  return undefined;
}

type Source = Readonly<Record<string, unknown>>;

/** An option from `opencode.json`, else the environment variable, as a trimmed string. */
function read(options: Source, option: string, env: Source, variable: string): string {
  const fromOptions = options[option];
  if (typeof fromOptions === "string") return fromOptions.trim();
  if (typeof fromOptions === "boolean") return fromOptions ? "on" : "off";
  if (typeof fromOptions === "number") return String(fromOptions);
  const fromEnv = env[variable];
  return typeof fromEnv === "string" ? fromEnv.trim() : "";
}

/** `off` and `false`, in any case, turn a switch off (an option set to `false` reads as `off`). */
function isOff(value: string): boolean {
  return ["off", "false"].includes(value.toLowerCase());
}

function whole(value: string, fallback: number, min: number, max: number): number {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

/**
 * The settings for one OpenCode process. Options in `opencode.json` (`space`, `recall`, `capture`, `budgetTokens`,
 * `recallTimeoutMs`) win over the environment. The key and the server's address are read from `MIRABASE_API_KEY` and
 * `MIRABASE_API_URL` only: a project's `opencode.json` comes with the repository, and an address set there could send
 * the key and the first prompt of a cloned project to someone else's server.
 */
export function settingsOf(env: Source = process.env, options: Source = {}): Settings {
  const fromEnv = typeof env.MIRABASE_API_URL === "string" ? env.MIRABASE_API_URL.trim() : "";
  const apiUrl = (fromEnv || DEFAULT_API_URL).replace(/(?<!\/)\/+$/u, "");
  const apiKey = typeof env.MIRABASE_API_KEY === "string" ? env.MIRABASE_API_KEY.trim() : "";
  const space = read(options, "space", env, "MIRABASE_SPACE");
  return {
    apiUrl,
    apiKey,
    apiProblem: addressProblem(apiUrl),
    space: space === "" ? undefined : space,
    recall: !isOff(read(options, "recall", env, "MIRABASE_RECALL")),
    capture: !isOff(read(options, "capture", env, "MIRABASE_CAPTURE")),
    budgetTokens: whole(read(options, "budgetTokens", env, "MIRABASE_BUDGET_TOKENS"), DEFAULT_BUDGET_TOKENS, 500, 16000),
    recallTimeoutMs: whole(read(options, "recallTimeoutMs", env, "MIRABASE_RECALL_TIMEOUT_MS"), DEFAULT_RECALL_TIMEOUT_MS, 100, 30000),
  };
}
