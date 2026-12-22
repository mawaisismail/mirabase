import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";
import {
  StreamableMcpClient,
  buildMatchLesson,
  loadLiveLesson,
  parseMcpResponse,
  saveLessonToMirabase,
} from "./arena-client.mjs";

function startMockMcpServer({ sse = false, tools = [], toolError = "", replies = {} } = {}) {
  const recordedCalls = [];
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      const msg = JSON.parse(raw);
      recordedCalls.push({ method: msg.method, params: msg.params, auth: req.headers.authorization ?? "" });
      let result = {};
      if (msg.method === "initialize") {
        result = { protocolVersion: "2025-06-18", serverInfo: { name: "mock-arena-mcp", version: "1.0.0" } };
      } else if (msg.method === "tools/list") {
        result = { tools };
      } else if (msg.method === "tools/call") {
        const data = replies[msg.params.name] ?? { ok: true, tool: msg.params.name };
        result = toolError
          ? { isError: true, content: [{ type: "text", text: toolError }] }
          : { content: [{ type: "text", text: JSON.stringify(data) }] };
      }
      const payload = JSON.stringify({ jsonrpc: "2.0", id: msg.id, result });
      if (sse) {
        res.writeHead(200, { "content-type": "text/event-stream", "mcp-session-id": "sess-sse-1" });
        res.end(`event: message\ndata: ${payload}\n\n`);
      } else {
        res.writeHead(200, { "content-type": "application/json", "mcp-session-id": "sess-json-1" });
        res.end(payload);
      }
    });
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/mcp`, recordedCalls });
    });
  });
}

test("parseMcpResponse handles JSON and SSE payloads", () => {
  const j = parseMcpResponse('{"jsonrpc":"2.0","id":1,"result":{"ok":true}}', "application/json");
  assert.equal(j.result.ok, true);

  const s = parseMcpResponse('event: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"tools":[]}}\n\n', "text/event-stream");
  assert.deepEqual(s.result.tools, []);
});

test("StreamableMcpClient discovers battle.training tools over SSE and tracks session id", async () => {
  const mock = await startMockMcpServer({
    sse: true,
    tools: [
      { name: "battle_list_seasons", description: "List arena seasons" },
      { name: "battle_get_leaderboard", description: "Fetch season leaderboard" },
    ],
  });
  try {
    const client = new StreamableMcpClient(mock.url);
    const init = await client.initialize();
    assert.equal(init.serverInfo.name, "mock-arena-mcp");
    assert.equal(client.sessionId, "sess-sse-1");

    const tools = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name), ["battle_list_seasons", "battle_get_leaderboard"]);
  } finally {
    mock.server.close();
  }
});

test("buildMatchLesson compares bot rating against house-starter baseline", () => {
  const report = buildMatchLesson(
    [
      { name: "house-starter", rating: 850, sets: 100 },
      { name: "extra-vanguard", rating: 1210, sets: 14 },
    ],
    "extra-vanguard",
  );
  assert.equal(report.aboveBaseline, true);
  assert.equal(report.rating, 1210);
  assert.equal(report.baselineRating, 850);
  assert.match(report.summary, /outperforming baseline/);
});

test("loadLiveLesson reads the active starter version when the ladder omits it", async (t) => {
  const mock = await startMockMcpServer({
    sse: true,
    replies: {
      get_ladder: { entries: [{ bot: "racer", rating: 1340, score: 1290 }] },
      get_bot: {
        name: "house-starter",
        versions: [{ active: false, rating: 1500 }, { active: true, rating: 910 }],
      },
    },
  });
  t.after(() => mock.server.close());
  const lesson = await loadLiveLesson(new StreamableMcpClient(mock.url));
  assert.equal(lesson.botName, "racer");
  assert.equal(lesson.rating, 1340);
  assert.equal(lesson.baselineRating, 910);
  assert.equal(lesson.aboveBaseline, true);
  assert.deepEqual(mock.recordedCalls.map((call) => call.params), [
    { name: "get_ladder", arguments: {} },
    { name: "get_bot", arguments: { name: "house-starter" } },
  ]);
});

test("loadLiveLesson uses one snapshot when both ratings are on the ladder", async (t) => {
  const entries = [{ bot: "house-starter", rating: 950 }, { bot: "racer", rating: 900 }];
  const mock = await startMockMcpServer({ replies: { get_ladder: { entries } } });
  t.after(() => mock.server.close());
  const lesson = await loadLiveLesson(new StreamableMcpClient(mock.url));
  assert.equal(lesson.botName, "racer");
  assert.equal(lesson.aboveBaseline, false);
  assert.equal(mock.recordedCalls.length, 1);
});

test("loadLiveLesson rejects a failed read or a missing rating", async () => {
  const client = { callTool: async () => ({ isError: true }) };
  await assert.rejects(loadLiveLesson(client), /get_ladder failed/);
  const reply = (data) => ({ content: [{ type: "text", text: JSON.stringify(data) }] });
  await assert.rejects(loadLiveLesson({ callTool: async () => reply({ entries: [] }) }), /No rated competitor/);
  const ladder = { entries: [{ bot: "racer", rating: 1000 }] };
  const profile = { name: "house-starter", versions: [{ active: false, rating: 880 }] };
  await assert.rejects(
    loadLiveLesson({ callTool: async (name) => reply(name === "get_ladder" ? ladder : profile) }),
    /No active house-starter rating/,
  );
});

test("saveLessonToMirabase writes match lesson via Mirabase MCP write tool", async () => {
  const mock = await startMockMcpServer({
    sse: false,
    tools: [{ name: "mira.files.write", description: "Write file" }],
  });
  const baseUrl = mock.url.replace(/\/mcp$/u, "");
  try {
    const res = await saveLessonToMirabase({
      mirabaseUrl: baseUrl,
      agentKey: "test-agent-key",
      path: "/tactics/lesson-1.md",
      lessonSummary: "Focus fire improved win rate vs house-starter",
    });
    assert.equal(res.saved, true);
    assert.equal(res.tool, "mira.files.write");
    const call = mock.recordedCalls.find((c) => c.method === "tools/call");
    assert.equal(call.auth, "Bearer test-agent-key");
    assert.equal(call.params.arguments.path, "/tactics/lesson-1.md");
  } finally {
    mock.server.close();
  }
});

test("saveLessonToMirabase reports a tool error instead of claiming the lesson was saved", async () => {
  const mock = await startMockMcpServer({
    tools: [{ name: "mira.files.write", description: "Write file" }],
    toolError: "403 insufficient_capability: knowledge:write",
  });
  try {
    const res = await saveLessonToMirabase({
      mirabaseUrl: mock.url.replace(/\/mcp$/u, ""),
      agentKey: "read-only-key",
      path: "/tactics/lesson.md",
      lessonSummary: "x",
    });
    assert.equal(res.saved, false);
    assert.equal(res.reason, "tool_error");
    assert.match(res.message, /insufficient_capability/u);
  } finally {
    mock.server.close();
  }
});

test("saveLessonToMirabase skips cleanly when credentials are omitted", async () => {
  const res = await saveLessonToMirabase({
    mirabaseUrl: "",
    agentKey: "",
    path: "/tactics/lesson.md",
    lessonSummary: "no-op",
  });
  assert.equal(res.saved, false);
  assert.equal(res.reason, "missing_credentials");
});

test("parseMcpResponse matches expected SSE id and ignores trailing notifications", () => {
  const sse = [
    "event: message",
    'data: {"jsonrpc":"2.0","id":3,"result":{"tools":[{"name":"get_ladder"}]}}',
    "",
    "event: message",
    'data: {"jsonrpc":"2.0","method":"notifications/message","params":{"data":"ping"}}',
    "",
  ].join("\n");
  const parsed = parseMcpResponse(sse, "TEXT/EVENT-STREAM", 3);
  assert.equal(parsed.id, 3);
  assert.deepEqual(parsed.result, { tools: [{ name: "get_ladder" }] });
  assert.throws(
    () => parseMcpResponse('data: {"jsonrpc":"2.0","id":9,"result":{}}\n', "text/event-stream", 3),
    /id mismatch/i,
  );
  assert.throws(
    () => parseMcpResponse('data: {"jsonrpc":"2.0","id":3,"error":{"code":-32000,"message":"boom"}}\n', "text/event-stream", 9),
    /id mismatch/i,
  );
  assert.throws(
    () => parseMcpResponse(
      'event: message\ndata: {"jsonrpc":"2.0","method":"notifications/message","params":{"data":"ping"}}\n\n',
      "text/event-stream",
      3,
    ),
    /missing matching JSON-RPC response/i,
  );
  assert.throws(
    () => parseMcpResponse(
      'event: message\ndata: {"jsonrpc":"2.0","id":3,"method":"sampling/createMessage","params":{}}\n\n',
      "text/event-stream",
      3,
    ),
    /missing matching JSON-RPC response/i,
  );
  const sseWithServerRequest = [
    "event: message",
    'data: {"jsonrpc":"2.0","id":3,"result":{"ok":true}}',
    "",
    "event: message",
    'data: {"jsonrpc":"2.0","id":3,"method":"sampling/createMessage","params":{}}',
    "",
  ].join("\n");
  assert.deepEqual(parseMcpResponse(sseWithServerRequest, "text/event-stream", 3).result, { ok: true });
});

test("parseMcpResponse validates JSON response id and shape when expectedId is set", () => {
  const ok = parseMcpResponse('{"jsonrpc":"2.0","id":4,"result":{"saved":true}}', "application/json", 4);
  assert.deepEqual(ok.result, { saved: true });
  const err = parseMcpResponse('{"jsonrpc":"2.0","id":4,"error":{"code":-32601,"message":"missing"}}', "application/json", 4);
  assert.equal(err.error.code, -32601);
  assert.throws(
    () => parseMcpResponse('{"jsonrpc":"2.0","id":5,"result":{"saved":true}}', "application/json", 4),
    /id mismatch/i,
  );
  assert.throws(
    () => parseMcpResponse('{"jsonrpc":"2.0","method":"notifications/message","params":{}}', "application/json", 4),
    /missing matching JSON-RPC response/i,
  );
  assert.throws(
    () => parseMcpResponse('{"jsonrpc":"2.0","id":4,"method":"sampling/createMessage","params":{}}', "application/json", 4),
    /missing matching JSON-RPC response/i,
  );
});

test("buildMatchLesson accepts get_ladder rows using bot field and rejects non-finite ratings", () => {
  const lesson = buildMatchLesson(
    [
      { bot: "driftwork-armor", rating: 1410 },
      { bot: "house-starter", rating: 1200 },
    ],
    "driftwork-armor",
  );
  assert.equal(lesson.rating, 1410);
  assert.equal(lesson.baselineRating, 1200);
  assert.equal(lesson.aboveBaseline, true);

  const nanLesson = buildMatchLesson(
    [
      { bot: "driftwork-armor", rating: Number.NaN },
      { bot: "house-starter", rating: Number.POSITIVE_INFINITY },
    ],
    "driftwork-armor",
  );
  assert.equal(nanLesson.rating, null);
  assert.equal(nanLesson.baselineRating, null);
  assert.equal(nanLesson.aboveBaseline, false);
});
