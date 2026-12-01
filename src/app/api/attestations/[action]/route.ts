import { z } from "zod";
import { chain } from "@/lib/config";
import { fail, db, check, HttpError } from "@/lib/db";
import { session, origin } from "@/lib/auth";
import { prepare, sync, verifyCredential } from "@/lib/credentials";
export async function POST(
  req: Request,
  ctx: { params: Promise<{ action: string }> },
) {
  try {
    origin(req);
    const s = (await session())!;
    const { action } = await ctx.params;
    const body = await req.json();
    if (action === "prepare") {
      const { kind, id } = z
        .object({
          kind: z.enum([
            "profile",
            "case",
            "agent",
            "contribution",
            "endorsement",
          ]),
          id: z.uuid(),
        })
        .parse(body);
      return Response.json({ request: await prepare(kind, id, s.wallet) });
    }
    if (action === "sync") {
      const b = z
        .object({
          requestId: z.uuid(),
          txHash: z.string().regex(/^0x[0-9a-fA-F]{64}$/),
        })
        .parse(body);
      return Response.json(
        await sync(b.requestId, b.txHash as `0x${string}`, s.wallet),
      );
    }
    if (action === "refresh") {
      const uid = z
        .string()
        .regex(/^0x[0-9a-fA-F]{64}$/)
        .parse(body.uid);
      const a = await verifyCredential(uid as `0x${string}`);
      check(
        await db()
          .from("attestations")
          .update({ revoked: a.revocationTime !== "0" })
          .eq("uid", uid)
          .eq("chain_id", chain.id),
      );
      return Response.json(a);
    }
    throw new HttpError(404, "Not found");
  } catch (e) {
    return fail(e);
  }
}
