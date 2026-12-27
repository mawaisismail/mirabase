import { errorForStatus, MirabaseConfigError, MirabaseConnectionError, MirabaseError, type MirabaseFieldError } from "./errors.js";
import type { MergeConflict } from "./generated/operations.js";
import { queryValue, withFullInstants } from "./instants.js";
import { SDK_VERSION } from "./version.js";

export const DEFAULT_BASE_URL = "https://api.mirabase.io";

/**
 * Added to a 401 when the client fell back to `DEFAULT_BASE_URL` because no base URL was given: a key for a self-hosted
 * deployment is refused there, and without this the error reads like a wrong key. The default itself stays, since the
 * hosted service relies on it; a key does not say which deployment issued it, so the client cannot refuse beforehand.
 */
export const IMPLICIT_DEFAULT_URL_HINT =
  `This request went to ${DEFAULT_BASE_URL} (Mirabase Cloud) because neither baseUrl nor MIRABASE_API_URL is set; for a self-hosted deployment, set MIRABASE_API_URL to its address.`;
const DEFAULT_TIMEOUT_MS = 60_000;
/** 0.5 Mbit/s: without a timeout of the caller's, a request that sends file bytes gets the time they take at this speed. */
const SLOW_LINK_BYTES_PER_SECOND = 62_500;
const DEFAULT_MAX_RETRIES = 3;
/** A longer `Retry-After` surfaces as the error: `ingest_backlog` says 30, a stuck caller is worse. */
const DEFAULT_MAX_RETRY_AFTER_MS = 60_000;
const BACKOFF_BASE_MS = 500;
const BACKOFF_CAP_MS = 8_000;

export interface OperationDescriptor {
  readonly id: string;
  readonly method: string;
  readonly path: string;
  readonly stage: string;
  readonly idempotencyKey: boolean;
  readonly bodyKind: string;
  readonly responseKind: string;
}

export interface OperationInput {
  readonly pathParams?: object;
  readonly query?: object;
  readonly headers?: object;
  readonly body?: unknown;
  readonly contentType?: string;
}

export interface RequestOptions {
  readonly signal?: AbortSignal | undefined;
  /** Per attempt. Defaults to the client's `timeoutMs`. */
  readonly timeoutMs?: number | undefined;
  readonly maxRetries?: number | undefined;
  /** Extra headers for this call, such as `Prefer`. They cannot replace `Authorization`. */
  readonly headers?: Readonly<Record<string, string>> | undefined;
  /**
   * Overrides the generated key of a write, or of a `search`, `context` or `answer`, for a retry that spans processes.
   * The service replays a write and does not charge a repeated billable read for the same key within 24 hours.
   */
  readonly idempotencyKey?: string | undefined;
  /**
   * Marks an operation safe to repeat although it takes no `Idempotency-Key`, so a 5xx or a lost connection is retried.
   * Only for calls you know cannot apply twice or cost twice: a repeated `DELETE` whose first attempt worked reports
   * 404. Without it such calls are retried on 429 only.
   */
  readonly repeatable?: boolean | undefined;
  /**
   * Called with every response of the service to this call, after the client's own `onResponse`. The object store's
   * answers to the parts of a large file are not among them.
   */
  readonly onResponse?: ((meta: ResponseMeta) => void) | undefined;
}

/** `RateLimit-*` headers: the request bucket this request drew from. Absent when the request had no valid key. */
export interface RateLimitInfo {
  /** Requests per minute, and the bucket's capacity. */
  readonly limit: number | undefined;
  /** Requests available right now. */
  readonly remaining: number | undefined;
  /** Seconds until the bucket is full again. */
  readonly resetSeconds: number | undefined;
}

/**
 * `Mirabase-Tokens-*` headers, on deployments that sell prepaid tokens and only on responses of operations that charge.
 * `charged` is final; `reserved` is held for model calls that settle after the response (the ledger has the final
 * amount); `remaining` is the account's spendable balance after this request.
 */
export interface TokenUsage {
  readonly charged: number | undefined;
  readonly reserved: number | undefined;
  readonly remaining: number | undefined;
}

/** What the headers of one HTTP response said, besides its body. */
export interface ResponseMeta {
  /** The operation, such as `Retrieval_answer`. */
  readonly operation: string;
  readonly method: string;
  readonly status: number;
  /** Quote it when you report a problem. */
  readonly requestId: string | undefined;
  readonly rateLimit: RateLimitInfo | undefined;
  readonly tokens: TokenUsage | undefined;
}

/** Results that came back as a JSON object or array, and the response they came from. */
const metaByResult = new WeakMap<object, ResponseMeta>();

/**
 * The request id, rate-limit state and token usage of the response a result came from, for results the API returned as
 * a JSON object or array (most calls: `answer`, `context`, `search`, `files.write`, `conversations.add`, ...). Undefined
 * for anything else, such as a file's bytes or a value the SDK built from several responses; use `onResponse` there.
 *
 * @example
 * const answer = await mb.answer("What did we decide?");
 * console.log(responseMeta(answer)?.tokens?.charged);
 */
export function responseMeta(result: unknown): ResponseMeta | undefined {
  return result !== null && typeof result === "object" ? metaByResult.get(result) : undefined;
}

function headerInt(headers: Headers, name: string): number | undefined {
  const value = headers.get(name);
  if (value === null || !/^\s*-?\d+\s*$/.test(value)) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

export function metaFromHeaders(operation: OperationDescriptor, status: number, headers: Headers): ResponseMeta {
  const limit = headerInt(headers, "ratelimit-limit");
  const remaining = headerInt(headers, "ratelimit-remaining");
  const resetSeconds = headerInt(headers, "ratelimit-reset");
  const charged = headerInt(headers, "mirabase-tokens-charged");
  const reserved = headerInt(headers, "mirabase-tokens-reserved");
  const tokensRemaining = headerInt(headers, "mirabase-tokens-remaining");
  return {
    operation: operation.id,
    method: operation.method,
    status,
    requestId: headers.get("x-request-id") ?? undefined,
    rateLimit:
      limit === undefined && remaining === undefined && resetSeconds === undefined
        ? undefined
        : { limit, remaining, resetSeconds },
    tokens:
      charged === undefined && reserved === undefined && tokensRemaining === undefined
        ? undefined
        : { charged, reserved, remaining: tokensRemaining },
  };
}

export interface RawResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly body: ReadableStream<Uint8Array> | null;
  bytes(): Promise<Uint8Array>;
}

export type SendOperation = (
  operation: OperationDescriptor,
  input: OperationInput,
  options?: RequestOptions,
) => Promise<unknown>;

export interface HttpConfig {
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly timeoutMs?: number | undefined;
  readonly maxRetries?: number | undefined;
  readonly maxRetryAfterMs?: number | undefined;
  readonly fetch?: typeof fetch | undefined;
  /** Replaceable so tests do not wait out real backoff. */
  readonly sleep?: ((ms: number, signal?: AbortSignal) => Promise<void>) | undefined;
  readonly onResponse?: ((meta: ResponseMeta) => void) | undefined;
  /** Lets `http://` reach a public host name; see `usableBaseUrl`. */
  readonly allowInsecureHttp?: boolean | undefined;
  /** `baseUrl` is the default only because none was given; a 401 then says so (`IMPLICIT_DEFAULT_URL_HINT`). */
  readonly implicitDefaultBaseUrl?: boolean | undefined;
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Seconds, or an HTTP date. Absent and unparseable both mean the service said nothing. */
export function parseRetryAfter(value: string | null, now = Date.now()): number | undefined {
  if (value === null) return undefined;
  const trimmed = value.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  if (!/[A-Za-z]/.test(trimmed)) return undefined;
  const date = Date.parse(trimmed);
  return Number.isNaN(date) ? undefined : Math.max(0, (date - now) / 1000);
}

/** Full jitter, so a burst of clients that failed together does not return together. */
export function backoffMs(attempt: number): number {
  return Math.random() * Math.min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * 2 ** attempt);
}

/**
 * How long to wait before a retry. The backoff comes on top of `Retry-After`: a busy service names the same second to
 * everyone it refuses, and without a random part they would all return at once and be refused again.
 */
export function retryDelayMs(attempt: number, retryAfterSeconds: number | undefined): number {
  return (retryAfterSeconds ?? 0) * 1000 + backoffMs(attempt);
}

interface ErrorEnvelope {
  code?: string;
  type?: string;
  status?: number;
  message?: string;
  request_id?: string;
  retryable?: boolean;
  field?: string;
  errors?: MirabaseFieldError[];
  limit?: string;
  quota?: string;
  current_version_id?: string;
  job_id?: string;
  conflicts?: MergeConflict[];
  remediation?: { action?: string; doc_url?: string };
}

async function readError(response: Response, operation: OperationDescriptor, authHint?: string): Promise<MirabaseError> {
  let body: unknown;
  if (operation.method !== "HEAD") {
    try {
      body = await response.json();
    } catch {
      // A proxy's HTML error page: status and headers are all there is.
    }
  }
  return errorFromBody(response.status, body, operation, response.headers, authHint);
}

/**
 * The error for a failed call, from its status and its `{"error": {...}}` body; the class follows the status. Also
 * what an `error` event of a streamed answer is thrown as.
 */
export function errorFromBody(
  status: number,
  body: unknown,
  operation: OperationDescriptor,
  headers?: Headers,
  authHint?: string,
): MirabaseError {
  const object = body !== null && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : undefined;
  const raw = object?.["error"];
  const envelope: ErrorEnvelope = raw !== null && typeof raw === "object" ? (raw as ErrorEnvelope) : {};
  const notLive = operation.stage === "planned" && (status === 404 || status === 405);
  const message = envelope.message ?? `${operation.method} ${operation.path} failed with ${status}`;
  return errorForStatus({
    status,
    code: envelope.code ?? `http_${status}`,
    message: notLive
      ? `${message} (${operation.id} is not live yet)`
      : status === 401 && authHint !== undefined ? `${message} ${authHint}` : message,
    action: envelope.remediation?.action,
    docUrl: envelope.remediation?.doc_url,
    requestId: envelope.request_id ?? headers?.get("x-request-id") ?? undefined,
    retryable: envelope.retryable,
    field: envelope.field,
    currentVersionId: envelope.current_version_id,
    jobId: envelope.job_id,
    conflicts: envelope.conflicts,
    retryAfterSeconds: parseRetryAfter(headers?.get("retry-after") ?? null),
    operation: operation.id,
    notLive,
    type: envelope.type,
    limit: envelope.limit,
    quota: envelope.quota,
    errors: envelope.errors,
    body: object,
  });
}

/** Node lets a request say who sent it; a browser decides that itself, and a custom value there costs a preflight. */
const USER_AGENT: Readonly<Record<string, string>> =
  (globalThis as { process?: { versions?: { node?: string } } }).process?.versions?.node === undefined
    ? {}
    : { "user-agent": `mirabase-node/${SDK_VERSION}` };

/** Says what could not be reached and why, in the caller's terms: the origin, the method and the path. */
function connectionFailure(url: string, operation: OperationDescriptor, timedOut: boolean, timeoutMs: number, error: unknown) {
  let where = url;
  let path = operation.path;
  try {
    const parsed = new URL(url);
    where = parsed.origin;
    // A presigned URL carries its signature in the query, and the operation's own path is the template.
    if (!operation.path.startsWith("<")) path = parsed.pathname;
  } catch {
    // Keep the URL as it is.
  }
  const call = `${operation.method} ${path}`;
  if (timedOut) return new MirabaseConnectionError(`${call} timed out after ${timeoutMs / 1000}s.`, operation.id, error);
  // fetch wraps the socket's error: `TypeError: fetch failed` with the reason as its `cause`.
  const inner = error instanceof Error ? (error as { cause?: unknown }).cause : undefined;
  const cause = inner instanceof Error ? inner : error instanceof Error ? error : undefined;
  const reason = cause === undefined ? String(error) : cause.message || cause.name;
  return new MirabaseConnectionError(`Could not reach ${where} (${call}): ${reason}`, operation.id, error);
}

function expandPath(template: string, values: object | undefined): string {
  const params = (values ?? {}) as Record<string, unknown>;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new MirabaseConfigError("missing_path_parameter", `Missing path parameter ${name}.`, "fix_request");
    }
    return encodeURIComponent(String(value));
  });
}

function queryString(values: object | undefined): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(values ?? {})) {
    if (value !== undefined && value !== null) params.set(name, queryValue(name, value));
  }
  const text = params.toString();
  return text === "" ? "" : `?${text}`;
}

const HTTP_WHITE_SPACE = new Set([0x09, 0x0a, 0x0d, 0x20]);

/**
 * The API key as it goes into the `Authorization` header, or a `MirabaseConfigError` that does not contain it.
 *
 * White space at the ends is dropped: a key read from a file or a secret usually carries a line break, and `fetch`
 * would drop it too. Any character that is left and is not printable ASCII is refused here, when the client is made:
 * sent on, `fetch` refuses the header with a message that quotes its whole value, and that message (with the key in
 * it) became the error every caller logs. The message here says what kind of character it is and
 * where, never the character or the key.
 */
export function usableApiKey(given: string | undefined): string {
  if (given !== undefined && typeof given !== "string") {
    throw new MirabaseConfigError("invalid_api_key", "The API key must be a string.", "check_api_key");
  }
  let start = 0;
  let end = given?.length ?? 0;
  while (start < end && HTTP_WHITE_SPACE.has(given?.charCodeAt(start) ?? 0)) start += 1;
  while (end > start && HTTP_WHITE_SPACE.has(given?.charCodeAt(end - 1) ?? 0)) end -= 1;
  const key = given?.slice(start, end) ?? "";
  if (key === "") {
    throw new MirabaseConfigError("missing_api_key", "No API key. Pass apiKey or set MIRABASE_API_KEY.", "check_api_key");
  }
  for (let index = 0; index < key.length; index += 1) {
    const code = key.charCodeAt(index);
    if (code >= 0x21 && code <= 0x7e) continue;
    const what =
      code === 0x0a || code === 0x0d
        ? "a line break"
        : code === 0x20 || code === 0x09
          ? "a space"
          : code < 0x20 || code === 0x7f
            ? "a control character"
            : "a character that is not ASCII";
    throw new MirabaseConfigError(
      "invalid_api_key",
      `The API key has ${what} in it (at character ${index + 1} of ${key.length}), so it cannot be sent. ` +
        "A key is one line of letters, digits and punctuation; this usually comes from reading it from a file or a secret that holds more than the key.",
      "check_api_key",
    );
  }
  return key;
}

function ipv4(host: string): number[] | undefined {
  const parts = host.split(".");
  if (parts.length !== 4 || !parts.every((part) => /^\d{1,3}$/.test(part))) return undefined;
  const octets = parts.map(Number);
  return octets.every((octet) => octet <= 255) ? octets : undefined;
}

/** Where plain `http://` stays on the machine or a private network, so the key does not cross the internet in clear. */
function privateHost(host: string): boolean {
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.endsWith(".internal") || host.endsWith(".local")) return true;
  const v4 = ipv4(host);
  if (v4 !== undefined) {
    const [a = 0, b = 0] = v4;
    return a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  if (host.startsWith("[")) {
    const v6 = host.slice(1, -1).toLowerCase();
    return v6 === "::1" || /^f[cd][0-9a-f]{0,2}:/.test(v6);
  }
  // One label, such as a service name on a container network (`http://mirabase:4379`).
  return !host.includes(".");
}

/** Link-local addresses (cloud metadata services among them) and the unspecified address are never an API. */
function forbiddenHost(host: string): boolean {
  const v4 = ipv4(host);
  if (v4 !== undefined) return (v4[0] === 169 && v4[1] === 254) || v4.every((octet) => octet === 0);
  if (host.startsWith("[")) {
    const v6 = host.slice(1, -1).toLowerCase();
    return (
      v6 === "::" ||
      /^fe[89ab][0-9a-f]?:/.test(v6) ||
      v6.startsWith("::ffff:169.254.") ||
      v6.startsWith("::ffff:a9fe:") ||
      v6 === "::ffff:0:0"
    );
  }
  return false;
}

/**
 * The base URL the client sends to, or a `MirabaseConfigError`. Accepts `https://` anywhere and `http://` on hosts that
 * stay private: loopback, private addresses, `.localhost`, `.local`, `.internal` and one-label service names.
 * `allowInsecureHttp` lifts that for a public host name. Refuses other schemes, a user name or password in the URL (the
 * key goes in `apiKey`), a query or fragment, and link-local addresses such as a cloud metadata service. The message
 * never repeats the URL, which may hold a secret.
 */
export function usableBaseUrl(given: string, allowInsecureHttp = false): string {
  const refuse = (why: string) =>
    new MirabaseConfigError("invalid_base_url", `The base URL ${why}.`, "check_base_url");
  if (typeof given !== "string" || given.trim() === "") throw refuse("is empty");
  const raw = given.trim();
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw refuse("is not an absolute URL such as https://api.mirabase.io");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw refuse("must start with https:// or http://");
  if (url.username !== "" || url.password !== "") {
    throw refuse("has a user name or password in it; pass the API key as apiKey or MIRABASE_API_KEY instead");
  }
  if (url.search !== "" || url.hash !== "" || raw.includes("?") || raw.includes("#")) {
    throw refuse("has a query or fragment; give the address only");
  }
  const host = url.hostname;
  if (forbiddenHost(host)) throw refuse(`points at ${host}, a link-local or unspecified address`);
  if (url.protocol === "http:" && !allowInsecureHttp && !privateHost(host)) {
    throw refuse(
      `uses http:// on the public host ${host}, which would send the API key unencrypted; ` +
        "use https://, or pass allowInsecureHttp: true if this network is private",
    );
  }
  // The lookbehind anchors the run at its first slash: a plain `/\/+$/` retries from every slash of a long run.
  const trimmed = (path: string) => path.replace(/(?<!\/)\/+$/, "");
  // Every operation path starts with `/v2`: an address copied with it (`https://api.mirabase.io/v2`) would send
  // `/v2/v2/...` and get a bare 404, so the API's own prefix is dropped.
  return `${url.origin}${trimmed(trimmed(url.pathname).replace(/\/v2$/u, ""))}`;
}

export class HttpClient {
  /**
   * The API key is kept in a private field and nowhere else: a private field is not a property, so
   * `JSON.stringify`, `util.inspect`, a spread or a structured logger that serialises the client (or an object
   * holding it) never shows the key.
   */
  readonly #apiKey: string;
  private readonly config: Omit<HttpConfig, "apiKey">;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
  private readonly baseUrl: string;

  constructor(config: HttpConfig) {
    const { apiKey, ...rest } = config;
    this.#apiKey = usableApiKey(apiKey);
    this.config = rest;
    this.fetchImpl = config.fetch ?? globalThis.fetch.bind(globalThis);
    this.sleep = config.sleep ?? defaultSleep;
    this.baseUrl = usableBaseUrl(config.baseUrl, config.allowInsecureHttp === true);
  }

  /** Each response's headers, to the client's hook and the call's; a hook that throws does not fail the call. */
  private report(meta: ResponseMeta, options: RequestOptions | undefined): void {
    for (const hook of [this.config.onResponse, options?.onResponse]) {
      if (hook === undefined) continue;
      try {
        hook(meta);
      } catch (error) {
        if (!this.hookFailed) {
          this.hookFailed = true;
          console.warn(`[mirabase] onResponse threw, and was ignored: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    }
  }

  private hookFailed = false;

  get maxRetries(): number {
    return this.config.maxRetries ?? DEFAULT_MAX_RETRIES;
  }

  wait(ms: number, signal?: AbortSignal): Promise<void> {
    return this.sleep(ms, signal);
  }

  /**
   * One logical call: the idempotency key is fixed before the first attempt, so a retry after a lost
   * response replays the result instead of writing again.
   */
  send: SendOperation = async (operation, input, options) => {
    const url = this.baseUrl + expandPath(operation.path, input.pathParams) + queryString(input.query);
    const headers = this.buildHeaders(operation, input, options);
    const repeatable =
      operation.method === "GET" ||
      operation.method === "HEAD" ||
      operation.idempotencyKey ||
      options?.repeatable === true;
    const init: RequestInit = { method: operation.method, headers };
    if (operation.bodyKind === "json") init.body = JSON.stringify(withFullInstants(input.body));
    if (operation.bodyKind === "bytes") init.body = input.body as BodyInit;

    return this.withRetries(repeatable, options, async (signal) => {
      const raw = operation.responseKind === "raw";
      const attempt = await this.fetchWithTimeout(url, init, signal, options, raw, operation);
      const meta = metaFromHeaders(operation, attempt.response.status, attempt.response.headers);
      this.report(meta, options);
      // 304 is the answer to a conditional read (`If-None-Match`), not a failure: the caller reads `status`.
      const notModified = raw && attempt.response.status === 304;
      if (!attempt.response.ok && !notModified) {
        try {
          throw await readError(
            attempt.response, operation, this.config.implicitDefaultBaseUrl === true ? IMPLICIT_DEFAULT_URL_HINT : undefined,
          );
        } finally {
          attempt.finish();
        }
      }
      if (raw) return attempt.response;
      try {
        if (operation.responseKind === "none") return undefined;
        if (operation.responseKind === "text") return await attempt.response.text();
        const result: unknown = await attempt.response.json();
        if (result !== null && typeof result === "object") metaByResult.set(result, meta);
        return result;
      } finally {
        attempt.finish();
      }
    }).then((result) => (result instanceof Response ? toRawResponse(result) : result));
  };

  /** A presigned object-store URL: no API credential, and only the headers it was signed with. */
  async putPart(
    url: string,
    body: Uint8Array,
    headers: Record<string, string>,
    options: Pick<RequestOptions, "signal" | "timeoutMs" | "maxRetries"> = {},
  ): Promise<string> {
    const operation: OperationDescriptor = {
      id: "upload_part",
      method: "PUT",
      path: "<presigned>",
      stage: "live",
      idempotencyKey: false,
      bodyKind: "bytes",
      responseKind: "none",
    };
    const init: RequestInit = { method: "PUT", headers, body: body as BodyInit };
    return this.withRetries(true, options, async (attemptSignal) => {
      const attempt = await this.fetchWithTimeout(url, init, attemptSignal, options, false, operation);
      try {
        if (!attempt.response.ok) {
          throw new MirabaseError({
            status: attempt.response.status,
            code: `upload_part_${attempt.response.status}`,
            message: `Uploading a part failed with ${attempt.response.status}.`,
            retryable: attempt.response.status >= 500 ? true : undefined,
            operation: operation.id,
          });
        }
        const etag = attempt.response.headers.get("etag");
        if (etag === null || etag.trim() === "") {
          throw new MirabaseError({
            status: attempt.response.status,
            code: "upload_part_no_etag",
            message: "The object store returned no ETag for a part.",
            retryable: false,
            operation: operation.id,
          });
        }
        return etag;
      } finally {
        attempt.finish();
      }
    });
  }

  private buildHeaders(operation: OperationDescriptor, input: OperationInput, options?: RequestOptions) {
    const headers: Record<string, string> = {
      ...USER_AGENT,
      authorization: `Bearer ${this.#apiKey}`,
      accept: operation.responseKind === "json" ? "application/json" : "*/*",
    };
    // Neither source of caller headers can replace the key: the generated types leave Authorization out, but a
    // JavaScript caller or a cast can still pass it.
    for (const [name, value] of Object.entries(input.headers ?? {})) {
      if (value === undefined || isAuthorization(name)) continue;
      headers[name.toLowerCase()] = String(value);
    }
    for (const [name, value] of Object.entries(options?.headers ?? {})) {
      if (isAuthorization(name)) continue;
      headers[name.trim().toLowerCase()] = value;
    }
    if (operation.bodyKind === "json") headers["content-type"] = "application/json";
    if (operation.bodyKind === "bytes" && input.contentType !== undefined) {
      headers["content-type"] = input.contentType;
    }
    if (operation.idempotencyKey && headers["idempotency-key"] === undefined) {
      headers["idempotency-key"] = options?.idempotencyKey ?? crypto.randomUUID();
    }
    return headers;
  }

  private async fetchWithTimeout(
    url: string,
    init: RequestInit,
    signal: AbortSignal | undefined,
    options: RequestOptions | undefined,
    keepTimerOff: boolean,
    operation: OperationDescriptor,
  ): Promise<{ response: Response; finish: () => void }> {
    const timeout = new AbortController();
    const timeoutMs = options?.timeoutMs ?? this.config.timeoutMs ?? defaultTimeoutMs(init.body);
    const timer = setTimeout(() => timeout.abort(new Error("timeout")), timeoutMs);
    const finish = () => clearTimeout(timer);
    try {
      const combined = signal === undefined ? timeout.signal : AbortSignal.any([signal, timeout.signal]);
      const response = await this.fetchImpl(url, { ...init, signal: combined });
      // A download may outlast any fixed limit, so the clock stops at the headers.
      if (keepTimerOff && response.ok) finish();
      return { response, finish };
    } catch (error) {
      finish();
      if (signal?.aborted) throw error;
      throw connectionFailure(url, operation, timeout.signal.aborted, timeoutMs, error);
    }
  }

  /**
   * 429 is always safe to repeat: the service refused before doing anything. Everything else repeats
   * only when the operation cannot apply twice, otherwise a retried `DELETE` whose first attempt
   * worked reports 404 for a file that was deleted as asked.
   */
  private async withRetries<T>(
    repeatable: boolean,
    options: RequestOptions | undefined,
    attempt: (signal: AbortSignal | undefined) => Promise<T>,
  ): Promise<T> {
    const maxRetries = options?.maxRetries ?? this.maxRetries;
    for (let count = 0; ; count += 1) {
      try {
        return await attempt(options?.signal);
      } catch (error) {
        if (!(error instanceof MirabaseError) || count >= maxRetries) throw error;
        if (!shouldRetry(error, repeatable)) throw error;
        const retryAfter = error.retryAfterSeconds;
        const limit = this.config.maxRetryAfterMs ?? DEFAULT_MAX_RETRY_AFTER_MS;
        if (retryAfter !== undefined && retryAfter * 1000 > limit) throw error;
        await this.sleep(retryDelayMs(count, retryAfter), options?.signal);
      }
    }
  }
}

function isAuthorization(name: string): boolean {
  return name.trim().toLowerCase() === "authorization";
}

function shouldRetry(error: MirabaseError, repeatable: boolean): boolean {
  if (error.retryable === false) return false;
  // Prepaid tokens: nothing changes until someone tops up or raises a limit.
  if (error.status === 402) return false;
  if (error.status === 429) return true;
  if (!repeatable) return false;
  return error.status === 0 || error.status >= 500 || error.retryable === true;
}

function defaultTimeoutMs(body: RequestInit["body"]): number {
  if (!(body instanceof Uint8Array)) return DEFAULT_TIMEOUT_MS;
  return Math.max(DEFAULT_TIMEOUT_MS, Math.ceil((body.byteLength / SLOW_LINK_BYTES_PER_SECOND) * 1000));
}

function toRawResponse(response: Response): RawResponse {
  return {
    status: response.status,
    headers: response.headers,
    body: response.body,
    bytes: async () => new Uint8Array(await response.arrayBuffer()),
  };
}
