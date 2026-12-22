/**
 * Zero-dependency Streamable HTTP MCP client for battle.training + Mirabase memory logging.
 * Supports both JSON and SSE (text/event-stream) MCP responses.
 */

export const DEFAULT_ARENA_MCP_URL = "https://api.battle.training/mcp";
export const MCP_PROTOCOL_VERSION = "2025-06-18";
/** Mirabase's MCP tool that creates or replaces a text file in the key's Space (a new version each time). */
export const MIRABASE_WRITE_TOOL = "mira.files.write";

function isJsonRpcResponse(payload) {
  return (
    Boolean(payload) &&
    typeof payload === "object" &&
    !Array.isArray(payload) &&
    Object.hasOwn(payload, "id") &&
    !Object.hasOwn(payload, "method") &&
    (Object.hasOwn(payload, "result") || Object.hasOwn(payload, "error"))
  );
}

/**
 * Parse a Streamable HTTP MCP response body (JSON or SSE `data:` frames).
 * When `expectedId` is provided, requires a matching JSON-RPC response with
 * `result` or `error` (ignoring notifications and server requests) for both
 * SSE and JSON bodies.
 * @param {string} bodyText
 * @param {string} contentType
 * @param {number|string|null} [expectedId]
 * @returns {object}
 */
export function parseMcpResponse(bodyText, contentType = "", expectedId = null) {
  const trimmed = bodyText.trim();
  if (!trimmed) {
    throw new Error("Empty MCP response body");
  }
  const hasExpectedId = expectedId !== null && expectedId !== undefined;
  if (contentType.toLowerCase().includes("text/event-stream") || trimmed.startsWith("event:") || trimmed.startsWith("data:")) {
    const dataLines = trimmed
      .split(/\r?\n/u)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter((line) => line.length > 0 && line !== "[DONE]");
    if (dataLines.length === 0) {
      throw new Error("SSE response contained no data frames");
    }
    let matched = null;
    let lastResponse = null;
    let lastPayload = null;
    for (const chunk of dataLines) {
      const parsed = JSON.parse(chunk);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        lastPayload = parsed;
        if (isJsonRpcResponse(parsed)) {
          lastResponse = parsed;
          if (hasExpectedId && parsed.id === expectedId) {
            matched = parsed;
          }
        }
      }
    }
    if (matched !== null) return matched;
    if (hasExpectedId) {
      if (lastResponse !== null) {
        throw new Error(`SSE response id mismatch: expected ${expectedId}, got ${lastResponse.id}`);
      }
      throw new Error(`SSE response missing matching JSON-RPC response for id ${expectedId}`);
    }
    if (lastResponse !== null) return lastResponse;
    if (lastPayload === null) {
      throw new Error("SSE response contained no JSON-RPC object frames");
    }
    return lastPayload;
  }
  const parsed = JSON.parse(trimmed);
  if (hasExpectedId) {
    if (!isJsonRpcResponse(parsed)) {
      throw new Error(`JSON response missing matching JSON-RPC response for id ${expectedId}`);
    }
    if (parsed.id !== expectedId) {
      throw new Error(`JSON response id mismatch: expected ${expectedId}, got ${parsed.id}`);
    }
  }
  return parsed;
}

/**
 * Minimal Streamable HTTP MCP client.
 */
export class StreamableMcpClient {
  constructor(url, { token = "", fetchImpl = fetch, timeoutMs = 15000 } = {}) {
    this.url = url;
    this.token = token;
    this.fetchImpl = fetchImpl;
    this.timeoutMs = timeoutMs;
    this.sessionId = null;
    this.nextId = 1;
  }

  async rpc(method, params = {}) {
    const headers = {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": MCP_PROTOCOL_VERSION,
    };
    if (this.token) {
      headers.authorization = `Bearer ${this.token}`;
    }
    if (this.sessionId) {
      headers["mcp-session-id"] = this.sessionId;
    }

    const requestId = this.nextId++;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(this.url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: requestId,
          method,
          params,
        }),
        signal: controller.signal,
      });

      const sid = response.headers.get("mcp-session-id");
      if (sid) {
        this.sessionId = sid;
      }

      const text = await response.text();
      if (!response.ok) {
        throw new Error(`MCP ${method} failed: HTTP ${response.status} ${text.slice(0, 200)}`);
      }

      const payload = parseMcpResponse(text, response.headers.get("content-type") ?? "", requestId);
      if (payload.error) {
        throw new Error(`MCP ${method} error ${payload.error.code}: ${payload.error.message}`);
      }
      return payload.result;
    } finally {
      clearTimeout(timer);
    }
  }

  async initialize(clientName = "mirabase-battle-training-example") {
    return this.rpc("initialize", {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: clientName, version: "1.0.0" },
    });
  }

  async listTools() {
    const result = await this.rpc("tools/list", {});
    return Array.isArray(result?.tools) ? result.tools : [];
  }

  async callTool(name, args = {}) {
    return this.rpc("tools/call", { name, arguments: args });
  }
}

/**
 * Summarize a battle.training leaderboard snapshot into a compact tactical memory note.
 * @param {Array<{name?: string, rating?: number, sets?: number}>} bots
 * @param {string} botName
 * @returns {{botName: string, rating: number|null, baselineRating: number|null, aboveBaseline: boolean, summary: string}}
 */
export function buildMatchLesson(bots, botName) {
  const list = Array.isArray(bots) ? bots : [];
  const needle = String(botName ?? "").toLowerCase();
  const handleOf = (row) => String(row?.bot ?? row?.name ?? "").toLowerCase();
  const target = needle ? list.find((b) => handleOf(b) === needle) ?? null : null;
  const baseline = list.find((b) => handleOf(b) === "house-starter") ?? null;
  const rating = target && Number.isFinite(target.rating) ? target.rating : null;
  const baselineRating = baseline && Number.isFinite(baseline.rating) ? baseline.rating : null;
  const aboveBaseline = rating !== null && baselineRating !== null ? rating > baselineRating : false;

  const summary = [
    `Bot: ${botName}`,
    `Rating: ${rating ?? "unranked"}`,
    `Baseline (house-starter): ${baselineRating ?? "unknown"}`,
    `Status: ${aboveBaseline ? "outperforming baseline" : "needs tactical iteration"}`,
  ].join(" | ");

  return { botName, rating, baselineRating, aboveBaseline, summary };
}

// The arena sends JSON in an MCP text block. A tool error can also arrive
// in a successful HTTP response.
async function readArenaTool(client, name, args = {}) {
  const result = await client.callTool(name, args);
  if (result?.isError) throw new Error(`battle.training ${name} failed`);
  const text = result?.content?.find((part) => part.type === "text")?.text;
  if (!text) throw new Error(`battle.training ${name} returned no data`);
  return JSON.parse(text);
}

/** Compare the first rated competitor on the public ladder with the starter. */
export async function loadLiveLesson(client) {
  const { entries } = await readArenaTool(client, "get_ladder");
  const starter = "house-starter";
  const leader = entries?.find(
    (row) => row.bot && !row.house && row.bot !== starter && Number.isFinite(row.rating),
  );
  if (!leader) throw new Error("No rated competitor on the battle.training ladder");

  // The public ladder is capped. A profile also lists retired versions,
  // whose ratings no longer represent the bot on the ladder.
  let baseline = entries.find((row) => row.bot === starter)?.rating;
  if (!Number.isFinite(baseline)) {
    const profile = await readArenaTool(client, "get_bot", { name: starter });
    baseline = profile.versions?.find((version) => version.active)?.rating;
    if (profile.name !== starter || !Number.isFinite(baseline)) {
      throw new Error("No active house-starter rating on battle.training");
    }
  }
  return buildMatchLesson(
    [{ name: leader.bot, rating: leader.rating }, { name: starter, rating: baseline }],
    leader.bot,
  );
}

/**
 * Persist a tactical lesson into a Mirabase Space via its Streamable HTTP MCP endpoint.
 */
export async function saveLessonToMirabase({ mirabaseUrl, agentKey, path, lessonSummary, fetchImpl = fetch }) {
  if (!mirabaseUrl || !agentKey) {
    return { saved: false, reason: "missing_credentials" };
  }
  const endpoint = `${mirabaseUrl.replace(/\/$/u, "")}/mcp`;
  const client = new StreamableMcpClient(endpoint, { token: agentKey, fetchImpl });
  await client.initialize("battle-training-memory-sync");
  const tools = await client.listTools();
  if (!tools.some((t) => t.name === MIRABASE_WRITE_TOOL)) {
    return { saved: false, reason: "no_write_tool_found", availableTools: tools.map((t) => t.name) };
  }
  const result = await client.callTool(MIRABASE_WRITE_TOOL, { path, content: lessonSummary });
  if (result?.isError) {
    const text = (result.content ?? []).map((part) => part?.text ?? "").join(" ").trim();
    return { saved: false, reason: "tool_error", tool: MIRABASE_WRITE_TOOL, message: text.slice(0, 300) };
  }
  return { saved: true, tool: MIRABASE_WRITE_TOOL, result };
}
