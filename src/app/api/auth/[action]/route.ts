import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { SiweMessage, generateNonce } from "siwe";
import { z } from "zod";
import { createPublicClient, http } from "viem";
import { db, check, fail, hash, HttpError } from "@/lib/db";
import { origin, session, COOKIE, cookieOptions } from "@/lib/auth";
import { appUrl, chain, rpc } from "@/lib/config";
import { validateSiwe } from "@/lib/siwe-policy";
type Ctx = { params: Promise<{ action: string }> };
export async function GET(_: Request, ctx: Ctx) {
  try {
    const { action } = await ctx.params;
    if (action !== "session") throw new HttpError(404, "Not found");
    return Response.json(
      { session: await session(false) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return fail(e);
  }
}
export async function POST(req: Request, ctx: Ctx) {
  try {
    origin(req);
    const { action } = await ctx.params;
    const jar = await cookies();
    if (action === "nonce") {
      const nonce = generateNonce();
      const token = randomBytes(32).toString("hex");
      check(
        await db()
          .from("auth_nonces")
          .insert({
            token_hash: hash(token),
            nonce,
            expires_at: new Date(Date.now() + 300000).toISOString(),
          }),
      );
      jar.set("fde_nonce", token, { ...cookieOptions, maxAge: 300 });
      return Response.json({ nonce });
    }
    if (action === "verify") {
      const { message, signature } = z
        .object({
          message: z.string().max(6000),
          signature: z
            .string()
            .regex(/^0x[0-9a-fA-F]+$/)
            .max(20000),
        })
        .parse(await req.json());
      const token = jar.get("fde_nonce")?.value;
      if (!token) throw new HttpError(401, "Nonce 已过期，请重试");
      const challenge = check(
        await db()
          .from("auth_nonces")
          .select("*")
          .eq("token_hash", hash(token))
          .gt("expires_at", new Date().toISOString())
          .maybeSingle(),
      );
      if (!challenge) throw new HttpError(401, "Nonce 无效或已使用");
      const siwe = new SiweMessage(message);
      validateSiwe(siwe, new URL(appUrl).origin, chain.id, challenge.nonce);
      const client = createPublicClient({ chain, transport: http(rpc) });
      const valid = await client.verifyMessage({
        address: siwe.address as `0x${string}`,
        message,
        signature: signature as `0x${string}`,
      });
      if (!valid) throw new HttpError(401, "钱包签名无效");
      const wallet = siwe.address.toLowerCase();
      const sessionToken = randomBytes(32).toString("hex");
      check(
        await db().rpc("complete_login", {
          p_nonce_hash: hash(token),
          p_wallet: wallet,
          p_session_hash: hash(sessionToken),
        }),
      );
      jar.delete("fde_nonce");
      jar.set(COOKIE, sessionToken, { ...cookieOptions, maxAge: 86400 });
      return Response.json({ wallet });
    }
    if (action === "logout") {
      const token = jar.get(COOKIE)?.value;
      if (token)
        check(
          await db().from("sessions").delete().eq("token_hash", hash(token)),
        );
      jar.delete(COOKIE);
      return Response.json({ ok: true });
    }
    throw new HttpError(404, "Not found");
  } catch (e) {
    return fail(e);
  }
}
