import {
  type IDataObject,
  type IExecuteFunctions,
  type IHttpRequestMethods,
  type IHttpRequestOptions,
  type ILoadOptionsFunctions,
  type INode,
  type INodeExecutionData,
  type INodeListSearchResult,
  type INodeType,
  type INodeTypeDescription,
  type JsonObject,
  NodeApiError,
  NodeConnectionTypes,
  NodeOperationError,
} from "n8n-workflow";

import { conversationFields, conversationOperations } from "./ConversationDescription";
import { fileFields, fileOperations } from "./FileDescription";
import { memoryFields, memoryOperations } from "./MemoryDescription";
import { retrievalFields, retrievalOperations } from "./RetrievalDescription";
import { spaceFields, spaceOperations } from "./SpaceDescription";
import { fit, REQUEST_LIMITS } from "./shared/limits";

const CREDENTIAL = "mirabaseApi";

/** A page of a list (`/tree`, `/v2/spaces`, `/v2/memories`) holds at most this many items. */
const PAGE_LIMIT = 100;
/** The longest wait the API holds: 10 seconds for processing, 30 for memories (`Prefer: wait=…; for=memories`). */
const PLAIN_WAIT_MAX = 10;
const MEMORIES_WAIT_MAX = 30;
/** Wait for Memories with no Wait (Seconds) of its own. */
const MEMORIES_WAIT_DEFAULT = 30;
/** With a filter, the Space picker reads at most this many pages for one search before it hands the cursor back. */
const SEARCH_MAX_PAGES = 10;

/** A conversation batch holds 1 to this many messages. */
const MAX_MESSAGES = 1000;

/** A memory's text is 1 to this many characters. */
const MAX_MEMORY_CHARS = 2000;

/** The operations that write: Read Only refuses them. */
export const WRITE_OPERATIONS: Readonly<Record<string, readonly string[]>> = {
  conversation: ["store"],
  file: ["write", "delete"],
  memory: ["create", "forget"],
  space: ["create"],
};

/** What the AI Agent node tells its model about the Mirabase Tool when its description is set by hand. */
export const TOOL_DESCRIPTION =
  "Reads and writes the team's shared Mirabase Space: files, conversations, memories, and search and cited answers over them. Use it to look up what the team decided or wrote before you answer, and cite what it returns.";

export class Mirabase implements INodeType {
  description: INodeTypeDescription = {
    displayName: "Mirabase",
    name: "mirabase",
    icon: "file:mirabase.svg",
    group: ["transform"],
    version: 1,
    subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
    description: "Write and read files, store conversations and memories in a Mirabase Space, search them, and answer with citations",
    defaults: { name: "Mirabase" },
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    credentials: [{ name: CREDENTIAL, required: true }],
    usableAsTool: { replacements: { description: TOOL_DESCRIPTION } },
    properties: [
      {
        displayName: "Resource",
        name: "resource",
        type: "options",
        noDataExpression: true,
        options: [
          { name: "Conversation", value: "conversation" },
          { name: "File", value: "file" },
          { name: "Memory", value: "memory" },
          { name: "Retrieval", value: "retrieval" },
          { name: "Space", value: "space" },
        ],
        default: "file",
      },
      ...fileOperations,
      ...fileFields,
      ...conversationOperations,
      ...conversationFields,
      ...memoryOperations,
      ...memoryFields,
      ...retrievalOperations,
      ...retrievalFields,
      ...spaceOperations,
      ...spaceFields,
      {
        displayName: "Read Only",
        name: "readOnly",
        type: "boolean",
        default: false,
        description:
          "Whether to refuse every operation that writes: File Write and Delete, Conversation Store, Memory Create and Forget, and Space Create. Turn it on for a tool that an AI Agent should only read with. A key without write access enforces the same in Mirabase.",
      },
    ],
  };

  methods = {
    listSearch: { searchSpaces },
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const credentials = await this.getCredentials(CREDENTIAL);
    const baseURL = String(credentials.baseUrl ?? "").replace(/\/+$/, "");
    const out: INodeExecutionData[] = [];

    const call = async (itemIndex: number, options: Omit<IHttpRequestOptions, "baseURL">): Promise<unknown> => {
      try {
        return await this.helpers.httpRequestWithAuthentication.call(this, CREDENTIAL, { ...options, baseURL, json: options.json ?? true });
      } catch (error) {
        throw apiError(this, error, itemIndex);
      }
    };

    for (let i = 0; i < items.length; i++) {
      try {
        const resource = this.getNodeParameter("resource", i) as string;
        const operation = this.getNodeParameter("operation", i) as string;
        const run = RESOURCES[resource];
        if (run === undefined) throw new NodeOperationError(this.getNode(), `Unknown resource "${resource}".`, { itemIndex: i });
        if (WRITE_OPERATIONS[resource]?.includes(operation) === true && this.getNodeParameter("readOnly", i, false) === true) {
          throw new NodeOperationError(this.getNode(), `Read Only is on, so this node does not ${operation} a ${resource}. Turn off Read Only to let it write.`, {
            itemIndex: i,
          });
        }
        const results = await run(this, i, operation, call);
        for (const result of results) out.push({ ...result, pairedItem: { item: i } });
      } catch (error) {
        if (this.continueOnFail()) {
          out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
          continue;
        }
        throw error;
      }
    }
    return [out];
  }
}

type Call = (itemIndex: number, options: Omit<IHttpRequestOptions, "baseURL">) => Promise<unknown>;

type Run = (fns: IExecuteFunctions, i: number, operation: string, call: Call) => Promise<INodeExecutionData[]>;

/** The Space of an operation: an id, `default`, or `ext:<external_id>`, from the picker or typed by ID. */
function spaceOf(fns: IExecuteFunctions, i: number): string {
  const raw = fns.getNodeParameter("space", i, "default", { extractValue: true }) as unknown;
  const value = typeof raw === "object" && raw !== null ? (raw as { value?: unknown }).value : raw;
  const space = String(value ?? "").trim();
  if (space === "") throw new NodeOperationError(fns.getNode(), "Space is empty: give a Space id, ext:<external id>, or default.", { itemIndex: i });
  return space;
}

/** The Space as a path segment. */
function spacePath(fns: IExecuteFunctions, i: number): string {
  return encodeURIComponent(spaceOf(fns, i));
}

/** Reads `GET url` page by page, following `next_cursor`, until `limit` items or the last page. */
async function paginate(call: Call, i: number, url: string, qs: IDataObject, limit: number): Promise<IDataObject[]> {
  const listed: IDataObject[] = [];
  let cursor: string | undefined;
  do {
    const page = (await call(i, {
      method: "GET",
      url,
      qs: { ...qs, limit: Math.min(PAGE_LIMIT, limit - listed.length), ...(cursor === undefined ? {} : { cursor }) },
    })) as { data?: IDataObject[]; next_cursor?: string | null };
    listed.push(...(page.data ?? []));
    cursor = page.next_cursor ?? undefined;
  } while (cursor !== undefined && listed.length < limit);
  return listed.slice(0, limit);
}

/** Return All, or the Limit. */
function limitOf(fns: IExecuteFunctions, i: number): number {
  return (fns.getNodeParameter("returnAll", i, false) as boolean) ? Number.POSITIVE_INFINITY : (fns.getNodeParameter("limit", i, 50) as number);
}

function filePath(fns: IExecuteFunctions, i: number): string {
  const path = String(fns.getNodeParameter("path", i)).trim();
  if (!path.startsWith("/")) throw new NodeOperationError(fns.getNode(), `Path must start with "/": got "${path}".`, { itemIndex: i });
  return path;
}

async function runFile(fns: IExecuteFunctions, i: number, operation: string, call: Call): Promise<INodeExecutionData[]> {
  const space = spacePath(fns, i);
  const url = `/v2/spaces/${space}/files`;

  if (operation === "write") {
    const path = filePath(fns, i);
    const input = fns.getNodeParameter("inputType", i) as "text" | "binary";
    const options = fns.getNodeParameter("writeOptions", i, {}) as { contentType?: string; waitSeconds?: number; message?: string };
    let body: Buffer;
    let contentType: string;
    if (input === "binary") {
      const property = fns.getNodeParameter("binaryPropertyName", i) as string;
      const binary = fns.helpers.assertBinaryData(i, property);
      body = await fns.helpers.getBinaryDataBuffer(i, property);
      contentType = options.contentType || binary.mimeType || "application/octet-stream";
    } else {
      body = Buffer.from(fns.getNodeParameter("text", i) as string, "utf8");
      contentType = options.contentType || "text/plain; charset=utf-8";
    }
    const headers: IDataObject = { "Content-Type": contentType };
    if (options.waitSeconds !== undefined && options.waitSeconds > 0) headers.Prefer = `wait=${Math.min(10, Math.round(options.waitSeconds))}`;
    const qs: IDataObject = { path };
    if (options.message) qs.message = options.message;
    // The body is the file's bytes, not JSON: `json: false` sends it as is, and the response is parsed below.
    const response = await call(i, { method: "PUT", url, qs, headers, body, json: false });
    return [{ json: parseJson(response) }];
  }

  if (operation === "read") {
    const path = filePath(fns, i);
    const output = fns.getNodeParameter("readAs", i) as "text" | "binary";
    if (output === "text") {
      const options = fns.getNodeParameter("readOptions", i, {}) as { offset?: number; maxChars?: number };
      const qs: IDataObject = { path, view: "text" };
      if (options.offset !== undefined && options.offset > 0) qs.offset = options.offset;
      if (options.maxChars !== undefined && options.maxChars > 0) qs.max_chars = options.maxChars;
      const response = await call(i, { method: "GET", url, qs });
      return [{ json: { path, ...(response as IDataObject) } }];
    }
    const property = fns.getNodeParameter("binaryPropertyName", i) as string;
    const response = (await call(i, {
      method: "GET",
      url,
      qs: { path },
      json: false,
      encoding: "arraybuffer",
      returnFullResponse: true,
    })) as { body: ArrayBuffer | Buffer; headers: Record<string, string | undefined> };
    const bytes = Buffer.isBuffer(response.body) ? response.body : Buffer.from(response.body);
    const name = path.split("/").at(-1) || "file";
    const mimeType = response.headers["content-type"]?.split(";")[0]?.trim() || undefined;
    const binary = await fns.helpers.prepareBinaryData(bytes, name, mimeType);
    const etag = response.headers.etag;
    return [{ json: { path, ...(etag === undefined ? {} : { etag }) }, binary: { [property]: binary } }];
  }

  if (operation === "list") {
    const path = String(fns.getNodeParameter("folder", i, "/")).trim() || "/";
    const recursive = fns.getNodeParameter("recursive", i, false) as boolean;
    const qs: IDataObject = { path, ...(recursive ? { recursive: true } : {}) };
    const listed = await paginate(call, i, `/v2/spaces/${space}/tree`, qs, limitOf(fns, i));
    return listed.map((node) => ({ json: node }));
  }

  if (operation === "delete") {
    const path = filePath(fns, i);
    const response = await call(i, { method: "DELETE", url, qs: { path } });
    return [{ json: { path, ...(response as IDataObject) } }];
  }

  throw new NodeOperationError(fns.getNode(), `Unknown file operation "${operation}".`, { itemIndex: i });
}

async function runRetrieval(fns: IExecuteFunctions, i: number, operation: string, call: Call): Promise<INodeExecutionData[]> {
  const spaces = (fns.getNodeParameter("spaces", i, "default") as string)
    .split(",")
    .map((space) => space.trim())
    .filter((space) => space !== "");
  const scope: IDataObject = spaces.length === 0 ? {} : { space_ids: spaces };
  const post = (url: string, body: IDataObject) => call(i, { method: "POST" as IHttpRequestMethods, url, body });

  if (operation === "search") {
    const query = fit(fns.getNodeParameter("query", i) as string, REQUEST_LIMITS.searchQueryChars);
    if (query === "") throw new NodeOperationError(fns.getNode(), "Query is empty.", { itemIndex: i });
    const options = fns.getNodeParameter("searchOptions", i, {}) as { limit?: number; path?: string; includeMemory?: boolean };
    const body: IDataObject = { query, ...scope };
    if (options.limit !== undefined) body.limit = options.limit;
    if (options.path) body.path = options.path;
    if (options.includeMemory) body.include = ["memory"];
    const response = (await post("/v2/retrieval/search", body)) as { data?: IDataObject[] };
    return (response.data ?? []).map((hit) => ({ json: hit }));
  }

  if (operation === "context") {
    const task = fit(fns.getNodeParameter("task", i) as string, REQUEST_LIMITS.contextTaskChars);
    if (task === "") throw new NodeOperationError(fns.getNode(), "Task is empty.", { itemIndex: i });
    const options = fns.getNodeParameter("contextOptions", i, {}) as { budgetTokens?: number; purpose?: string };
    const body: IDataObject = { task, ...scope };
    if (options.budgetTokens !== undefined) body.budget_tokens = options.budgetTokens;
    if (options.purpose) body.purpose = options.purpose;
    return [{ json: (await post("/v2/retrieval/context", body)) as IDataObject }];
  }

  if (operation === "answer") {
    const question = fit(fns.getNodeParameter("question", i) as string, REQUEST_LIMITS.answerQuestionChars);
    if (question === "") throw new NodeOperationError(fns.getNode(), "Question is empty.", { itemIndex: i });
    const options = fns.getNodeParameter("answerOptions", i, {}) as { outputLanguage?: string };
    const body: IDataObject = { question, ...scope };
    if (options.outputLanguage) body.output_language = options.outputLanguage;
    return [{ json: (await post("/v2/retrieval/answer", body)) as IDataObject }];
  }

  throw new NodeOperationError(fns.getNode(), `Unknown retrieval operation "${operation}".`, { itemIndex: i });
}

async function runConversation(fns: IExecuteFunctions, i: number, operation: string, call: Call): Promise<INodeExecutionData[]> {
  if (operation !== "store") throw new NodeOperationError(fns.getNode(), `Unknown conversation operation "${operation}".`, { itemIndex: i });
  const space = spacePath(fns, i);
  const sessionId = String(fns.getNodeParameter("sessionId", i)).trim();
  if (sessionId === "") throw new NodeOperationError(fns.getNode(), "Session ID is empty.", { itemIndex: i });
  const messages = messagesOf(fns, i);
  const options = fns.getNodeParameter("conversationOptions", i, {}) as {
    title?: string;
    memoryInstructions?: string;
    memoryOutputLanguage?: string;
    memoryExclude?: boolean;
    redactSecrets?: boolean;
    waitSeconds?: number;
    waitForMemories?: boolean;
  };
  const body: IDataObject = { kind: "conversation", session_id: sessionId, messages };
  if (options.title) body.title = options.title;
  if (options.memoryInstructions) body.memory_instructions = options.memoryInstructions;
  if (options.memoryOutputLanguage) body.memory_output_language = options.memoryOutputLanguage;
  if (options.memoryExclude !== undefined) body.memory_exclude = options.memoryExclude;
  if (options.redactSecrets !== undefined) body.redact_secrets = options.redactSecrets;
  const headers: IDataObject = {};
  const asked = options.waitSeconds !== undefined && options.waitSeconds > 0 ? Math.round(options.waitSeconds) : 0;
  if (options.waitForMemories) {
    // The API holds a wait for memories up to 30 seconds; without a wait of its own, the option waits that long.
    headers.Prefer = `wait=${Math.min(MEMORIES_WAIT_MAX, asked || MEMORIES_WAIT_DEFAULT)}; for=memories`;
  } else if (asked > 0) {
    headers.Prefer = `wait=${Math.min(PLAIN_WAIT_MAX, asked)}`;
  }
  const response = await call(i, { method: "POST", url: `/v2/spaces/${space}/ingest`, body, headers });
  return [{ json: response as IDataObject }];
}

/** The batch's messages, from the fields or from JSON, checked before any request. */
function messagesOf(fns: IExecuteFunctions, i: number): IDataObject[] {
  const input = fns.getNodeParameter("messagesInput", i, "fields") as "fields" | "json";
  let messages: unknown;
  if (input === "json") {
    const raw = fns.getNodeParameter("messagesJson", i, "[]") as unknown;
    try {
      messages = typeof raw === "string" ? JSON.parse(raw) : raw;
    } catch {
      throw new NodeOperationError(fns.getNode(), "Messages (JSON) is not valid JSON.", { itemIndex: i });
    }
  } else {
    const ui = fns.getNodeParameter("messagesUi", i, {}) as { message?: { role: string; content: string }[] };
    messages = (ui.message ?? []).map(({ role, content }) => ({ role, content }));
  }
  if (!Array.isArray(messages)) throw new NodeOperationError(fns.getNode(), "Messages must be an array of { role, content }.", { itemIndex: i });
  if (messages.length === 0 || messages.length > MAX_MESSAGES) {
    throw new NodeOperationError(fns.getNode(), `A batch holds 1 to ${MAX_MESSAGES} messages: got ${messages.length}.`, { itemIndex: i });
  }
  messages.forEach((message, index) => {
    const role = (message as { role?: unknown } | null)?.role;
    if (typeof role !== "string" || role.trim() === "") {
      throw new NodeOperationError(fns.getNode(), `Message ${index + 1} has no role.`, { itemIndex: i });
    }
  });
  return messages as IDataObject[];
}

async function runMemory(fns: IExecuteFunctions, i: number, operation: string, call: Call): Promise<INodeExecutionData[]> {
  if (operation === "create") {
    const scope = fns.getNodeParameter("scope", i) as "project" | "agent" | "account";
    const text = String(fns.getNodeParameter("text", i)).trim();
    if (text === "") throw new NodeOperationError(fns.getNode(), "Text is empty.", { itemIndex: i });
    if (text.length > MAX_MEMORY_CHARS) {
      throw new NodeOperationError(fns.getNode(), `A memory is at most ${MAX_MEMORY_CHARS} characters: got ${text.length}.`, { itemIndex: i });
    }
    const options = fns.getNodeParameter("memoryOptions", i, {}) as { appliesWhen?: string; pinned?: boolean };
    const body: IDataObject = { scope, kind: fns.getNodeParameter("kind", i) as string, text };
    if (scope !== "account") body.space_id = spaceOf(fns, i);
    const appliesWhen = (options.appliesWhen ?? "").split(",").map((cue) => cue.trim()).filter((cue) => cue !== "");
    if (appliesWhen.length > 0) body.applies_when = appliesWhen;
    if (options.pinned !== undefined) body.pinned = options.pinned;
    return [{ json: (await call(i, { method: "POST", url: "/v2/memories", body })) as IDataObject }];
  }

  if (operation === "list") {
    const filters = fns.getNodeParameter("memoryFilters", i, {}) as {
      scope?: string;
      space?: string;
      status?: string;
      kind?: string;
      entryId?: string;
      q?: string;
    };
    const qs: IDataObject = {};
    if (filters.scope) qs.scope = filters.scope;
    if (filters.space?.trim()) qs.space_id = filters.space.trim();
    if (filters.status) qs.status = filters.status;
    if (filters.kind?.trim()) qs.kind = filters.kind.trim();
    if (filters.entryId?.trim()) qs.entry_id = filters.entryId.trim();
    if (filters.q?.trim()) qs.q = filters.q.trim();
    const listed = await paginate(call, i, "/v2/memories", qs, limitOf(fns, i));
    return listed.map((memory) => ({ json: memory }));
  }

  if (operation === "forget") {
    const memoryId = String(fns.getNodeParameter("memoryId", i)).trim();
    if (memoryId === "") throw new NodeOperationError(fns.getNode(), "Memory ID is empty.", { itemIndex: i });
    const mode = fns.getNodeParameter("mode", i, "forget") as "forget" | "erase";
    const response = await call(i, {
      method: "DELETE",
      url: `/v2/memories/${encodeURIComponent(memoryId)}`,
      ...(mode === "erase" ? { qs: { mode } } : {}),
    });
    return [{ json: response as IDataObject }];
  }

  throw new NodeOperationError(fns.getNode(), `Unknown memory operation "${operation}".`, { itemIndex: i });
}

async function runSpace(fns: IExecuteFunctions, i: number, operation: string, call: Call): Promise<INodeExecutionData[]> {
  if (operation === "list") {
    const listed = await paginate(call, i, "/v2/spaces", {}, limitOf(fns, i));
    return listed.map((space) => ({ json: space }));
  }

  if (operation === "create") {
    const name = String(fns.getNodeParameter("name", i)).trim();
    if (name === "") throw new NodeOperationError(fns.getNode(), "Name is empty.", { itemIndex: i });
    const options = fns.getNodeParameter("spaceOptions", i, {}) as { description?: string; externalId?: string };
    const body: IDataObject = { name };
    if (options.description) body.description = options.description;
    if (options.externalId?.trim()) body.external_id = options.externalId.trim();
    return [{ json: (await call(i, { method: "POST", url: "/v2/spaces", body })) as IDataObject }];
  }

  if (operation === "findByExternalId") {
    const externalId = String(fns.getNodeParameter("externalId", i)).trim();
    if (externalId === "") throw new NodeOperationError(fns.getNode(), "External ID is empty.", { itemIndex: i });
    const page = (await call(i, { method: "GET", url: "/v2/spaces", qs: { external_id: externalId } })) as { data?: IDataObject[] };
    const space = page.data?.[0];
    return space === undefined ? [] : [{ json: space }];
  }

  throw new NodeOperationError(fns.getNode(), `Unknown space operation "${operation}".`, { itemIndex: i });
}

const RESOURCES: Record<string, Run> = {
  conversation: runConversation,
  file: runFile,
  memory: runMemory,
  retrieval: runRetrieval,
  space: runSpace,
};

/**
 * The Space picker: the Spaces the key can see, a page at a time, filtered by name, ID or external ID. n8n's editor
 * does not load more pages by itself while a filter is set, so with a filter the search follows `next_cursor` until a
 * page has a match or the pages end, at most `SEARCH_MAX_PAGES` pages; the cursor of what is left goes back to the
 * editor.
 */
async function searchSpaces(this: ILoadOptionsFunctions, filter?: string, paginationToken?: string): Promise<INodeListSearchResult> {
  const credentials = await this.getCredentials(CREDENTIAL);
  const baseURL = String(credentials.baseUrl ?? "").replace(/\/+$/, "");
  const needle = filter?.trim().toLowerCase() ?? "";
  type SpacePage = { data?: { id: string; name?: string; external_id?: string | null; is_default?: boolean }[]; next_cursor?: string | null };
  let cursor = paginationToken || undefined;
  let results: INodeListSearchResult["results"] = [];
  for (let pages = 0; pages < (needle === "" ? 1 : SEARCH_MAX_PAGES); pages += 1) {
    let page: SpacePage;
    try {
      page = (await this.helpers.httpRequestWithAuthentication.call(this, CREDENTIAL, {
        method: "GET",
        baseURL,
        url: "/v2/spaces",
        qs: { limit: PAGE_LIMIT, ...(cursor ? { cursor } : {}) },
        json: true,
      })) as SpacePage;
    } catch (error) {
      throw apiError(this, error, 0);
    }
    results = (page.data ?? [])
      .filter((space) => needle === "" || [space.name, space.id, space.external_id].some((value) => value?.toLowerCase().includes(needle)))
      .map((space) => ({ name: `${space.name || space.id}${space.is_default ? " (default)" : ""}`, value: space.id }));
    cursor = page.next_cursor || undefined;
    if (results.length > 0 || cursor === undefined) break;
  }
  return { results, ...(cursor ? { paginationToken: cursor } : {}) };
}

function parseJson(response: unknown): IDataObject {
  if (typeof response === "string") return JSON.parse(response) as IDataObject;
  if (Buffer.isBuffer(response)) return JSON.parse(response.toString("utf8")) as IDataObject;
  return response as IDataObject;
}

/**
 * The API's own error (`{ "error": { "code", "message", ... } }`) as the node's error, so the editor shows Mirabase's
 * message and code, not only the HTTP status.
 */
function apiError(fns: { getNode(): INode }, error: unknown, itemIndex: number): NodeApiError {
  // n8n's httpRequestWithAuthentication wraps the HTTP error in a NodeApiError with no `response`; the error with
  // Mirabase's body is its cause.
  if (error instanceof NodeApiError && error.cause !== undefined) error = error.cause;
  const failure = error as { httpCode?: string; response?: { status?: number; data?: unknown }; message?: string };
  let data = failure.response?.data;
  if (Buffer.isBuffer(data) || data instanceof ArrayBuffer) data = Buffer.from(data as ArrayBuffer).toString("utf8");
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      // Not JSON: the status and n8n's own message stay.
    }
  }
  const body = (data as { error?: { code?: string; message?: string } } | undefined)?.error;
  const status = failure.response?.status ?? (failure.httpCode === undefined ? undefined : Number(failure.httpCode));
  const httpCode = status === undefined ? {} : { httpCode: String(status) };
  if (body?.message === undefined) return new NodeApiError(fns.getNode(), (error ?? {}) as JsonObject, { itemIndex, ...httpCode });
  // Only Mirabase's own error goes in: NodeApiError would otherwise take the description from the raw response.
  const description = body.code === undefined ? undefined : `Mirabase error code: ${body.code}`;
  return new NodeApiError(fns.getNode(), { message: body.message, ...(description === undefined ? {} : { description }), ...httpCode } as JsonObject, {
    itemIndex,
    message: body.message,
    ...(description === undefined ? {} : { description }),
    ...httpCode,
  });
}
