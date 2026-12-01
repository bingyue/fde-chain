"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  ArrowUpRight,
  Layers,
  Upload,
  CheckCircle,
  Loader2,
  ExternalLink,
  ShieldCheck,
  Filter,
  X,
} from "lucide-react";
import {
  type Kind,
  type Row,
  labels,
  industries,
  roles,
  statusLabels,
} from "@/lib/model";
import { api, useAuth, WalletButton, AttestButton } from "./web3";
import { Button } from "./ui/button";
import { PageHeading } from "./home";
import type { CredentialKind } from "@/lib/config";
export const detailPath = (kind: Kind, r: Row) =>
  kind === "profiles" ? `/passport/${r.username}` : `/${kind}/${r.id}`;
const initial = (name: string) => name.slice(0, 2).toUpperCase();
const str = (v: unknown) =>
  Array.isArray(v)
    ? v.join(" · ")
    : typeof v === "boolean"
      ? v
        ? "支持"
        : "不支持"
      : String(v ?? "");
export function Catalog({
  kind,
  initialRows,
  unconfigured = false,
}: {
  kind: Kind;
  initialRows: Row[];
  unconfigured?: boolean;
}) {
  const [q, setQ] = useState("");
  const [industry, setIndustry] = useState("");
  const [skill, setSkill] = useState("");
  const [level, setLevel] = useState(0);
  const [minCases, setMinCases] = useState(0);
  const [proof, setProof] = useState<
    Record<string, { level: number; cases: number }>
  >({});
  const [proofState, setProofState] = useState("");
  const [role, setRole] = useState("");
  const rows = initialRows.filter(
    (r) =>
      (!q ||
        `${r.title} ${JSON.stringify(r.data)}`
          .toLowerCase()
          .includes(q.toLowerCase())) &&
      (!industry || r.data.industry === industry) &&
      (!skill ||
        str(r.data.skills).toLowerCase().includes(skill.toLowerCase())) &&
      (!role ||
        r.data.type === role ||
        r.data.role === role ||
        r.data.organizationType === role) &&
      (!level || (proof[r.owner]?.level || 0) >= level) &&
      (!minCases || (proof[r.owner]?.cases || 0) >= minCases),
  );
  async function loadProof() {
    setProofState("正在读取 EAS 实时证明…");
    try {
      const data = await api("/api/reputation");
      setProof(data.owners);
      setProofState("已按当前链上有效凭证筛选");
    } catch (e) {
      setProofState((e as Error).message);
    }
  }
  return (
    <>
      <div className="filters">
        <div className="search-box">
          <Search size={18} />
          <input
            aria-label="搜索"
            placeholder={`搜索${labels[kind]}、行业或技能…`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select
          aria-label="行业"
          value={industry}
          onChange={(e) => setIndustry(e.target.value)}
        >
          <option value="">全部行业</option>
          {industries.map((i) => (
            <option key={i}>{i}</option>
          ))}
        </select>
        <input
          className="skill-input"
          aria-label="技术能力"
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
          placeholder="技术能力 / RAG"
        />
        {kind === "agents" && (
          <select
            aria-label="资产类型"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="">全部类型</option>
            {["Agent", "Skill", "Workflow"].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        )}
        {kind === "providers" && (
          <>
            <select
              aria-label="服务商类型"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="">全部服务商类型</option>
              {["OPC", "AI Studio", "Service Provider", "Enterprise"].map(
                (r) => (
                  <option key={r}>{r}</option>
                ),
              )}
            </select>
            <select
              aria-label="认证等级"
              value={level}
              onChange={(e) => {
                setLevel(Number(e.target.value));
                void loadProof();
              }}
            >
              <option value={0}>全部认证等级</option>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  L{n} 及以上
                </option>
              ))}
            </select>
            <select
              aria-label="已验证案例数量"
              value={minCases}
              onChange={(e) => {
                setMinCases(Number(e.target.value));
                void loadProof();
              }}
            >
              <option value={0}>全部案例数量</option>
              <option value={1}>至少 1 个有效案例证明</option>
              <option value={3}>至少 3 个有效案例证明</option>
            </select>
          </>
        )}
      </div>
      {proofState && <p className="caption">{proofState}</p>}
      <div className="result-bar">
        <span>{rows.length} 份公开记录</span>
        <span>
          <Filter size={13} /> 最新登记优先
        </span>
      </div>
      {unconfigured && (
        <div className="notice">
          数据库尚未连接。完成 <Link href="/dashboard/settings">环境配置</Link>{" "}
          后，真实登记记录将出现在这里。
        </div>
      )}
      {rows.length ? (
        <div className="listing-grid">
          {rows.map((r) => (
            <Link className="record-card" href={detailPath(kind, r)} key={r.id}>
              <div className="card-top">
                <span className="avatar">{initial(r.title)}</span>
                <span className="tag">
                  {r.data.type ? str(r.data.type) : labels[kind]}
                </span>
              </div>
              <h3>
                {r.title}
                <ArrowUpRight size={17} />
              </h3>
              <p className="line-clamp">
                {str(r.data.description || r.data.bio || r.data.background) ||
                  "查看公开档案与关联证明。"}
              </p>
              <div className="tags">
                {[r.data.industry, ...((r.data.skills as string[]) || [])]
                  .filter(Boolean)
                  .slice(0, 4)
                  .map((t, i) => (
                    <span className="tag" key={i}>
                      {str(t)}
                    </span>
                  ))}
              </div>
              <div className="record-footer">
                <span>
                  {proof[r.owner]?.level
                    ? `L${proof[r.owner].level} · 实时有效认证`
                    : "自主登记 · 待核验"}
                </span>
                <span>查看证据 →</span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <Empty
          title={
            q || industry || skill || level
              ? "没有符合条件的记录"
              : "网络正在等待第一份真实记录"
          }
          text="登记自己的能力、案例与资产，让未来的合作从证据开始。"
          href={`/dashboard/${kind === "profiles" ? "profile" : kind}`}
          action={`登记${labels[kind]}`}
        />
      )}
    </>
  );
}
export function Empty({
  title,
  text,
  href,
  action,
}: {
  title: string;
  text: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className="empty">
      <div className="icon-tile">
        <Layers size={26} />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
      {href && (
        <Link className="btn btn-outline btn-sm" href={href}>
          {action}
          <ArrowUpRight size={14} />
        </Link>
      )}
    </div>
  );
}
export function AuthGate({
  children,
  admin = false,
}: {
  children: React.ReactNode;
  admin?: boolean;
}) {
  const { session, loading } = useAuth();
  if (loading)
    return (
      <div className="empty">
        <Loader2 className="spin" />
        正在读取登录状态…
      </div>
    );
  if (!session)
    return (
      <div className="auth-gate">
        <ShieldCheck size={40} />
        <h2>从连接你的身份开始。</h2>
        <p>钱包连接后还需签名登录，才能保存资料、提交申请或管理交付。</p>
        <WalletButton />
      </div>
    );
  if (admin && !session.admin)
    return (
      <Empty
        title="此页面需要管理员权限"
        text="当前钱包不在管理员名单中。普通用户可以在个人控制台提交认证申请。"
      />
    );
  return <>{children}</>;
}
type Field = {
  key: string;
  label: string;
  type?: "textarea" | "tags" | "boolean" | "select" | "date" | "number" | "url";
  options?: readonly string[];
  required?: boolean;
  hint?: string;
};
const common: Field[] = [
  { key: "description", label: "简介", type: "textarea", required: true },
  { key: "industry", label: "所属行业", type: "select", options: industries },
  {
    key: "skills",
    label: "技术能力 / 标签",
    type: "tags",
    hint: "使用逗号或换行分隔，例如 RAG, LangGraph, MCP",
  },
];
const evidence: Field = {
  key: "evidenceId",
  label: "证明材料 ID",
  hint: "上传文件后自动填写；原文件保持私有",
};
export const fields: Record<Kind, Field[]> = {
  profiles: [
    {
      key: "role",
      label: "角色",
      type: "select",
      options: roles,
      required: true,
    },
    { key: "bio", label: "个人介绍", type: "textarea", required: true },
    { key: "organization", label: "组织名称" },
    ...common.slice(1),
    { key: "expertise", label: "行业经验", type: "tags" },
    { key: "github", label: "GitHub", type: "url" },
    { key: "website", label: "Website", type: "url" },
    { key: "x", label: "X", type: "url" },
    { key: "avatar", label: "头像 HTTPS URL", type: "url" },
  ],
  organizations: [
    {
      key: "type",
      label: "组织类型",
      type: "select",
      options: ["OPC", "AI Studio", "Enterprise", "Service Provider"],
      required: true,
    },
    ...common,
    { key: "website", label: "官网", type: "url" },
  ],
  providers: [
    {
      key: "organizationId",
      label: "组织 ID",
      required: true,
      hint: "先登记组织，在下方组织列表复制 ID",
    },
    ...common,
    {
      key: "contact",
      label: "公开联系链接",
      type: "url",
      required: true,
      hint: "例如预约页面或公司联系页；不要填写敏感个人信息",
    },
    { key: "portfolio", label: "项目作品 URL", type: "tags" },
  ],
  cases: [
    ...common,
    {
      key: "projectId",
      label: "关联项目 ID（可选）",
      hint: "关联 FDE Work 项目后，指定客户的链上背书会生成项目验收记录",
    },
    { key: "background", label: "项目背景", type: "textarea", required: true },
    { key: "solution", label: "技术方案", type: "textarea", required: true },
    {
      key: "results",
      label: "交付效果 / 指标",
      type: "textarea",
      required: true,
    },
    { key: "deliveryDate", label: "交付日期", type: "date", required: true },
    {
      key: "clientWallet",
      label: "指定客户钱包",
      required: true,
      hint: "客户用此钱包签名背书，禁止自我背书",
    },
    { key: "participants", label: "交付团队 / 参与人员", type: "tags" },
    { key: "agents", label: "使用的 Agent / Skill", type: "tags" },
    evidence,
    {
      key: "publicConsent",
      label: "我已获得公开上述案例内容的授权",
      type: "boolean",
    },
  ],
  agents: [
    {
      key: "type",
      label: "资产类型",
      type: "select",
      options: ["Agent", "Skill", "Workflow"],
      required: true,
    },
    ...common,
    { key: "version", label: "版本号", required: true },
    { key: "mcp", label: "支持 MCP", type: "boolean" },
    { key: "github", label: "GitHub URL", type: "url" },
    { key: "demo", label: "Demo URL", type: "url" },
    { key: "license", label: "License", required: true },
    { key: "evaluation", label: "可公开的评测摘要", type: "textarea" },
    evidence,
    { key: "previousVersionId", label: "上一个版本 ID（可选）" },
  ],
  projects: [
    ...common,
    { key: "clientWallet", label: "指定客户钱包", required: true },
    { key: "budget", label: "预算区间（仅登记）" },
    { key: "milestones", label: "交付里程碑", type: "tags" },
    {
      key: "members",
      label: "受邀成员钱包",
      type: "tags",
      hint: "以逗号或换行分隔。成员签署贡献凭证表示接受参与。",
    },
    {
      key: "revenueRules",
      label: "收益分配约定",
      type: "textarea",
      hint: "只登记协议，不执行资金分配",
    },
  ],
  verifications: [
    {
      key: "profileId",
      label: "Passport ID",
      required: true,
      hint: "从数字护照管理页复制 ID",
    },
    { key: "level", label: "申请等级 L1–L4", type: "number", required: true },
    {
      key: "description",
      label: "认证理由与证明说明（至少 20 字）",
      type: "textarea",
      required: true,
    },
    { ...evidence, required: true },
  ],
  contributions: [
    { key: "projectId", label: "项目 ID", required: true },
    { key: "role", label: "参与角色", required: true },
    { key: "milestone", label: "交付里程碑", required: true },
    {
      key: "description",
      label: "贡献内容（至少 10 字）",
      type: "textarea",
      required: true,
    },
  ],
  endorsements: [
    { key: "caseId", label: "验收案例 ID", required: true },
    {
      key: "description",
      label: "客户验收评价（至少 10 字）",
      type: "textarea",
      required: true,
    },
  ],
  applications: [
    { key: "projectId", label: "项目 ID", required: true },
    {
      key: "description",
      label: "合作申请（至少 20 字）",
      type: "textarea",
      required: true,
    },
    { key: "contact", label: "联系链接", type: "url", required: true },
  ],
};
export function RecordForm({
  kind,
  row,
  onSaved,
  onCancel,
}: {
  kind: Kind;
  row?: Row;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [data, setData] = useState<Record<string, unknown>>(row?.data || {});
  const [title, setTitle] = useState(row?.title || "");
  const [username, setUsername] = useState(row?.username || "");
  const [visibility, setVisibility] = useState(row?.visibility || "private");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [fileHash, setFileHash] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    for (const key of ["projectId", "caseId", "profileId"])
      if (params.has(key)) setData((d) => ({ ...d, [key]: params.get(key) }));
  }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const parsed: Record<string, unknown> = {};
      for (const f of fields[kind]) {
        const value = data[f.key];
        if (f.type === "tags")
          parsed[f.key] = Array.isArray(value)
            ? value
            : String(value || "")
                .split(/[,，\n]/)
                .map((s) => s.trim())
                .filter(Boolean);
        else if (f.type === "number") parsed[f.key] = Number(value);
        else if (f.type === "boolean") parsed[f.key] = Boolean(value);
        else if (value !== undefined && value !== "") parsed[f.key] = value;
        else if (f.type === "select") parsed[f.key] = f.options?.[0];
      }
      await api(
        `/api/records/${kind}${row ? `/${row.id}` : ""}`,
        {
          title,
          username: kind === "profiles" ? username : undefined,
          visibility,
          data: parsed,
        },
        row ? "PATCH" : "POST",
      );
      onSaved();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="record-form panel" onSubmit={submit}>
      <div className="form-heading">
        <h2>
          {row ? "编辑" : "登记"}
          {labels[kind]}
        </h2>
        <button type="button" aria-label="关闭表单" onClick={onCancel}>
          <X />
        </button>
      </div>
      <div className="form-grid">
        <label>
          名称 / 标题
          <input
            required
            minLength={2}
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        {kind === "profiles" && (
          <label>
            唯一用户名
            <input
              required
              pattern="[a-z0-9][a-z0-9_-]{2,31}"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="例如 alex-chen"
            />
          </label>
        )}
        {fields[kind].map((f) => (
          <label
            key={f.key}
            className={
              f.type === "textarea"
                ? "full"
                : f.type === "boolean"
                  ? "check-field"
                  : ""
            }
          >
            {f.type === "boolean" ? (
              <>
                <input
                  type="checkbox"
                  checked={Boolean(data[f.key])}
                  onChange={(e) =>
                    setData({ ...data, [f.key]: e.target.checked })
                  }
                />
                {f.label}
              </>
            ) : (
              <>
                {f.label}
                {f.required && <span className="required"> *</span>}
                {f.type === "textarea" ? (
                  <textarea
                    required={f.required}
                    rows={4}
                    value={str(data[f.key])}
                    onChange={(e) =>
                      setData({ ...data, [f.key]: e.target.value })
                    }
                  />
                ) : f.type === "select" ? (
                  <select
                    value={str(data[f.key]) || f.options?.[0]}
                    onChange={(e) =>
                      setData({ ...data, [f.key]: e.target.value })
                    }
                  >
                    {f.options?.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    required={f.required}
                    type={
                      f.type === "date"
                        ? "date"
                        : f.type === "number"
                          ? "number"
                          : f.type === "url"
                            ? "url"
                            : "text"
                    }
                    min={f.type === "number" ? 1 : undefined}
                    max={f.type === "number" ? 4 : undefined}
                    value={
                      Array.isArray(data[f.key])
                        ? (data[f.key] as string[]).join(", ")
                        : str(data[f.key])
                    }
                    onChange={(e) =>
                      setData({ ...data, [f.key]: e.target.value })
                    }
                  />
                )}
              </>
            )}
            {f.hint && <small>{f.hint}</small>}
          </label>
        ))}
        {fields[kind].some((f) => f.key === "evidenceId") && (
          <div className="upload-box full">
            <Upload size={22} />
            <div>
              <b>上传私有证明材料</b>
              <p>
                PDF / TXT / JSON / PNG / JPEG，最大 4 MB。服务端计算 SHA-256。
              </p>
              <input
                aria-label="上传私有证明材料"
                type="file"
                disabled={uploading}
                accept=".pdf,.txt,.json,.png,.jpg,.jpeg"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploading(true);
                  setMessage("");
                  try {
                    const form = new FormData();
                    form.set("file", file);
                    const res = await fetch("/api/evidence", {
                      method: "POST",
                      body: form,
                    });
                    const result = await res.json();
                    if (!res.ok) throw new Error(result.error);
                    setData((d) => ({ ...d, evidenceId: result.evidence.id }));
                    setFileHash(result.evidence.hash);
                  } catch (e) {
                    setMessage((e as Error).message);
                  } finally {
                    setUploading(false);
                  }
                }}
              />
              {uploading && <small>上传并计算摘要中…</small>}
              {fileHash && (
                <code className="hash-box">SHA-256: {fileHash}</code>
              )}
            </div>
          </div>
        )}
        {!["verifications", "applications"].includes(kind) && (
          <label>
            可见范围
            <select
              value={visibility}
              onChange={(e) =>
                setVisibility(e.target.value as "private" | "public")
              }
            >
              <option value="private">私有 · 仅自己与授权参与方</option>
              <option value="public">公开 · 可分享并出现在目录</option>
            </select>
            <small>证明文件始终私有。公开前请确认已获得授权。</small>
          </label>
        )}
      </div>
      {message && (
        <p className="error" role="alert">
          {message}
        </p>
      )}
      <div className="form-actions">
        <Button disabled={busy || uploading} type="submit">
          {busy ? (
            <Loader2 size={16} className="spin" />
          ) : (
            <CheckCircle size={16} />
          )}
          保存{labels[kind]}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          取消
        </Button>
      </div>
    </form>
  );
}
const credentialKinds: Partial<Record<Kind, CredentialKind>> = {
  verifications: "profile",
  cases: "case",
  agents: "agent",
  contributions: "contribution",
  endorsements: "endorsement",
};
export function RecordManager({
  kind,
  adminMode = false,
  scope = "mine",
  allowCreate = true,
}: {
  kind: Kind;
  adminMode?: boolean;
  scope?: string;
  allowCreate?: boolean;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Row>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const { session } = useAuth();
  const router = useRouter();
  const [reasons, setReasons] = useState<Record<string, string>>({});
  async function refresh() {
    setLoading(true);
    try {
      setRows(
        (await api(`/api/records/${kind}?scope=${adminMode ? "admin" : scope}`))
          .rows,
      );
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (session) void refresh();
  }, [kind, session?.wallet, adminMode, scope]);
  async function action(id: string, body: unknown) {
    setBusy(id);
    try {
      await api(`/api/records/${kind}/${id}`, body, "PATCH");
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  return (
    <div className="manager">
      <div className="manager-heading">
        <h2>
          {adminMode ? "审核" : scope === "inbox" ? "收到的" : "我的"}
          {labels[kind]}
        </h2>
        {!adminMode && allowCreate && (
          <Button
            size="sm"
            onClick={() => {
              setEdit(undefined);
              setOpen(true);
            }}
          >
            <Plus size={15} />
            登记{labels[kind]}
          </Button>
        )}
      </div>
      {open && (
        <RecordForm
          key={edit?.id || kind}
          kind={kind}
          row={edit}
          onCancel={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            void refresh();
            router.refresh();
          }}
        />
      )}
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {loading ? (
        <div className="notice">正在读取真实记录…</div>
      ) : rows.length ? (
        <div className="managed-list">
          {rows.map((r) => (
            <article className="managed-row panel" key={r.id}>
              <div className="managed-row-top">
                <div>
                  <span className="tag">
                    {statusLabels[r.status] || r.status}
                  </span>
                  <h3>{r.title}</h3>
                  <code className="record-id">ID: {r.id}</code>
                </div>
                <span className="caption">
                  {r.visibility === "public" ? "公开" : "私有"}
                </span>
              </div>
              <p>{str(r.data.description || r.data.bio || r.data.results)}</p>
              {r.data.review != null && (
                <p className="notice">
                  审核意见：
                  {str((r.data.review as Record<string, unknown>).reason)}
                </p>
              )}
              <div className="row-actions">
                {!["verifications", "applications"].includes(kind) && (
                  <Link className="text-link" href={detailPath(kind, r)}>
                    查看档案 <ArrowUpRight size={14} />
                  </Link>
                )}
                {r.owner === session?.wallet &&
                  !["submitted", "approved"].includes(r.status) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEdit(r);
                        setOpen(true);
                      }}
                    >
                      编辑
                    </Button>
                  )}
                {["cases", "verifications"].includes(kind) &&
                  ["draft", "rejected"].includes(r.status) &&
                  r.owner === session?.wallet && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy === r.id}
                      onClick={() => action(r.id, { action: "submit" })}
                    >
                      提交认证审核
                    </Button>
                  )}
                {r.data.evidenceId != null && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      try {
                        const result = await api(
                          `/api/evidence?id=${r.data.evidenceId}`,
                        );
                        window.open(
                          result.url,
                          "_blank",
                          "noopener,noreferrer",
                        );
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    下载私有证明 <ExternalLink size={13} />
                  </Button>
                )}
                {credentialKinds[kind] &&
                  ((["verifications", "cases"].includes(kind) &&
                    (adminMode || scope === "issuance") &&
                    r.status === "approved") ||
                    !["verifications", "cases"].includes(kind)) && (
                    <AttestButton
                      kind={credentialKinds[kind]!}
                      id={r.id}
                      onDone={refresh}
                    />
                  )}
                {scope === "inbox" && kind === "cases" && (
                  <Link
                    href={`/dashboard/projects?caseId=${r.id}`}
                    className="btn btn-outline btn-sm"
                  >
                    客户验收与背书
                  </Link>
                )}
              </div>
              {adminMode && r.status === "submitted" && (
                <div className="review-actions">
                  <input
                    aria-label={`审核意见 ${r.title}`}
                    placeholder="填写审核依据或退回理由（至少 5 字）"
                    value={reasons[r.id] || ""}
                    onChange={(e) =>
                      setReasons({ ...reasons, [r.id]: e.target.value })
                    }
                  />
                  <Button
                    size="sm"
                    disabled={
                      busy === r.id ||
                      r.owner === session?.wallet ||
                      (reasons[r.id]?.length || 0) < 5
                    }
                    onClick={() =>
                      action(r.id, {
                        action: "review",
                        decision: "approved",
                        reason: reasons[r.id],
                      })
                    }
                  >
                    审核通过
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={
                      busy === r.id ||
                      r.owner === session?.wallet ||
                      (reasons[r.id]?.length || 0) < 5
                    }
                    onClick={() =>
                      action(r.id, {
                        action: "review",
                        decision: "rejected",
                        reason: reasons[r.id],
                      })
                    }
                  >
                    退回
                  </Button>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <Empty
          title={`尚无${labels[kind]}`}
          text={
            adminMode
              ? "新的申请会出现在这里。审核通过后需签发方使用钱包发起真实 EAS 交易。"
              : "点击登记按钮添加第一份记录。资料保存到数据库，链上存证需要单独签名交易。"
          }
        />
      )}
    </div>
  );
}
export function DashboardModules({ section }: { section: string }) {
  const [tab, setTab] = useState("projects");
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (p.has("caseId")) setTab("endorsements");
    else if (p.has("projectId")) setTab("applications");
  }, []);
  if (section === "profile") return <RecordManager kind="profiles" />;
  if (section === "verification") return <RecordManager kind="verifications" />;
  if (section === "providers")
    return (
      <>
        <RecordManager kind="organizations" />
        <RecordManager kind="providers" />
      </>
    );
  if (section === "cases" || section === "agents")
    return <RecordManager kind={section} />;
  if (section === "projects") {
    const tabs = [
      ["projects", "项目与需求"],
      ["contributions", "我的贡献"],
      ["endorsements", "客户背书"],
      ["applications", "合作申请"],
      ["inbox", "收到的申请"],
      ["acceptance", "待客户验收"],
    ];
    return (
      <>
        <div className="tabs">
          {tabs.map(([key, name]) => (
            <button
              key={key}
              className={tab === key ? "active" : ""}
              onClick={() => setTab(key)}
            >
              {name}
            </button>
          ))}
        </div>
        <RecordManager
          key={tab}
          kind={
            tab === "inbox"
              ? "applications"
              : tab === "acceptance"
                ? "cases"
                : (tab as Kind)
          }
          scope={["inbox", "acceptance"].includes(tab) ? "inbox" : "mine"}
          allowCreate={!["inbox", "acceptance"].includes(tab)}
        />
      </>
    );
  }
  return null;
}
