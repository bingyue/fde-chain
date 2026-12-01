import { beforeAll, afterAll, beforeEach, it, expect, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { privateKeyToAccount } from "viem/accounts";
import { SiweMessage } from "siwe";
const state = vi.hoisted(() => ({
  cookies: new Map<
    string,
    { value: string; options?: Record<string, unknown> }
  >(),
  pg: null as unknown as PGlite,
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => state.cookies.get(name),
    set: (name: string, value: string, options: Record<string, unknown>) =>
      state.cookies.set(name, { value, options }),
    delete: (name: string) => state.cookies.delete(name),
  }),
}));
vi.mock("viem", async () => {
  const real = await vi.importActual<typeof import("viem")>("viem");
  return {
    ...real,
    createPublicClient: () => ({ verifyMessage: real.verifyMessage }),
  };
});
vi.mock("../src/lib/db", async () => {
  const real =
    await vi.importActual<typeof import("../src/lib/db")>("../src/lib/db");
  return {
    ...real,
    db: () => ({
      from: (table: string) => {
        let op = "select",
          data: Record<string, unknown> = {},
          where: string[] = [],
          params: unknown[] = [];
        const push = (column: string, sign: string, v: unknown) => {
          params.push(v);
          where.push(`${column}${sign}$${params.length}`);
        };
        const run = async () => {
          try {
            if (op === "insert") {
              const keys = Object.keys(data);
              const r = await state.pg.query(
                `insert into ${table}(${keys.join(",")}) values(${keys.map((_, i) => "$" + (i + 1)).join(",")}) returning *`,
                Object.values(data),
              );
              return { data: r.rows, error: null };
            }
            const result = await state.pg.query(
              `${op === "delete" ? "delete from" : "select * from"} ${table}${where.length ? " where " + where.join(" and ") : ""}${op === "delete" ? " returning *" : ""}`,
              params,
            );
            return { data: result.rows, error: null };
          } catch (e) {
            return { data: null, error: { message: (e as Error).message } };
          }
        };
        const q = {
          select: () => q,
          insert: (d: Record<string, unknown>) => {
            op = "insert";
            data = d;
            return q;
          },
          delete: () => {
            op = "delete";
            return q;
          },
          eq: (c: string, v: unknown) => {
            push(c, "=", v);
            return q;
          },
          gt: (c: string, v: unknown) => {
            push(c, ">", v);
            return q;
          },
          maybeSingle: async () => {
            const r = await run();
            return { ...r, data: r.data?.[0] || null };
          },
          then: (a: unknown, b: unknown) => run().then(a as never, b as never),
        };
        return q;
      },
      rpc: async (name: string, args: Record<string, unknown>) => {
        try {
          await state.pg.query(
            `select ${name}(${Object.keys(args)
              .map((k, i) => `${k}=>$${i + 1}`)
              .join(",")})`,
            Object.values(args),
          );
          return { data: null, error: null };
        } catch (e) {
          return { data: null, error: { message: (e as Error).message } };
        }
      },
    }),
  };
});
import { POST, GET } from "../src/app/api/auth/[action]/route";
const account = privateKeyToAccount(("0x" + "33".repeat(32)) as `0x${string}`);
const req = (action: string, data: unknown, origin = "http://localhost:3000") =>
  POST(
    new Request(`http://localhost:3000/api/auth/${action}`, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
    { params: Promise.resolve({ action }) },
  );
beforeAll(async () => {
  state.pg = new PGlite();
  await state.pg.exec(
    `create role anon;create role authenticated;create role service_role;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`,
  );
  await state.pg.exec(
    await readFile(
      new URL(
        "../supabase/migrations/202612010001_initial.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
});
afterAll(() => state.pg.close());
beforeEach(() => state.cookies.clear());
async function signed(nonce: string, overrides: Record<string, unknown> = {}) {
  const now = new Date();
  const message = new SiweMessage({
    domain: "localhost:3000",
    address: account.address,
    uri: "http://localhost:3000",
    version: "1",
    chainId: 84532,
    nonce,
    issuedAt: now.toISOString(),
    expirationTime: new Date(now.getTime() + 300000).toISOString(),
    ...overrides,
  }).prepareMessage();
  return { message, signature: await account.signMessage({ message }) };
}
it("runs nonce → real wallet signature → database nonce consumption → HttpOnly session → logout", async () => {
  const n = await req("nonce", {});
  expect(n.status).toBe(200);
  const { nonce } = await n.json();
  const challenge = state.cookies.get("fde_nonce");
  expect(challenge?.options?.httpOnly).toBe(true);
  const body = await signed(nonce);
  const login = await req("verify", body);
  expect(login.status).toBe(200);
  const cookie = state.cookies.get("fde_session");
  expect(cookie?.options?.httpOnly).toBe(true);
  expect(cookie?.options?.sameSite).toBe("lax");
  const who = await GET(new Request("http://localhost:3000"), {
    params: Promise.resolve({ action: "session" }),
  });
  expect((await who.json()).session.wallet).toBe(account.address.toLowerCase());
  state.cookies.set("fde_nonce", challenge!);
  expect((await req("verify", body)).status).toBe(401);
  expect((await req("logout", {})).status).toBe(200);
  expect(state.cookies.has("fde_session")).toBe(false);
  expect((await state.pg.query("select * from sessions")).rows).toHaveLength(0);
});
it("rejects a signature for a substituted wallet", async () => {
  const { nonce } = await (await req("nonce", {})).json();
  const body = await signed(nonce, { address: "0x" + "44".repeat(20) });
  expect((await req("verify", body)).status).toBe(401);
  expect(state.cookies.has("fde_session")).toBe(false);
});
it("rejects cross-origin requests before database mutation", async () => {
  const before = (await state.pg.query("select * from auth_nonces")).rows
    .length;
  expect((await req("nonce", {}, "https://evil.example")).status).toBe(403);
  expect((await state.pg.query("select * from auth_nonces")).rows.length).toBe(
    before,
  );
});
it("rejects wrong domain even with a valid signature", async () => {
  const { nonce } = await (await req("nonce", {})).json();
  expect(
    (await req("verify", await signed(nonce, { domain: "evil.example" })))
      .status,
  ).toBe(400);
  expect(state.cookies.has("fde_session")).toBe(false);
});
