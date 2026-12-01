import "server-only";
import { createPublicClient, http, decodeEventLog, type Hex } from "viem";
import { SchemaEncoder } from "@ethereum-attestation-service/eas-sdk";
import {
  chain,
  rpc,
  easAddress,
  registryAddress,
  schemaUid,
  schemaText,
  schemaNames,
  ZERO_HASH,
  type CredentialKind,
} from "./config";
import { easAbi, registryAbi } from "./eas";
import { db, check, HttpError, contentHash, configured } from "./db";
import { getRow } from "./records";
import { contentSnapshot, type Kind, type Row } from "./model";
import { trusted } from "./auth";
export const publicClient = createPublicClient({
  chain,
  transport: http(rpc, { timeout: 15000, retryCount: 1 }),
});
const tables: Record<CredentialKind, Kind> = {
  profile: "verifications",
  case: "cases",
  agent: "agents",
  contribution: "contributions",
  endorsement: "endorsements",
};
export async function snapshot(kind: CredentialKind, row: Row) {
  const value: Record<string, unknown> = { record: contentSnapshot(row) };
  if (kind === "profile")
    value.profile = contentSnapshot(
      await getRow("profiles", String(row.data.profileId)),
    );
  if (kind === "endorsement")
    value.case = contentSnapshot(
      await getRow("cases", String(row.data.caseId)),
    );
  if (kind === "contribution")
    value.project = contentSnapshot(
      await getRow("projects", String(row.data.projectId)),
    );
  return value;
}
export async function eligible(kind: CredentialKind, row: Row, wallet: string) {
  if (["profile", "case"].includes(kind)) {
    if (
      row.status !== "approved" ||
      !(await trusted(wallet)) ||
      row.owner === wallet
    )
      throw new HttpError(403, "需要审核通过的记录和独立可信签发钱包");
  } else if (row.owner !== wallet)
    throw new HttpError(403, "只能签署自己的资产或贡献");
  if (kind === "profile" && Number(row.data.level) === 4) {
    const reviews = (row.data.reviews || []) as {
      reviewer: string;
      decision: string;
    }[];
    if (
      new Set(
        reviews
          .filter((r) => r.decision === "approved" && r.reviewer !== row.owner)
          .map((r) => r.reviewer),
      ).size < 2
    )
      throw new HttpError(403, "L4 认证需要至少两位独立审核人");
  }
  if (kind === "endorsement") {
    const c = await getRow("cases", String(row.data.caseId));
    if (c.data.clientWallet !== wallet || c.owner === wallet)
      throw new HttpError(403, "需要指定客户钱包");
  }
}
export async function prepare(
  kind: CredentialKind,
  id: string,
  wallet: string,
) {
  const table = tables[kind];
  const row = await getRow(table, id);
  await eligible(kind, row, wallet);
  const uid = schemaUid(kind);
  const registry = await publicClient.readContract({
    address: registryAddress,
    abi: registryAbi,
    functionName: "getSchema",
    args: [uid],
  });
  if (
    registry.uid === ZERO_HASH ||
    registry.schema !== schemaText(kind) ||
    !registry.revocable ||
    registry.resolver !== "0x0000000000000000000000000000000000000000"
  )
    throw new HttpError(503, "Schema 与本应用定义不匹配，请运行注册脚本");
  const digest = contentHash(await snapshot(kind, row));
  let evidenceHash = ZERO_HASH;
  if (row.data.evidenceId) {
    const e = check(
      await db()
        .from("evidence")
        .select("hash")
        .eq("id", row.data.evidenceId)
        .single(),
    );
    evidenceHash = e.hash;
  }
  const level = kind === "profile" ? Number(row.data.level) : 0;
  let recipient = row.owner;
  if (kind === "endorsement")
    recipient = (await getRow("cases", String(row.data.caseId))).owner;
  const encodedData = new SchemaEncoder(schemaText(kind)).encodeData([
    { name: schemaNames[kind], type: "string", value: id },
    { name: "contentHash", type: "bytes32", value: digest },
    { name: "evidenceHash", type: "bytes32", value: evidenceHash },
    { name: "level", type: "uint8", value: level },
  ]);
  return check(
    await db()
      .from("attestation_requests")
      .insert({
        owner: wallet,
        chain_id: chain.id,
        kind,
        entity_table: table,
        entity_id: id,
        schema_uid: uid,
        recipient,
        content_hash: digest,
        evidence_hash: evidenceHash,
        encoded_data: encodedData,
        level,
      })
      .select()
      .single(),
  );
}
export async function sync(requestId: string, txHash: Hex, wallet: string) {
  const r = check(
    await db()
      .from("attestation_requests")
      .select("*")
      .eq("id", requestId)
      .eq("chain_id", chain.id)
      .eq("owner", wallet)
      .single(),
  );
  const row = await getRow(r.entity_table, r.entity_id);
  await eligible(r.kind, row, wallet);
  if (contentHash(await snapshot(r.kind, row)) !== r.content_hash)
    throw new HttpError(409, "原始内容已变更，链上凭证不会被关联");
  const receipt = await publicClient.getTransactionReceipt({ hash: txHash });
  if (
    receipt.status !== "success" ||
    receipt.from.toLowerCase() !== wallet ||
    receipt.to?.toLowerCase() !== easAddress.toLowerCase()
  )
    throw new HttpError(400, "交易必须由当前钱包发往 EAS 且执行成功");
  let uid: Hex | undefined;
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== easAddress.toLowerCase()) continue;
    try {
      const e = decodeEventLog({
        abi: easAbi,
        eventName: "Attested",
        data: log.data,
        topics: log.topics,
      });
      if (
        e.args.schema.toLowerCase() === r.schema_uid.toLowerCase() &&
        e.args.attester.toLowerCase() === wallet &&
        e.args.recipient.toLowerCase() === r.recipient
      )
        uid = e.args.uid;
    } catch {}
  }
  if (!uid) throw new HttpError(400, "交易未包含匹配的 EAS Attested 事件");
  const a = await publicClient.readContract({
    address: easAddress,
    abi: easAbi,
    functionName: "getAttestation",
    args: [uid],
  });
  if (
    a.data.toLowerCase() !== r.encoded_data.toLowerCase() ||
    a.revocationTime !== 0n ||
    a.expirationTime !== 0n ||
    !a.revocable
  )
    throw new HttpError(400, "链上数据不匹配或凭证已失效");
  if (Number(a.time) * 1000 > Date.parse(r.expires_at))
    throw new HttpError(400, "交易超过授权请求有效期");
  check(
    await db().rpc("finalize_attestation", {
      p_request: requestId,
      p_uid: uid,
      p_tx: txHash,
      p_chain: chain.id,
    }),
  );
  return { uid, txHash };
}
export async function verifyCredential(uid: Hex) {
  const a = await publicClient.readContract({
    address: easAddress,
    abi: easAbi,
    functionName: "getAttestation",
    args: [uid],
  });
  if (a.uid === ZERO_HASH) throw new HttpError(404, "链上未找到此凭证");
  const r = configured()
    ? check(
        await db()
          .from("attestations")
          .select("*")
          .eq("uid", uid)
          .eq("chain_id", chain.id)
          .maybeSingle(),
      )
    : null;
  let matches = false;
  let integrity = false;
  let chainContentHash: string | null = null;
  let chainEvidenceHash: string | null = null;
  if (r) {
    matches =
      a.attester.toLowerCase() === r.issuer &&
      a.recipient.toLowerCase() === r.recipient &&
      a.schema.toLowerCase() === r.schema_uid.toLowerCase();
    try {
      const decoded = new SchemaEncoder(schemaText(r.kind)).decodeData(a.data);
      chainContentHash = String(decoded[1].value.value);
      chainEvidenceHash = String(decoded[2].value.value);
      matches =
        matches &&
        String(decoded[0].value.value) === r.entity_id &&
        chainContentHash === r.content_hash &&
        chainEvidenceHash === r.evidence_hash &&
        Number(decoded[3].value.value) === r.level;
      const row = await getRow(r.entity_table, r.entity_id);
      integrity = contentHash(await snapshot(r.kind, row)) === r.content_hash;
    } catch {
      matches = false;
    }
  }
  const active =
    a.revocationTime === 0n &&
    (a.expirationTime === 0n ||
      a.expirationTime > BigInt(Math.floor(Date.now() / 1000)));
  const issuerTrusted = configured()
    ? await trusted(a.attester.toLowerCase())
    : false;
  const registered = Boolean(r && matches);
  return {
    uid: a.uid,
    schema: a.schema,
    issuer: a.attester,
    recipient: a.recipient,
    time: a.time.toString(),
    expirationTime: a.expirationTime.toString(),
    revocationTime: a.revocationTime.toString(),
    active,
    issuerTrusted,
    registered,
    integrity,
    recognized:
      active &&
      registered &&
      integrity &&
      (!["profile", "case"].includes(r?.kind) || issuerTrusted),
    kind: r?.kind || "unknown",
    level: r?.level || 0,
    txHash: r?.tx_hash || null,
    contentHash: chainContentHash,
    evidenceHash: chainEvidenceHash,
    chainId: chain.id,
    revocable: a.revocable,
  };
}
