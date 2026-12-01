import { z } from "zod";
import { reviewedData } from "@/lib/review-policy";
import { db, check, fail, HttpError } from "@/lib/db";
import { session, origin, isAdmin } from "@/lib/auth";
import { kindOf, getRow, canRead, validateRelations } from "@/lib/records";
import { parseRecord } from "@/lib/model";
type Ctx = { params: Promise<{ kind: string; id: string }> };
export async function GET(_: Request, c: Ctx) {
  try {
    const { kind: k, id } = await c.params;
    z.uuid().parse(id);
    const kind = kindOf(k);
    const row = await getRow(kind, id);
    const s = await session(false);
    if (!(await canRead(row, kind, s?.wallet)))
      throw new HttpError(404, "记录不存在");
    return Response.json({ row });
  } catch (e) {
    return fail(e);
  }
}
export async function PATCH(req: Request, c: Ctx) {
  try {
    origin(req);
    const s = (await session())!;
    const { kind: k, id } = await c.params;
    z.uuid().parse(id);
    const kind = kindOf(k);
    const row = await getRow(kind, id);
    const body = await req.json();
    let patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
      updated_by: s.wallet,
    };
    if (body.action === "review") {
      if (!isAdmin(s.wallet) || row.owner === s.wallet)
        throw new HttpError(403, "需独立管理员审核，不可自审");
      if (
        !["cases", "verifications"].includes(kind) ||
        row.status !== "submitted"
      )
        throw new HttpError(409, "当前记录不可审核");
      const decision = z.enum(["approved", "rejected"]).parse(body.decision);
      const reason = z.string().trim().min(5).max(2000).parse(body.reason);
      patch = { ...patch, ...reviewedData(row, s.wallet, decision, reason) };
    } else {
      if (row.owner !== s.wallet) throw new HttpError(403, "无权修改");
      if (body.action === "submit") {
        if (
          !["cases", "verifications"].includes(kind) ||
          !["draft", "rejected"].includes(row.status) ||
          !row.data.evidenceId
        )
          throw new HttpError(409, "需要草稿案例及证明材料");
        patch.status = "submitted";
        patch.data = { ...row.data, reviews: [], review: null };
      } else {
        if (["submitted", "approved"].includes(row.status))
          throw new HttpError(409, "审核中的记录已锁定，请创建新版本");
        const linked = check(
          await db()
            .from("attestations")
            .select("uid")
            .eq("entity_table", kind)
            .eq("entity_id", id)
            .limit(1),
        );
        const pending = check(
          await db()
            .from("attestation_requests")
            .select("id")
            .eq("entity_table", kind)
            .eq("entity_id", id)
            .limit(1),
        );
        if (linked.length || pending.length)
          throw new HttpError(409, "链上存证记录已锁定，请登记新版本");
        const parsed = parseRecord(kind, body);
        await validateRelations(kind, parsed.data, s.wallet);
        patch = { ...patch, ...parsed };
        if (kind !== "profiles") delete patch.username;
        if (["applications", "verifications"].includes(kind))
          patch.visibility = "private";
      }
    }
    const result = check(
      await db()
        .from(kind)
        .update(patch)
        .eq("id", id)
        .eq("updated_at", row.updated_at)
        .select()
        .maybeSingle(),
    );
    if (!result) throw new HttpError(409, "记录已更新，请刷新后重试");
    return Response.json({ row: result });
  } catch (e) {
    return fail(e);
  }
}
