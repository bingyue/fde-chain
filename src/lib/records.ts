import "server-only";
import { db, check, HttpError, configured } from "./db";
import { isAdmin, trusted } from "./auth";
import { kinds, type Kind, type Row, parseRecord } from "./model";
export function kindOf(v: string): Kind {
  if (!kinds.includes(v as Kind)) throw new HttpError(404, "资源类型不存在");
  return v as Kind;
}
export async function getRow(kind: Kind, id: string) {
  const r = check(await db().from(kind).select("*").eq("id", id).maybeSingle());
  if (!r) throw new HttpError(404, "记录不存在");
  return r as Row;
}
export async function canRead(r: Row, kind: Kind, wallet?: string) {
  if (
    r.visibility === "public" &&
    !["verifications", "applications"].includes(kind)
  )
    return true;
  if (!wallet) return false;
  if (r.owner === wallet || isAdmin(wallet)) return true;
  if (kind === "cases" && r.data.clientWallet === wallet) return true;
  if (
    kind === "projects" &&
    [r.data.clientWallet, ...((r.data.members as string[]) || [])].includes(
      wallet,
    )
  )
    return true;
  if (["contributions", "applications"].includes(kind)) {
    const p = await getRow("projects", String(r.data.projectId));
    return p.owner === wallet || p.data.clientWallet === wallet;
  }
  return false;
}
export async function listRows(kind: Kind, mode = "public", wallet?: string) {
  if (!configured()) return [];
  let query = db()
    .from(kind)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (mode === "issuance") {
    if (
      !wallet ||
      !(await trusted(wallet)) ||
      !["cases", "verifications"].includes(kind)
    )
      throw new HttpError(403, "需要可信签发方权限");
    query = query.eq("status", "approved").neq("owner", wallet);
  } else if (mode === "admin") {
    if (!wallet || !isAdmin(wallet)) throw new HttpError(403, "需要管理员权限");
  } else if (mode === "mine") {
    if (!wallet) throw new HttpError(401, "请先签名登录");
    query = query.eq("owner", wallet);
  } else if (mode === "inbox") {
    if (!wallet) throw new HttpError(401, "请先签名登录");
    if (kind === "applications") {
      const projects = check(
        await db().from("projects").select("id").eq("owner", wallet),
      );
      query = query.in(
        "project_id",
        projects.map((x) => x.id),
      );
    } else if (kind === "cases")
      query = query.eq("data->>clientWallet", wallet);
    else throw new HttpError(400, "不支持此收件箱");
  } else {
    if (["verifications", "applications"].includes(kind)) return [];
    query = query.eq("visibility", "public");
  }
  return check(await query) as Row[];
}
export async function validateRelations(
  kind: Kind,
  data: Record<string, unknown>,
  wallet: string,
) {
  if (data.evidenceId) {
    const e = check(
      await db()
        .from("evidence")
        .select("id")
        .eq("id", data.evidenceId)
        .eq("owner", wallet)
        .maybeSingle(),
    );
    if (!e) throw new HttpError(403, "证明材料不属于当前钱包");
  }
  if (kind === "cases" && data.projectId) {
    const p = await getRow("projects", String(data.projectId));
    if (
      ![p.owner, ...((p.data.members as string[]) || [])].includes(wallet) ||
      p.data.clientWallet !== data.clientWallet
    )
      throw new HttpError(403, "案例必须属于参与的项目，客户钱包需与项目一致");
  }
  if (kind === "verifications") {
    const p = await getRow("profiles", String(data.profileId));
    if (p.owner !== wallet) throw new HttpError(403, "只能申请自己的认证");
  }
  if (kind === "providers") {
    const p = await getRow("organizations", String(data.organizationId));
    if (p.owner !== wallet) throw new HttpError(403, "只能登记自己的组织");
  }
  if (kind === "agents" && data.previousVersionId) {
    const p = await getRow("agents", String(data.previousVersionId));
    if (p.owner !== wallet) throw new HttpError(403, "不能关联他人的版本");
  }
  if (["contributions", "applications"].includes(kind)) {
    const p = await getRow("projects", String(data.projectId));
    if (!(await canRead(p, "projects", wallet)))
      throw new HttpError(403, "无权访问项目");
    if (
      kind === "contributions" &&
      ![p.owner, ...((p.data.members as string[]) || [])].includes(wallet)
    )
      throw new HttpError(403, "需由项目负责人将钱包加入团队");
    if (kind === "applications" && (p.status !== "open" || p.owner === wallet))
      throw new HttpError(400, "项目已关闭或属于自己");
  }
  if (kind === "endorsements") {
    const c = await getRow("cases", String(data.caseId));
    if (c.data.clientWallet !== wallet || c.owner === wallet)
      throw new HttpError(403, "仅项目指定的客户钱包可背书，且不可自我背书");
  }
}
export async function createRecord(kind: Kind, input: unknown, wallet: string) {
  const parsed = parseRecord(kind, input);
  await validateRelations(kind, parsed.data, wallet);
  if (["verifications", "applications"].includes(kind))
    parsed.visibility = "private";
  if (kind === "providers") {
    const org = await getRow(
      "organizations",
      String((parsed.data as Record<string, unknown>).organizationId),
    );
    Object.assign(parsed.data, { organizationType: org.data.type });
  }
  const status =
    kind === "verifications"
      ? "submitted"
      : kind === "cases"
        ? "draft"
        : kind === "projects"
          ? "open"
          : "active";
  const row: Record<string, unknown> = {
    ...parsed,
    owner: wallet,
    updated_by: wallet,
    status,
  };
  if (kind !== "profiles") delete row.username;
  return check(await db().from(kind).insert(row).select().single()) as Row;
}
