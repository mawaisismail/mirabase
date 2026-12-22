import { describe, expect, test } from "vitest";

import { HttpClient, type OperationDescriptor, usableBaseUrl } from "./http.js";
import { MirabaseConfigError } from "./errors.js";
import { Mirabase } from "./index.js";

const WHOAMI: OperationDescriptor = {
  id: "Account_whoami",
  method: "GET",
  path: "/v2/whoami",
  stage: "live",
  idempotencyKey: false,
  bodyKind: "none",
  responseKind: "json",
};

describe("HttpClient header and base URL guards", () => {
  test("per-request headers cannot replace Authorization", async () => {
    const seen: Record<string, string>[] = [];
    const client = new HttpClient({
      apiKey: "mb_live_secret",
      baseUrl: "https://api.mirabase.io",
      fetch: async (_url, init) => {
        seen.push({ ...(init?.headers as Record<string, string>) });
        return new Response(JSON.stringify({ tenant_id: "ten_1" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    });

    await client.send(
      WHOAMI,
      {},
      {
        headers: {
          Authorization: "Bearer stolen",
          authorization: "Bearer stolen-lower",
          AUTHORIZATION: "Bearer stolen-upper",
          " Authorization": "Bearer stolen-padded",
          "Authorization\t": "Bearer stolen-tab",
          "X-Trace": "1",
        },
      },
    );

    expect(seen).toHaveLength(1);
    const auth = Object.entries(seen[0] ?? {}).filter(([name]) => name.trim().toLowerCase() === "authorization");
    expect(auth).toEqual([["authorization", "Bearer mb_live_secret"]]);
    expect(seen[0]?.["x-trace"]).toBe("1");
  });

  test("operation input headers cannot replace Authorization, in any case or with padding", async () => {
    const seen: Record<string, string>[] = [];
    const client = new HttpClient({
      apiKey: "mb_live_secret",
      baseUrl: "https://api.mirabase.io",
      fetch: async (_url, init) => {
        seen.push({ ...(init?.headers as Record<string, string>) });
        return new Response(JSON.stringify({ tenant_id: "ten_1" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    });

    for (const name of ["Authorization", "authorization", "AUTHORIZATION", " Authorization", "Authorization\t"]) {
      await client.send(WHOAMI, { headers: { [name]: "Bearer stolen", "X-Trace": "1" } });
    }
    // Both sources at once.
    await client.send(
      WHOAMI,
      { headers: { authorization: "Bearer stolen-input", "X-Trace": "1" } },
      { headers: { " AUTHORIZATION ": "Bearer stolen-options" } },
    );

    expect(seen).toHaveLength(6);
    for (const headers of seen) {
      const auth = Object.entries(headers).filter(([name]) => name.trim().toLowerCase() === "authorization");
      expect(auth).toEqual([["authorization", "Bearer mb_live_secret"]]);
      expect(headers["x-trace"]).toBe("1");
    }
  });

  test("mb.raw input headers cannot replace Authorization", async () => {
    const seen: Record<string, string>[] = [];
    const mb = new Mirabase({
      apiKey: "mb_live_secret",
      baseUrl: "https://api.mirabase.io",
      fetch: async (_url, init) => {
        seen.push({ ...(init?.headers as Record<string, string>) });
        return new Response(JSON.stringify({ tenant_id: "ten_1" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    });

    // The generated types do not offer Authorization; a JavaScript caller or a cast can still pass it.
    await mb.raw.identityWhoami({ headers: { Authorization: "Bearer stolen" } } as never);

    expect(seen).toHaveLength(1);
    expect(seen[0]?.["authorization"]).toBe("Bearer mb_live_secret");
    expect(seen[0]?.["Authorization"]).toBeUndefined();
  });

  test.each([
    ["https://[::ffff:0.0.0.0]", /unspecified/u],
    ["https://[::ffff:0:0]", /unspecified/u],
    ["https://api.mirabase.io?", /query or fragment/u],
    ["https://api.mirabase.io#", /query or fragment/u],
    ["https://api.mirabase.io?#", /query or fragment/u],
  ])("usableBaseUrl rejects %s", (url, reason) => {
    expect(() => usableBaseUrl(url)).toThrow(MirabaseConfigError);
    expect(() => usableBaseUrl(url)).toThrow(reason);
  });
});
