import { base, baseSepolia } from "viem/chains";
import { isAddress, type Address, type Hex } from "viem";
const chainId = Number(process.env.NEXT_PUBLIC_CHAIN_ID || 84532);
if (![8453, 84532].includes(chainId))
  throw new Error("Only Base / Base Sepolia are supported");
export const chain = chainId === 8453 ? base : baseSepolia;
export const rpc =
  process.env.NEXT_PUBLIC_RPC_URL || chain.rpcUrls.default.http[0];
export const appUrl =
  process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
const address = (v: string | undefined, fallback: Address): Address => {
  if (v && !isAddress(v)) throw new Error("Invalid contract address");
  return (v || fallback) as Address;
};
export const easAddress = address(
  process.env.NEXT_PUBLIC_EAS_ADDRESS,
  "0x4200000000000000000000000000000000000021",
);
export const registryAddress = address(
  process.env.NEXT_PUBLIC_SCHEMA_REGISTRY_ADDRESS,
  "0x4200000000000000000000000000000000000020",
);
export const schemaUids = {
  profile: process.env.NEXT_PUBLIC_EAS_SCHEMA_PROFILE,
  case: process.env.NEXT_PUBLIC_EAS_SCHEMA_CASE,
  contribution: process.env.NEXT_PUBLIC_EAS_SCHEMA_CONTRIBUTION,
  agent: process.env.NEXT_PUBLIC_EAS_SCHEMA_AGENT,
  endorsement: process.env.NEXT_PUBLIC_EAS_SCHEMA_ENDORSEMENT,
};
export type CredentialKind = keyof typeof schemaUids;
export const schemaNames = {
  profile: "profileId",
  case: "caseId",
  contribution: "contributionId",
  agent: "agentId",
  endorsement: "endorsementId",
} as const;
export const schemaText = (kind: CredentialKind) =>
  `string ${schemaNames[kind]},bytes32 contentHash,bytes32 evidenceHash,uint8 level`;
export function schemaUid(kind: CredentialKind): Hex {
  const uid = schemaUids[kind];
  if (!uid || !/^0x[0-9a-fA-F]{64}$/.test(uid))
    throw new Error(`请配置 NEXT_PUBLIC_EAS_SCHEMA_${kind.toUpperCase()}`);
  return uid as Hex;
}
export const txUrl = (hash: string) =>
  `${chain.blockExplorers.default.url}/tx/${hash}`;
export const ZERO_HASH = `0x${"0".repeat(64)}` as Hex;
