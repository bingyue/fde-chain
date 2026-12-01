import { configured } from "@/lib/db";
import { chain, schemaUids } from "@/lib/config";
export async function GET() {
  return Response.json({
    database: configured(),
    chainId: chain.id,
    chain: chain.name,
    walletConnect: Boolean(process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID),
    schemas: Object.fromEntries(
      Object.entries(schemaUids).map(([k, v]) => [k, Boolean(v)]),
    ),
    admin: Boolean(process.env.ADMIN_WALLETS),
  });
}
