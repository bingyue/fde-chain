import { z } from "zod";
import { verifyCredential } from "@/lib/credentials";
import { fail } from "@/lib/db";
export async function GET(
  _: Request,
  ctx: { params: Promise<{ uid: string }> },
) {
  try {
    const uid = z
      .string()
      .regex(/^0x[0-9a-fA-F]{64}$/)
      .parse((await ctx.params).uid);
    return Response.json(await verifyCredential(uid as `0x${string}`), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return fail(e);
  }
}
