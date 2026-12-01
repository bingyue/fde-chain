import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { canonical } from "./model";
export const configured = () =>
  Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
export function db() {
  if (!configured())
    throw new HttpError(503, "请配置 Supabase 并执行数据库 migration");
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function check<T>(result: {
  data: T;
  error: { message: string; code?: string } | null;
}): NonNullable<T> {
  if (result.error)
    throw new HttpError(
      result.error.code === "23505" ? 409 : 500,
      result.error.code === "23505"
        ? "记录已存在，请勿重复提交"
        : "数据库操作失败，请检查迁移与服务配置",
    );
  return result.data as NonNullable<T>;
}
export const hash = (v: string | Buffer) =>
  `0x${createHash("sha256").update(v).digest("hex")}`;
export const contentHash = (v: unknown) => hash(canonical(v));
export function fail(e: unknown) {
  if (e instanceof HttpError)
    return Response.json({ error: e.message }, { status: e.status });
  if (e && typeof e === "object" && "issues" in e)
    return Response.json(
      { error: "输入格式不正确", issues: e.issues },
      { status: 400 },
    );
  console.error(e instanceof Error ? e.message : "Unknown error");
  return Response.json(
    { error: e instanceof Error ? e.message : "请求失败" },
    { status: 400 },
  );
}
