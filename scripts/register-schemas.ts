import { SchemaRegistry } from "@ethereum-attestation-service/eas-sdk";
import { JsonRpcProvider, Wallet } from "ethers";
import {
  chain,
  rpc,
  registryAddress,
  schemaText,
  schemaNames,
  type CredentialKind,
} from "../src/lib/config";
const privateKey = process.env.SCHEMA_DEPLOYER_PRIVATE_KEY;
if (!privateKey)
  throw new Error(
    "Set SCHEMA_DEPLOYER_PRIVATE_KEY locally; never put it in NEXT_PUBLIC variables. Run: node --env-file=.env.local --import tsx scripts/register-schemas.ts",
  );
const provider = new JsonRpcProvider(rpc);
const network = await provider.getNetwork();
if (network.chainId !== BigInt(chain.id)) throw new Error("RPC chain mismatch");
const registry = new SchemaRegistry(registryAddress);
registry.connect(new Wallet(privateKey, provider));
for (const kind of Object.keys(schemaNames) as CredentialKind[]) {
  const schema = schemaText(kind);
  const uid = SchemaRegistry.getSchemaUID(
    schema,
    "0x0000000000000000000000000000000000000000",
    true,
  );
  let exists = false;
  try {
    exists = (await registry.getSchema({ uid })).uid === uid;
  } catch {}
  if (!exists) {
    const tx = await registry.register({ schema, revocable: true });
    await tx.wait();
  }
  console.log(`NEXT_PUBLIC_EAS_SCHEMA_${kind.toUpperCase()}=${uid}`);
}
