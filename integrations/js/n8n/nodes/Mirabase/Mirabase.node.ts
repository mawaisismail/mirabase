import {
  type IDataObject,
  type IExecuteFunctions,
  type IHttpRequestMethods,
  type IHttpRequestOptions,
  type INodeExecutionData,
  type INodeType,
  type INodeTypeDescription,
  type JsonObject,
  NodeApiError,
  NodeConnectionTypes,
  NodeOperationError,
} from "n8n-workflow";

import { fileFields, fileOperations } from "./FileDescription";
import { retrievalFields, retrievalOperations } from "./RetrievalDescription";
import { fit, REQUEST_LIMITS } from "./shared/limits";

const CREDENTIAL = "mirabaseApi";

/** A page of `GET /v2/spaces/{space_id}/tree` holds at most this many items. */
const TREE_PAGE_LIMIT = 100;

export class Mirabase implements INodeType {
  description: INodeTypeDescription = {
    displayName: "Mirabase",
    name: "mirabase",
    icon: "file:mirabase.svg",
    group: ["transform"],
    version: 1,
    subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
    description: "Write and read files in a Mirabase Space, search them, and answer with citations",
    defaults: { name: "Mirabase" },
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    credentials: [{ name: CREDENTIAL, required: true }],
    properties: [
      {
        displayName: "Resource",
        name: "resource",
        type: "options",
        noDataExpression: true,
        options: [
          { name: "File", value: "file" },
          { name: "Retrieval", value: "retrieval" },
        ],
        default: "file",
      },
      ...fileOperations,
      ...fileFields,
      ...retrievalOperations,
      ...retrievalFields,
    ],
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
        const results =
          resource === "file" ? await runFile(this, i, operation, call) : await runRetrieval(this, i, operation, call);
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

/** The Space of a file operation, as a path segment: an id, `default`, or `ext:<external_id>`. */
function spacePath(fns: IExecuteFunctions, i: number): string {
  const space = String(fns.getNodeParameter("space", i, "default")).trim();
  if (space === "") throw new NodeOperationError(fns.getNode(), "Space is empty: give a Space id, ext:<external id>, or default.", { itemIndex: i });
  return encodeURIComponent(space);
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
    const returnAll = fns.getNodeParameter("returnAll", i, false) as boolean;
    const limit = returnAll ? Number.POSITIVE_INFINITY : (fns.getNodeParameter("limit", i, 50) as number);
    const listed: IDataObject[] = [];
    let cursor: string | undefined;
    do {
      const qs: IDataObject = { path, limit: Math.min(TREE_PAGE_LIMIT, limit - listed.length) };
      if (recursive) qs.recursive = true;
      if (cursor !== undefined) qs.cursor = cursor;
      const page = (await call(i, { method: "GET", url: `/v2/spaces/${space}/tree`, qs })) as { data?: IDataObject[]; next_cursor?: string };
      listed.push(...(page.data ?? []));
      cursor = page.next_cursor;
    } while (cursor !== undefined && listed.length < limit);
    return listed.slice(0, limit).map((node) => ({ json: node }));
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

function parseJson(response: unknown): IDataObject {
  if (typeof response === "string") return JSON.parse(response) as IDataObject;
  if (Buffer.isBuffer(response)) return JSON.parse(response.toString("utf8")) as IDataObject;
  return response as IDataObject;
}

/**
 * The API's own error (`{ "error": { "code", "message", ... } }`) as the node's error, so the editor shows Mirabase's
 * message and code, not only the HTTP status.
 */
function apiError(fns: IExecuteFunctions, error: unknown, itemIndex: number): NodeApiError {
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
