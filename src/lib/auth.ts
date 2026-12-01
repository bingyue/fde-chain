import "server-only";
import { cookies } from "next/headers";
import { db, check, hash, HttpError } from "./db";
import { appUrl } from "./config";
export const COOKIE = "fde_session";
export function origin(req: Request) {
  if (req.headers.get("origin") !== new URL(appUrl).origin)
    throw new HttpError(403, "请求来源不匹配");
}
export const isAdmin = (wallet: string) =>
  (process.env.ADMIN_WALLETS || "")
    .split(",")
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean)
    .includes(wallet.toLowerCase());
export async function session(required = true) {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token) {
    const r = check(
      await db()
        .from("sessions")
        .select("wallet,expires_at")
        .eq("token_hash", hash(token))
        .gt("expires_at", new Date().toISOString())
        .maybeSingle(),
    );
    if (r) return { wallet: r.wallet as string, admin: isAdmin(r.wallet) };
  }
  if (required) throw new HttpError(401, "请先连接钱包并签名登录");
  return null;
}
export async function admin() {
  const s = (await session())!;
  if (!s.admin) throw new HttpError(403, "需要管理员权限");
  return s;
}
export async function trusted(wallet: string) {
  if (isAdmin(wallet)) return true;
  return Boolean(
    check(
      await db()
        .from("issuers")
        .select("wallet")
        .eq("wallet", wallet.toLowerCase())
        .eq("active", true)
        .maybeSingle(),
    ),
  );
}
export const cookieOptions = {
  httpOnly: true,
  secure: appUrl.startsWith("https:"),
  sameSite: "lax" as const,
  path: "/",
};
