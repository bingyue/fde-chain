import { it, expect, vi, beforeEach } from "vitest";
import { encodeEventTopics, encodeAbiParameters, type Hex } from "viem";
import type { Row } from "../src/lib/model";
const state = vi.hoisted(() => ({
  read: vi.fn(),
  receipt: vi.fn(),
  rpc: vi.fn(),
  request: {} as Record<string, unknown>,
  row: {} as Row,
  trusted: true,
  index: null as Record<string, unknown> | null,
}));
vi.mock("viem", async () => ({
  ...(await vi.importActual<typeof import("viem")>("viem")),
  createPublicClient: () => ({
    readContract: state.read,
    getTransactionReceipt: state.receipt,
  }),
}));
vi.mock("../src/lib/auth", () => ({ trusted: async () => state.trusted }));
vi.mock("../src/lib/records", () => ({ getRow: async () => state.row }));
vi.mock("../src/lib/db", async () => ({
  ...(await vi.importActual<typeof import("../src/lib/db")>("../src/lib/db")),
  configured: () => true,
  db: () => ({
    from: () => {
      const q = {
        select: () => q,
        eq: () => q,
        single: async () => ({ data: state.request, error: null }),
        maybeSingle: async () => ({ data: state.index, error: null }),
      };
      return q;
    },
    rpc: state.rpc,
  }),
}));
import {
  eligible,
  sync,
  snapshot,
  verifyCredential,
} from "../src/lib/credentials";
import { contentHash } from "../src/lib/db";
import { easAbi } from "../src/lib/eas";
import {
  easAddress,
  ZERO_HASH,
  schemaText,
  schemaNames,
} from "../src/lib/config";
const owner = ("0x" + "11".repeat(20)) as Hex,
  issuer = ("0x" + "22".repeat(20)) as Hex,
  uid = ("0x" + "aa".repeat(32)) as Hex,
  schema = ("0x" + "bb".repeat(32)) as Hex,
  tx = ("0x" + "cc".repeat(32)) as Hex;
beforeEach(async () => {
  vi.clearAllMocks();
  state.trusted = true;
  state.index = null;
  state.row = {
    id: "record",
    owner,
    title: "Verified case",
    data: { description: "original" },
    status: "approved",
    visibility: "private",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    updated_by: owner,
  };
  state.request = {
    id: "request",
    kind: "case",
    entity_table: "cases",
    entity_id: "record",
    owner: issuer,
    recipient: owner,
    schema_uid: schema,
    content_hash: contentHash(await snapshot("case", state.row)),
    encoded_data: "0x1234",
    expires_at: new Date(Date.now() + 86400000).toISOString(),
  };
  state.rpc.mockResolvedValue({ data: null, error: null });
  state.read.mockResolvedValue({
    data: "0x1234",
    revocationTime: 0n,
    expirationTime: 0n,
    revocable: true,
    time: BigInt(Math.floor(Date.now() / 1000)),
  });
  state.receipt.mockResolvedValue({
    status: "success",
    from: issuer,
    to: easAddress,
    logs: [
      {
        address: easAddress,
        topics: encodeEventTopics({
          abi: easAbi,
          eventName: "Attested",
          args: { recipient: owner, attester: issuer, schema },
        }),
        data: encodeAbiParameters([{ type: "bytes32" }], [uid]),
      },
    ],
  });
});
it("rejects self-certified profile and case credentials", async () => {
  await expect(eligible("profile", state.row, owner)).rejects.toThrow(
    "独立可信",
  );
  await expect(eligible("case", state.row, owner)).rejects.toThrow();
});
it("rejects untrusted issuers and unapproved cases", async () => {
  state.trusted = false;
  await expect(eligible("case", state.row, issuer)).rejects.toThrow();
  state.trusted = true;
  await expect(
    eligible("case", { ...state.row, status: "submitted" }, issuer),
  ).rejects.toThrow();
});
it("rejects signing another owner’s asset", async () => {
  await expect(eligible("agent", state.row, issuer)).rejects.toThrow("自己的");
});
it("indexes only a successful matching EAS receipt and payload", async () => {
  expect(await sync("request", tx, issuer)).toEqual({ uid, txHash: tx });
  expect(state.rpc).toHaveBeenCalledWith(
    "finalize_attestation",
    expect.objectContaining({ p_uid: uid, p_chain: 84532 }),
  );
});
it("rejects reverted receipts", async () => {
  state.receipt.mockResolvedValue({ status: "reverted" });
  await expect(sync("request", tx, issuer)).rejects.toThrow();
  expect(state.rpc).not.toHaveBeenCalled();
});
it("rejects forged logs from another contract", async () => {
  const r = await state.receipt();
  state.receipt.mockResolvedValue({
    ...r,
    logs: r.logs.map((l: object) => ({ ...l, address: owner })),
  });
  await expect(sync("request", tx, issuer)).rejects.toThrow("事件");
  expect(state.rpc).not.toHaveBeenCalled();
});
it("rejects payload tampering and revoked credentials", async () => {
  state.read.mockResolvedValue({
    data: "0xffff",
    revocationTime: 0n,
    expirationTime: 0n,
    revocable: true,
  });
  await expect(sync("request", tx, issuer)).rejects.toThrow("不匹配");
  state.read.mockResolvedValue({
    data: "0x1234",
    revocationTime: 1n,
    expirationTime: 0n,
    revocable: true,
  });
  await expect(sync("request", tx, issuer)).rejects.toThrow("失效");
  expect(state.rpc).not.toHaveBeenCalled();
});
it("rejects changed off-chain contents before indexing", async () => {
  state.row.data.description = "tampered";
  await expect(sync("request", tx, issuer)).rejects.toThrow("内容已变更");
  expect(state.rpc).not.toHaveBeenCalled();
});
it("requires two distinct non-owner reviewers for L4 issuance", async () => {
  await expect(
    eligible(
      "profile",
      {
        ...state.row,
        data: {
          level: 4,
          reviews: [{ reviewer: "admin-a", decision: "approved" }],
        },
      },
      issuer,
    ),
  ).rejects.toThrow("两位");
});

async function setupIndexed() {
  const digest = contentHash(await snapshot("case", state.row));
  state.index = {
    kind: "case",
    entity_table: "cases",
    entity_id: "record",
    issuer,
    recipient: owner,
    schema_uid: schema,
    content_hash: digest,
    evidence_hash: ZERO_HASH,
    level: 0,
  };
  const { SchemaEncoder } =
    await import("@ethereum-attestation-service/eas-sdk");
  const data = new SchemaEncoder(schemaText("case")).encodeData([
    { name: schemaNames.case, type: "string", value: "record" },
    { name: "contentHash", type: "bytes32", value: digest },
    { name: "evidenceHash", type: "bytes32", value: ZERO_HASH },
    { name: "level", type: "uint8", value: 0 },
  ]);
  state.read.mockResolvedValue({
    uid,
    schema,
    attester: issuer,
    recipient: owner,
    data,
    time: 1n,
    expirationTime: 0n,
    revocationTime: 0n,
    revocable: true,
  });
}
it("decodes hashes from the live EAS payload before recognizing a credential", async () => {
  await setupIndexed();
  const proof = await verifyCredential(uid);
  expect(proof.recognized).toBe(true);
  expect(proof.contentHash).toBe(state.index!.content_hash);
});
it("does not trust a database digest that differs from the immutable on-chain payload", async () => {
  await setupIndexed();
  state.row.data.description = "changed";
  state.index!.content_hash = contentHash(await snapshot("case", state.row));
  const proof = await verifyCredential(uid);
  expect(proof.recognized).toBe(false);
  expect(proof.registered).toBe(false);
  expect(proof.contentHash).not.toBe(state.index!.content_hash);
});
