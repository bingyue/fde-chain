import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
let pg: PGlite;
const wallet = "0x" + "11".repeat(20),
  other = "0x" + "22".repeat(20);
beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(
    `create role anon;create role authenticated;create role service_role;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`,
  );
  await pg.exec(
    await readFile(
      new URL(
        "../supabase/migrations/202612010001_initial.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await pg.exec(`insert into users(wallet) values('${wallet}'),('${other}');`);
});
afterAll(async () => {
  await pg?.close();
});
describe("PostgreSQL schema, atomic auth and access control", () => {
  it("enables RLS on every application table", async () => {
    const r = await pg.query<{ relname: string }>(
      `select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity`,
    );
    expect(r.rows).toEqual([]);
  });
  it("denies browser role access to private records and service RPCs", async () => {
    const r = await pg.query<{ allowed: boolean }>(
      `select has_table_privilege('anon','public.evidence','SELECT') or has_table_privilege('authenticated','public.profiles','UPDATE') or has_function_privilege('authenticated','public.complete_login(text,text,text)','EXECUTE') as allowed`,
    );
    expect(r.rows[0].allowed).toBe(false);
  });
  it("atomically consumes nonce once and creates a hashed session", async () => {
    await pg.query(
      `insert into auth_nonces values($1,$2,now()+interval '5 minutes')`,
      ["challenge1", "nonce1"],
    );
    await pg.query(`select complete_login($1,$2,$3)`, [
      "challenge1",
      wallet,
      "session1",
    ]);
    const sessions = await pg.query(
      `select * from sessions where token_hash='session1'`,
    );
    expect(sessions.rows).toHaveLength(1);
    await expect(
      pg.query(`select complete_login($1,$2,$3)`, [
        "challenge1",
        wallet,
        "session2",
      ]),
    ).rejects.toThrow("Nonce");
  });
  it("rejects expired nonce without creating a session", async () => {
    await pg.exec(
      `insert into auth_nonces values('expired','nonce2',now()-interval '1 second')`,
    );
    await expect(
      pg.query(`select complete_login($1,$2,$3)`, [
        "expired",
        wallet,
        "bad-session",
      ]),
    ).rejects.toThrow();
    expect(
      (await pg.query(`select * from sessions where token_hash='bad-session'`))
        .rows,
    ).toHaveLength(0);
  });
  it("enforces unique passport per wallet and audit trigger", async () => {
    await pg.query(
      `insert into profiles(owner,updated_by,title,username) values($1,$1,'Alice','alice')`,
      [wallet],
    );
    await expect(
      pg.query(
        `insert into profiles(owner,updated_by,title,username) values($1,$1,'Alice2','alice2')`,
        [wallet],
      ),
    ).rejects.toThrow();
    expect(
      (
        await pg.query(
          `select * from audit_logs where entity='profiles' and action='INSERT'`,
        )
      ).rows,
    ).toHaveLength(1);
  });
  it("enforces organization foreign keys", async () => {
    await expect(
      pg.query(
        `insert into providers(owner,updated_by,title,data) values($1,$1,'Bad provider',$2::jsonb)`,
        [
          wallet,
          JSON.stringify({
            organizationId: "de305d54-75b4-431b-adb2-eb6b9e546014",
          }),
        ],
      ),
    ).rejects.toThrow();
  });
  it("rejects invalid wallet, visibility and workflow status", async () => {
    await expect(
      pg.exec(`insert into users(wallet) values('not-a-wallet')`),
    ).rejects.toThrow();
    await expect(
      pg.query(
        `insert into agents(owner,updated_by,title,visibility) values($1,$1,'Bad agent','secret')`,
        [wallet],
      ),
    ).rejects.toThrow();
    await expect(
      pg.query(
        `insert into cases(owner,updated_by,title,status) values($1,$1,'Bad case','verified-by-myself')`,
        [wallet],
      ),
    ).rejects.toThrow();
  });
  it("makes the evidence bucket private", async () => {
    expect(
      (
        await pg.query<{ public: boolean }>(
          `select public from storage.buckets where id='evidence'`,
        )
      ).rows[0].public,
    ).toBe(false);
  });
  it("links a client chain proof to project acceptance, idempotently", async () => {
    const p = await pg.query<{ id: string }>(
      `insert into projects(owner,updated_by,title,data,status) values($1,$1,'Delivery project',$2,'open') returning id`,
      [wallet, JSON.stringify({ clientWallet: other })],
    );
    const c = await pg.query<{ id: string }>(
      `insert into cases(owner,updated_by,title,data) values($1,$1,'Delivery case',$2) returning id`,
      [
        wallet,
        JSON.stringify({ projectId: p.rows[0].id, clientWallet: other }),
      ],
    );
    const e = await pg.query<{ id: string }>(
      `insert into endorsements(owner,updated_by,title,data) values($1,$1,'Client acceptance',$2) returning id`,
      [other, JSON.stringify({ caseId: c.rows[0].id })],
    );
    const request = await pg.query<{ id: string }>(
      `insert into attestation_requests(owner,kind,entity_table,entity_id,chain_id,schema_uid,recipient,content_hash,evidence_hash,encoded_data) values($1,'endorsement','endorsements',$2,84532,'schema',$3,'hash','hash','encoded') returning id`,
      [other, e.rows[0].id, wallet],
    );
    const args = [
      request.rows[0].id,
      "0x" + "aa".repeat(32),
      "0x" + "bb".repeat(32),
      84532,
    ];
    await pg.query(`select finalize_attestation($1,$2,$3,$4)`, args);
    await pg.query(`select finalize_attestation($1,$2,$3,$4)`, args);
    expect(
      (
        await pg.query(`select * from attestations where request_id=$1`, [
          request.rows[0].id,
        ])
      ).rows,
    ).toHaveLength(1);
    expect(
      (
        await pg.query<{ status: string }>(
          `select status from projects where id=$1`,
          [p.rows[0].id],
        )
      ).rows[0].status,
    ).toBe("completed");
  });
});
