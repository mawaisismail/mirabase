import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { FakeDeveloperServer } from "../../test-support/fake-developer-server.js";
import type { ClientContext } from "./context.js";
import { MirabaseError } from "./errors.js";
import { DeveloperOperations } from "./generated/operations.js";
import { HttpClient } from "./http.js";
import { byteSourceOf, uploadLargeFile } from "./uploads.js";

const UPLOADS = "/v2/spaces/spc_default/uploads";
const wrote = { entry: { id: "ent_1" }, version_id: "ver_1", version_created: true };

let server: FakeDeveloperServer;
let context: ClientContext;

beforeEach(async () => {
  server = (await new FakeDeveloperServer().start()).withDefaultSpace();
  const http = new HttpClient({ apiKey: "mb_live_test", baseUrl: server.url, sleep: async () => undefined });
  const ops = new DeveloperOperations(http.send);
  context = {
    http,
    ops,
    spaceId: async () => "spc_default",
    pinnedSpace: undefined,
  };
});

afterEach(() => server.stop());

describe("uploadLargeFile guards", () => {
  const source = byteSourceOf(new TextEncoder().encode("abcdef"));

  test("rejects non-positive or non-integer part_size and aborts the session", async () => {
    for (const partSize of [0, -4, 1.5, Number.NaN]) {
      server.requests.length = 0;
      server
        .queue("POST", UPLOADS, {
          status: 201,
          json: { id: "upl_bad_size", path: "/big.bin", part_size: partSize, expires_at: "2026-11-07T00:00:00Z" },
        })
        .route("POST", "/v2/uploads/upl_bad_size/abort", { status: 204 });

      const error = await uploadLargeFile(context, "spc_default", "/big.bin", source, {}).catch(
        (caught: unknown) => caught,
      );
      expect(error).toBeInstanceOf(MirabaseError);
      expect((error as MirabaseError).code).toBe("invalid_response");
      expect(server.to("POST", "/v2/uploads/upl_bad_size/parts")).toHaveLength(0);
      expect(server.to("POST", "/v2/uploads/upl_bad_size/abort")).toHaveLength(1);
    }
  });

  test("rejects out-of-range or non-integer part numbers before uploading and aborts", async () => {
    for (const partNumber of [0, -1, 5, 1.5]) {
      server.requests.length = 0;
      server
        .queue("POST", UPLOADS, {
          status: 201,
          json: { id: "upl_bad_part", path: "/big.bin", part_size: 4, expires_at: "2026-11-07T00:00:00Z" },
        })
        .queue("POST", "/v2/uploads/upl_bad_part/parts", {
          json: {
            data: [{ part_number: partNumber, url: `${server.url}/store/p` }],
            expires_at: "2026-11-07T00:00:00Z",
            required_headers: {},
          },
        })
        .route("PUT", "/store/p", { headers: { ETag: '"e"' } })
        .route("POST", "/v2/uploads/upl_bad_part/abort", { status: 204 });

      const error = await uploadLargeFile(context, "spc_default", "/big.bin", source, {}).catch(
        (caught: unknown) => caught,
      );
      expect(error).toBeInstanceOf(MirabaseError);
      expect((error as MirabaseError).code).toBe("invalid_response");
      expect(server.to("PUT", "/store/p")).toHaveLength(0);
      expect(server.to("POST", "/v2/uploads/upl_bad_part/abort")).toHaveLength(1);
    }
  });

  test("uses refreshed required_headers when re-signing an expired part URL after 403", async () => {
    server
      .route("POST", UPLOADS, {
        status: 201,
        json: { id: "upl_403", path: "/big.bin", part_size: 8, expires_at: "2026-11-07T00:00:00Z" },
      })
      .queue("POST", "/v2/uploads/upl_403/parts", {
        json: {
          data: [{ part_number: 1, url: `${server.url}/store/old` }],
          expires_at: "2026-11-07T00:00:00Z",
          required_headers: { "x-upload-token": "stale" },
        },
      })
      .queue("POST", "/v2/uploads/upl_403/parts", {
        json: {
          data: [{ part_number: 1, url: `${server.url}/store/new` }],
          expires_at: "2026-11-07T00:00:00Z",
          required_headers: { "x-upload-token": "fresh" },
        },
      })
      .route("PUT", "/store/old", { status: 403, text: "expired" })
      .route("PUT", "/store/new", (request) =>
        request.headers["x-upload-token"] === "fresh"
          ? { headers: { ETag: '"etag-1"' } }
          : { status: 403, text: "wrong token" },
      )
      .route("POST", "/v2/uploads/upl_403/complete", { json: wrote })
      .route("POST", "/v2/uploads/upl_403/abort", { status: 204 });

    const result = await uploadLargeFile(context, "spc_default", "/big.bin", source, {});
    expect(result).toEqual(wrote);
    const puts = server.to("PUT", "/store/new");
    expect(puts).toHaveLength(1);
    expect(puts[0]?.headers["x-upload-token"]).toBe("fresh");
  });

  test("combines received receipts with out-of-order missing targets and completes ascending", async () => {
    const content = new TextEncoder().encode("abcdefghij");
    server
      .queue("POST", UPLOADS, {
        status: 201,
        json: { id: "upl_mixed", path: "/big.bin", part_size: 4, expires_at: "2026-11-07T00:00:00Z" },
      })
      .queue("POST", "/v2/uploads/upl_mixed/parts", {
        json: {
          data: [
            { part_number: 3, url: `${server.url}/store/p3` },
            { part_number: 1, url: `${server.url}/store/p1` },
          ],
          received: [{ part_number: 2, etag: '"e2"' }],
          expires_at: "2026-11-07T00:00:00Z",
          required_headers: { "content-type": "application/octet-stream" },
        },
      })
      .route("PUT", "/store/p1", { headers: { ETag: '"e1"' } })
      .route("PUT", "/store/p2", { headers: { ETag: '"e2-bad"' } })
      .route("PUT", "/store/p3", { headers: { ETag: '"e3"' } })
      .route("POST", "/v2/uploads/upl_mixed/complete", { json: wrote });

    const result = await uploadLargeFile(context, "spc_default", "/big.bin", byteSourceOf(content), {});
    expect(result).toEqual(wrote);
    expect(server.to("PUT", "/store/p1")[0]?.body?.toString()).toBe("abcd");
    expect(server.to("PUT", "/store/p2")).toHaveLength(0);
    expect(server.to("PUT", "/store/p3")[0]?.body?.toString()).toBe("ij");
    const completeBody = JSON.parse(String(server.to("POST", "/v2/uploads/upl_mixed/complete")[0]?.body));
    expect(completeBody.parts).toEqual([
      { part_number: 1, etag: '"e1"' },
      { part_number: 2, etag: '"e2"' },
      { part_number: 3, etag: '"e3"' },
    ]);
  });

  test("completes a fully received upload without PUTs or required_headers", async () => {
    const content = new TextEncoder().encode("abcdefghij");
    server
      .queue("POST", UPLOADS, {
        status: 201,
        json: { id: "upl_done", path: "/big.bin", part_size: 4, expires_at: "2026-11-07T00:00:00Z" },
      })
      .queue("POST", "/v2/uploads/upl_done/parts", {
        json: {
          data: [],
          received: [
            { part_number: 3, etag: '"e3"' },
            { part_number: 1, etag: '"e1"' },
            { part_number: 2, etag: '"e2"' },
          ],
          expires_at: "2026-11-07T00:00:00Z",
        },
      })
      .route("PUT", "/store/p1", { headers: { ETag: '"unexpected"' } })
      .route("POST", "/v2/uploads/upl_done/complete", { json: wrote });

    const result = await uploadLargeFile(context, "spc_default", "/big.bin", byteSourceOf(content), {});
    expect(result).toEqual(wrote);
    expect(server.requests.filter((r) => r.method === "PUT")).toHaveLength(0);
    const completeBody = JSON.parse(String(server.to("POST", "/v2/uploads/upl_done/complete")[0]?.body));
    expect(completeBody.parts).toEqual([
      { part_number: 1, etag: '"e1"' },
      { part_number: 2, etag: '"e2"' },
      { part_number: 3, etag: '"e3"' },
    ]);
  });

  test("fails with upload_incomplete before uploading when a part is missing", async () => {
    const content = new TextEncoder().encode("abcdefghij");
    server
      .queue("POST", UPLOADS, {
        status: 201,
        json: { id: "upl_missing", path: "/big.bin", part_size: 4, expires_at: "2026-11-07T00:00:00Z" },
      })
      .queue("POST", "/v2/uploads/upl_missing/parts", {
        json: {
          data: [{ part_number: 2, url: `${server.url}/store/p2` }],
          received: [{ part_number: 1, etag: '"e1"' }],
          expires_at: "2026-11-07T00:00:00Z",
          required_headers: {},
        },
      })
      .route("PUT", "/store/p2", { headers: { ETag: '"e2"' } })
      .route("POST", "/v2/uploads/upl_missing/complete", { json: wrote })
      .route("POST", "/v2/uploads/upl_missing/abort", { status: 204 });

    const error = await uploadLargeFile(context, "spc_default", "/big.bin", byteSourceOf(content), {}).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(MirabaseError);
    expect((error as MirabaseError).code).toBe("upload_incomplete");
    expect(server.to("PUT", "/store/p2")).toHaveLength(0);
    expect(server.to("POST", "/v2/uploads/upl_missing/complete")).toHaveLength(0);
    expect(server.to("POST", "/v2/uploads/upl_missing/abort")).toHaveLength(1);
  });

  test("rejects conflicting, unrequested, out-of-range, and empty multipart entries", async () => {
    const cases: Array<{ name: string; data: unknown[]; received: unknown[]; size?: number }> = [
      {
        name: "part in both received and data",
        data: [
          { part_number: 1, url: `${server.url}/store/p1` },
          { part_number: 2, url: `${server.url}/store/p2` },
        ],
        received: [{ part_number: 1, etag: '"e1"' }],
      },
      {
        name: "conflicting received etags",
        data: [{ part_number: 2, url: `${server.url}/store/p2` }],
        received: [
          { part_number: 1, etag: '"e1"' },
          { part_number: 1, etag: '"e1-other"' },
        ],
      },
      {
        name: "conflicting target urls",
        data: [
          { part_number: 1, url: `${server.url}/store/p1-a` },
          { part_number: 1, url: `${server.url}/store/p1-b` },
          { part_number: 2, url: `${server.url}/store/p2` },
        ],
        received: [],
      },
      {
        name: "out-of-range received part",
        data: [{ part_number: 1, url: `${server.url}/store/p1` }],
        received: [{ part_number: 3, etag: '"e3"' }],
      },
      {
        name: "unrequested part in second-batch boundary",
        size: 132,
        data: [],
        received: [{ part_number: 33, etag: '"e33"' }],
      },
      {
        name: "empty received etag",
        data: [{ part_number: 2, url: `${server.url}/store/p2` }],
        received: [{ part_number: 1, etag: "   " }],
      },
      {
        name: "empty target url",
        data: [{ part_number: 1, url: " " }],
        received: [{ part_number: 2, etag: '"e2"' }],
      },
    ];
    for (const entry of cases) {
      server.requests.length = 0;
      const body = new Uint8Array(entry.size ?? 6);
      server
        .queue("POST", UPLOADS, {
          status: 201,
          json: { id: "upl_bad_plan", path: "/big.bin", part_size: 4, expires_at: "2026-11-07T00:00:00Z" },
        })
        .queue("POST", "/v2/uploads/upl_bad_plan/parts", {
          json: {
            data: entry.data,
            received: entry.received,
            expires_at: "2026-11-07T00:00:00Z",
            required_headers: {},
          },
        })
        .route("PUT", "/store/p1", { headers: { ETag: '"e1"' } })
        .route("PUT", "/store/p2", { headers: { ETag: '"e2"' } })
        .route("POST", "/v2/uploads/upl_bad_plan/complete", { json: wrote })
        .route("POST", "/v2/uploads/upl_bad_plan/abort", { status: 204 });

      const error = await uploadLargeFile(context, "spc_default", "/big.bin", byteSourceOf(body), {}).catch(
        (caught: unknown) => caught,
      );
      expect(error, entry.name).toBeInstanceOf(MirabaseError);
      expect((error as MirabaseError).code, entry.name).toBe("invalid_response");
      expect(server.requests.filter((r) => r.method === "PUT"), entry.name).toHaveLength(0);
      expect(server.to("POST", "/v2/uploads/upl_bad_plan/complete"), entry.name).toHaveLength(0);
      expect(server.to("POST", "/v2/uploads/upl_bad_plan/abort"), entry.name).toHaveLength(1);
    }
  });

  test("deduplicates identical received receipts and target urls", async () => {
    const content = new TextEncoder().encode("abcdefgh");
    server
      .queue("POST", UPLOADS, {
        status: 201,
        json: { id: "upl_dup", path: "/big.bin", part_size: 4, expires_at: "2026-11-07T00:00:00Z" },
      })
      .queue("POST", "/v2/uploads/upl_dup/parts", {
        json: {
          data: [
            { part_number: 2, url: `${server.url}/store/p2` },
            { part_number: 2, url: `${server.url}/store/p2` },
          ],
          received: [
            { part_number: 1, etag: '"e1"' },
            { part_number: 1, etag: '"e1"' },
          ],
          expires_at: "2026-11-07T00:00:00Z",
          required_headers: {},
        },
      })
      .route("PUT", "/store/p2", { headers: { ETag: '"e2"' } })
      .route("POST", "/v2/uploads/upl_dup/complete", { json: wrote });

    await expect(uploadLargeFile(context, "spc_default", "/big.bin", byteSourceOf(content), {})).resolves.toEqual(wrote);
    expect(server.to("PUT", "/store/p2")).toHaveLength(1);
    const completeBody = JSON.parse(String(server.to("POST", "/v2/uploads/upl_dup/complete")[0]?.body));
    expect(completeBody.parts).toEqual([
      { part_number: 1, etag: '"e1"' },
      { part_number: 2, etag: '"e2"' },
    ]);
  });

  test("accepts a refreshed receipt after 403 without uploading again", async () => {
    server
      .queue("POST", UPLOADS, {
        status: 201,
        json: { id: "upl_403_rcpt", path: "/big.bin", part_size: 4, expires_at: "2026-11-07T00:00:00Z" },
      })
      .queue("POST", "/v2/uploads/upl_403_rcpt/parts", {
        json: {
          data: [{ part_number: 1, url: `${server.url}/store/old` }],
          received: [{ part_number: 2, etag: '"e2"' }],
          expires_at: "2026-11-07T00:00:00Z",
          required_headers: {},
        },
      })
      .queue("POST", "/v2/uploads/upl_403_rcpt/parts", {
        json: {
          data: [],
          received: [{ part_number: 1, etag: '"e1-received"' }],
          expires_at: "2026-11-07T00:00:00Z",
          required_headers: {},
        },
      })
      .route("PUT", "/store/old", { status: 403, text: "expired" })
      .route("POST", "/v2/uploads/upl_403_rcpt/complete", { json: wrote })
      .route("POST", "/v2/uploads/upl_403_rcpt/abort", { status: 204 });

    const result = await uploadLargeFile(context, "spc_default", "/big.bin", source, {});
    expect(result).toEqual(wrote);
    expect(server.to("PUT", "/store/old")).toHaveLength(1);
    const completeBody = JSON.parse(String(server.to("POST", "/v2/uploads/upl_403_rcpt/complete")[0]?.body));
    expect(completeBody.parts).toEqual([
      { part_number: 1, etag: '"e1-received"' },
      { part_number: 2, etag: '"e2"' },
    ]);
    expect(server.to("POST", "/v2/uploads/upl_403_rcpt/abort")).toHaveLength(0);
  });

  test("rejects a conflicting refresh response after 403 and aborts", async () => {
    server
      .queue("POST", UPLOADS, {
        status: 201,
        json: { id: "upl_403_bad", path: "/big.bin", part_size: 4, expires_at: "2026-11-07T00:00:00Z" },
      })
      .queue("POST", "/v2/uploads/upl_403_bad/parts", {
        json: {
          data: [{ part_number: 1, url: `${server.url}/store/old` }],
          received: [],
          expires_at: "2026-11-07T00:00:00Z",
          required_headers: {},
        },
      })
      .queue("POST", "/v2/uploads/upl_403_bad/parts", {
        json: {
          data: [{ part_number: 1, url: `${server.url}/store/new` }],
          received: [{ part_number: 1, etag: '"e1"' }],
          expires_at: "2026-11-07T00:00:00Z",
          required_headers: {},
        },
      })
      .route("PUT", "/store/old", { status: 403, text: "expired" })
      .route("POST", "/v2/uploads/upl_403_bad/complete", { json: wrote })
      .route("POST", "/v2/uploads/upl_403_bad/abort", { status: 204 });

    const error = await uploadLargeFile(
      context,
      "spc_default",
      "/big.bin",
      byteSourceOf(new TextEncoder().encode("abcd")),
      {},
    ).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(MirabaseError);
    expect((error as MirabaseError).code).toBe("invalid_response");
    expect((error as MirabaseError).retryable).toBe(false);
    expect(server.to("POST", "/v2/uploads/upl_403_bad/complete")).toHaveLength(0);
    expect(server.to("POST", "/v2/uploads/upl_403_bad/abort")).toHaveLength(1);
  });

  test("rejects empty or whitespace-only ETag from a part PUT and aborts", async () => {
    for (const etag of ["", "   "]) {
      server.requests.length = 0;
      server
        .queue("POST", UPLOADS, {
          status: 201,
          json: { id: "upl_no_etag", path: "/big.bin", part_size: 4, expires_at: "2026-11-07T00:00:00Z" },
        })
        .queue("POST", "/v2/uploads/upl_no_etag/parts", {
          json: {
            data: [{ part_number: 1, url: `${server.url}/store/p1` }],
            received: [],
            expires_at: "2026-11-07T00:00:00Z",
            required_headers: {},
          },
        })
        .route("PUT", "/store/p1", { headers: { ETag: etag } })
        .route("POST", "/v2/uploads/upl_no_etag/complete", { json: wrote })
        .route("POST", "/v2/uploads/upl_no_etag/abort", { status: 204 });

      const error = await uploadLargeFile(
        context,
        "spc_default",
        "/big.bin",
        byteSourceOf(new TextEncoder().encode("abcd")),
        {},
      ).catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(MirabaseError);
      expect((error as MirabaseError).code).toBe("upload_part_no_etag");
      expect((error as MirabaseError).retryable).toBe(false);
      expect(server.to("POST", "/v2/uploads/upl_no_etag/complete")).toHaveLength(0);
      expect(server.to("POST", "/v2/uploads/upl_no_etag/abort")).toHaveLength(1);
    }
  });
});
