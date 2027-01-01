/**
 * Runs the node the way n8n does, without n8n: a stand-in for `IExecuteFunctions` whose
 * `httpRequestWithAuthentication` applies the credential's `authenticate` header and sends a real request to the SDK's
 * fake server (`sdk/test-support/fake-developer-server.ts`). Only what the node uses is implemented.
 */
import {
  type IBinaryData,
  type IDataObject,
  type IExecuteFunctions,
  type IHttpRequestOptions,
  type ILoadOptionsFunctions,
  type INode,
  type INodeExecutionData,
  type INodeListSearchResult,
  type IPollFunctions,
  type JsonObject,
  NodeApiError,
} from "n8n-workflow";

import { MirabaseApi } from "../credentials/MirabaseApi.credentials";
import { Mirabase } from "../nodes/Mirabase/Mirabase.node";
import { MirabaseTrigger } from "../nodes/MirabaseTrigger/MirabaseTrigger.node";

export { apiError, FakeDeveloperServer, type RecordedRequest } from "../../../../sdk/test-support/fake-developer-server";

export const API_KEY = "mb_test_key";

/** The HTTP error under n8n's NodeApiError for a response with an error status: the status, and the body under `response.data`. */
export class HttpFailure extends Error {
  constructor(
    readonly httpCode: string,
    readonly response: { status: number; data: unknown },
  ) {
    super(`Request failed with status code ${httpCode}`);
  }
}

const NODE: INode = {
  id: "node-1",
  name: "Mirabase",
  type: "@mirabase/n8n-nodes-mirabase.mirabase",
  typeVersion: 1,
  position: [0, 0],
  parameters: {},
};

/** The value of a parameter, from a dotted path into `parameters`, or the node's default. */
function parameterOf(parameters: IDataObject, name: string, fallback: unknown): unknown {
  return name in parameters ? parameters[name] : fallback;
}

/** `={{$credentials.apiKey}}`-style templates, as n8n resolves them for these two credential fields. */
function resolveTemplate(template: string, credentials: IDataObject): string {
  if (!template.startsWith("=")) return template;
  return template.slice(1).replace(/\{\{(.*?)\}\}/g, (_, code: string) =>
    String(new Function("$credentials", `return (${code});`)(credentials)),
  );
}

async function send(options: IHttpRequestOptions, credentials: IDataObject): Promise<unknown> {
  const auth = new MirabaseApi().authenticate;
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(auth.properties.headers ?? {})) headers[name] = resolveTemplate(String(value), credentials);
  for (const [name, value] of Object.entries(options.headers ?? {})) headers[name] = String(value);

  const url = new URL(`${options.baseURL ?? ""}${options.url}`);
  for (const [name, value] of Object.entries((options.qs ?? {}) as IDataObject)) {
    if (value !== undefined) url.searchParams.set(name, String(value));
  }

  let body: BodyInit | undefined;
  if (Buffer.isBuffer(options.body)) body = new Uint8Array(options.body);
  else if (options.body !== undefined) {
    body = JSON.stringify(options.body);
    headers["Content-Type"] ??= "application/json";
  }

  const response = await fetch(url, { method: options.method ?? "GET", headers, ...(body === undefined ? {} : { body }) });
  const bytes = Buffer.from(await response.arrayBuffer());
  const responseHeaders = Object.fromEntries(response.headers.entries());
  const parse = () => {
    const text = bytes.toString("utf8");
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  };
  if (!response.ok) throw new HttpFailure(String(response.status), { status: response.status, data: parse() });
  const parsed = options.encoding === "arraybuffer" ? bytes : options.json === true ? parse() : bytes.toString("utf8");
  return options.returnFullResponse ? { body: parsed, headers: responseHeaders, statusCode: response.status } : parsed;
}

export interface Run {
  readonly items: INodeExecutionData[];
  /** The requests the node sent, with the credential's header applied. */
  readonly sent: IHttpRequestOptions[];
}

/**
 * Runs the node once over `input`, with the same parameters for every item, as an n8n workflow run would.
 * `continueOnFail` turns an item's error into an output item, as the node setting of that name does.
 */
export async function run(
  baseUrl: string,
  parameters: IDataObject,
  input: INodeExecutionData[] = [{ json: {} }],
  options: { continueOnFail?: boolean; apiKey?: string } = {},
): Promise<Run> {
  const credentials: IDataObject = { apiKey: options.apiKey ?? API_KEY, baseUrl };
  const sent: IHttpRequestOptions[] = [];
  const fns = {
    getInputData: () => input,
    getNode: () => NODE,
    getCredentials: async () => credentials,
    getNodeParameter: (name: string, _item: number, fallback?: unknown, options?: { extractValue?: boolean }) => {
      const value = parameterOf(parameters, name, fallback);
      if (value === undefined) throw new Error(`No parameter "${name}" and no default`);
      // A resource locator's value is `{ __rl, mode, value }`; n8n hands over `value` alone with `extractValue`.
      if (options?.extractValue && typeof value === "object" && value !== null && "__rl" in value) return (value as unknown as { value: unknown }).value;
      return value;
    },
    continueOnFail: () => options.continueOnFail ?? false,
    helpers: {
      httpRequestWithAuthentication: async (credential: string, request: IHttpRequestOptions) => {
        if (credential !== "mirabaseApi") throw new Error(`Unexpected credential ${credential}`);
        sent.push(request);
        try {
          return await send(request, credentials);
        } catch (error) {
          // As n8n 2.50 does: the HTTP error is wrapped in a NodeApiError, and kept as its cause.
          throw new NodeApiError(NODE, error as JsonObject);
        }
      },
      assertBinaryData: (item: number, property: string): IBinaryData => {
        const binary = input[item]?.binary?.[property];
        if (binary === undefined) throw new Error(`No binary data in "${property}"`);
        return binary;
      },
      getBinaryDataBuffer: async (item: number, property: string) =>
        Buffer.from(input[item]?.binary?.[property]?.data ?? "", "base64"),
      prepareBinaryData: async (data: Buffer, fileName?: string, mimeType?: string): Promise<IBinaryData> => ({
        data: data.toString("base64"),
        mimeType: mimeType ?? "application/octet-stream",
        ...(fileName === undefined ? {} : { fileName }),
      }),
    },
  } as unknown as IExecuteFunctions;
  const [items] = await new Mirabase().execute.call(fns);
  return { items: items ?? [], sent };
}

/**
 * Runs the Space picker's search as the editor does: a stand-in for `ILoadOptionsFunctions` with the same credential
 * and request helper as `run`.
 */
export async function searchSpaces(
  baseUrl: string,
  filter?: string,
  paginationToken?: string,
): Promise<{ result: INodeListSearchResult; sent: IHttpRequestOptions[] }> {
  const credentials: IDataObject = { apiKey: API_KEY, baseUrl };
  const sent: IHttpRequestOptions[] = [];
  const fns = {
    getNode: () => NODE,
    getCredentials: async () => credentials,
    helpers: {
      httpRequestWithAuthentication: async (_credential: string, request: IHttpRequestOptions) => {
        sent.push(request);
        try {
          return await send(request, credentials);
        } catch (error) {
          throw new NodeApiError(NODE, error as JsonObject);
        }
      },
    },
  } as unknown as ILoadOptionsFunctions;
  const result = await new Mirabase().methods.listSearch.searchSpaces.call(fns, filter, paginationToken);
  return { result, sent };
}

/** A Space picked from the list, as the editor stores a resource locator. */
export const pickedSpace = (value: string) => ({ __rl: true, mode: "list", value });

/** An input item that carries a file under `data`, as a Read Binary File node would hand it over. */
export const binaryItem = (content: string, mimeType: string, fileName: string): INodeExecutionData => ({
  json: {},
  binary: { data: { data: Buffer.from(content).toString("base64"), mimeType, fileName } },
});

export interface Poll {
  /** What the poll emitted: `null` when it started no execution. */
  readonly emitted: INodeExecutionData[][] | null;
  readonly sent: IHttpRequestOptions[];
}

/**
 * Runs one poll of the trigger as n8n's poll loop does: `staticData` is the node's static data, kept between polls by
 * passing the same object again. `mode` is `trigger` for an active workflow and `manual` for Fetch Test Event.
 */
export async function poll(
  baseUrl: string,
  parameters: IDataObject,
  staticData: IDataObject,
  options: { mode?: "trigger" | "manual"; budgetMs?: number } = {},
): Promise<Poll> {
  const credentials: IDataObject = { apiKey: API_KEY, baseUrl };
  const sent: IHttpRequestOptions[] = [];
  const fns = {
    getNode: () => ({ ...NODE, name: "Mirabase Trigger", type: "@mirabase/n8n-nodes-mirabase.mirabaseTrigger" }),
    getCredentials: async () => credentials,
    getMode: () => options.mode ?? "trigger",
    getPollBudgetMs: () => options.budgetMs ?? 300_000,
    getWorkflowStaticData: (type: string) => {
      if (type !== "node") throw new Error(`Unexpected static data ${type}`);
      return staticData;
    },
    getNodeParameter: (name: string, fallback?: unknown, opts?: { extractValue?: boolean }) => {
      const value = parameterOf(parameters, name, fallback);
      if (value === undefined) throw new Error(`No parameter "${name}" and no default`);
      if (opts?.extractValue && typeof value === "object" && value !== null && "__rl" in value) return (value as unknown as { value: unknown }).value;
      return value;
    },
    helpers: {
      httpRequestWithAuthentication: async (credential: string, request: IHttpRequestOptions) => {
        if (credential !== "mirabaseApi") throw new Error(`Unexpected credential ${credential}`);
        sent.push(request);
        try {
          return await send(request, credentials);
        } catch (error) {
          throw new NodeApiError(NODE, error as JsonObject);
        }
      },
    },
  } as unknown as IPollFunctions;
  const emitted = await new MirabaseTrigger().poll.call(fns);
  return { emitted, sent };
}
