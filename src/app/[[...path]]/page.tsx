import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  ArrowRight,
  ShieldCheck,
  Check,
  Layers,
  Fingerprint,
} from "lucide-react";
import { Home, PageHeading } from "@/components/home";
import { WorkspaceShell } from "@/components/shell";
import { modules } from "@/lib/modules";
import {
  Catalog,
  AuthGate,
  DashboardModules,
  RecordManager,
  Empty,
  detailPath,
} from "@/components/records-ui";
import {
  VerifySearch,
  CredentialView,
  Settings,
  Issuers,
  AuditLog,
  ShareButton,
  ReputationBadge,
} from "@/components/verification-ui";
import { listRows, getRow, canRead } from "@/lib/records";
import { configured, db, check, HttpError } from "@/lib/db";
import { session } from "@/lib/auth";
import { type Kind, type Row, labels } from "@/lib/model";
import { chain } from "@/lib/config";
export const dynamic = "force-dynamic";
const catalogInfo: Partial<
  Record<Kind, { title: string; en: string; description: string }>
> = {
  providers: {
    title: "找到真正能交付的伙伴。",
    en: "FDE MARKET",
    description:
      "连接 FDE 工程师、OPC 与 AI Studio。通过案例、证据和可信履历，开启下一次合作。",
  },
  cases: {
    title: "每一次交付，都值得被记录。",
    en: "FDE CASES",
    description:
      "探索来自真实业务场景的 AI 项目，查看交付成果、客户背书与链上证明。",
  },
  agents: {
    title: "让智能资产，有可信档案。",
    en: "FDE AGENT",
    description:
      "发现 Agent、Skill 与 Workflow。查看版本、能力、评测摘要和开发者身份。",
  },
  projects: {
    title: "把业务问题，变成共同的交付。",
    en: "FDE WORK",
    description: "发布企业需求、寻找项目伙伴，记录团队贡献与客户验收。",
  },
  profiles: {
    title: "发现交付背后的人。",
    en: "FDE PASSPORT",
    description: "钱包定义身份，真实工作积累可信履历。",
  },
};
const levels = [
  [
    "L0",
    "Self Claimed",
    "自主登记",
    "用户自行填写的身份和能力，不代表经过独立验证。",
  ],
  [
    "L1",
    "Identity Verified",
    "身份验证",
    "独立审核身份材料，并由可信签发方签署证明。",
  ],
  [
    "L2",
    "Capability Verified",
    "能力验证",
    "审核技术作品、专业能力与可追溯的评测证据。",
  ],
  [
    "L3",
    "Delivery Verified",
    "交付验证",
    "以真实交付、客户确认和项目证据支持认证。",
  ],
  [
    "L4",
    "Trusted Partner",
    "可信伙伴",
    "经过多方材料审核，形成有来源的合作信任。",
  ],
];
async function getCounts() {
  if (!configured()) return [0, 0, 0, 0, 0];
  return await Promise.all(
    ["profiles", "organizations", "providers", "cases", "agents"].map(
      async (t) => {
        const r = await db()
          .from(t)
          .select("id", { count: "exact", head: true })
          .eq("visibility", "public");
        check(r);
        return r.count || 0;
      },
    ),
  );
}
function Verified() {
  return (
    <main className="container section">
      <PageHeading
        eyebrow="FDE VERIFIED / EVIDENCE-BASED TRUST"
        title="信任，有据可查。"
        description="认证不出售，声誉不刷分。每一个等级都由明确的证据、审核者与链上凭证支持。"
        action={
          <Link href="/dashboard/verification" className="btn btn-primary">
            申请认证 <ArrowUpRight size={17} />
          </Link>
        }
      />
      <VerifySearch />
      <div className="verification-levels">
        {levels.map(([l, en, t, d], i) => (
          <article key={l} className={i === 3 ? "level featured" : "level"}>
            <span className="level-number">{l}</span>
            <h3>{t}</h3>
            <small>{en}</small>
            <p>{d}</p>
            <div>
              <ShieldCheck size={16} />
              {i ? "独立审核 + EAS 凭证" : "Self claimed / 未验证"}
            </div>
          </article>
        ))}
      </div>
      <div className="two-col section">
        <div className="panel">
          <span className="eyebrow">WHAT WE VERIFY</span>
          <h2>看证据，理解声誉。</h2>
          <p>
            身份、技术能力、交付经验、客户背书、开源贡献、社区贡献和 Agent
            评测，分别保留来源。资产自主登记与参与者贡献签名不等于第三方认证。
          </p>
          <p>
            链上存在一份证明，不代表其内容一定真实。核验页面同时展示签发方是否可信、原始内容是否匹配、凭证是否撤销或过期。
          </p>
        </div>
        <div className="panel">
          <span className="eyebrow">YOUR DATA, YOUR CONTROL</span>
          <h2>证明完整性，保护原始材料。</h2>
          <p>
            客户合同、私有评测和商业材料保存在私有 Storage
            中。只有内容摘要、钱包与凭证信息进入公开区块链。
          </p>
          <p>
            提交 → 独立审核 → 钱包签名 →
            链上确认。审核通过不会自动提升为有效链上认证。
          </p>
        </div>
      </div>
    </main>
  );
}
const displayNames: Record<string, string> = {
  bio: "个人介绍",
  description: "简介",
  role: "角色",
  organization: "组织",
  industry: "行业",
  skills: "技术能力",
  expertise: "行业经验",
  background: "项目背景",
  solution: "技术方案",
  results: "交付成果",
  deliveryDate: "交付日期",
  participants: "交付团队",
  agents: "使用的 Agent / Skill",
  type: "类型",
  version: "版本",
  mcp: "MCP 支持",
  license: "许可证",
  evaluation: "评测摘要",
  previousVersionId: "上一版本 ID",
  github: "GitHub",
  website: "网站",
  x: "X",
  demo: "Demo",
  portfolio: "作品集",
  contact: "公开联系方式",
  milestones: "交付里程碑",
  members: "受邀团队钱包",
  budget: "预算",
  revenueRules: "收益分配约定",
  clientWallet: "指定客户钱包",
  milestone: "贡献里程碑",
  projectId: "关联项目",
  caseId: "关联案例",
};
async function Detail({ kind, row }: { kind: Kind; row: Row }) {
  const proofs = configured()
    ? check(
        await db()
          .from("attestations")
          .select("uid,kind,issuer,created_at")
          .eq("recipient", row.owner)
          .order("created_at", { ascending: false })
          .limit(100),
      )
    : [];
  let related = proofs;
  if (kind !== "profiles" && configured()) {
    related = check(
      await db()
        .from("attestations")
        .select("uid,kind,issuer,created_at")
        .eq("entity_table", kind)
        .eq("entity_id", row.id)
        .order("created_at", { ascending: false }),
    );
    if (kind === "cases") {
      const endorsements = check(
        await db().from("endorsements").select("id").eq("case_id", row.id),
      );
      if (endorsements.length)
        related.push(
          ...check(
            await db()
              .from("attestations")
              .select("uid,kind,issuer,created_at")
              .eq("entity_table", "endorsements")
              .in(
                "entity_id",
                endorsements.map((e) => e.id),
              ),
          ),
        );
    }
  }
  const portfolio = kind === "profiles" ? await listRows("cases") : [];
  return (
    <main className="container section">
      <div className="breadcrumb">
        <Link href={kind === "profiles" ? "/explore" : `/${kind}`}>
          {labels[kind]}
        </Link>
        <span>/</span>
        {row.title}
      </div>
      <div className="detail-hero">
        <div className="profile-avatar">
          {row.data.avatar && /^https?:\/\//.test(String(row.data.avatar)) ? (
            <img
              src={String(row.data.avatar)}
              alt={row.title}
              referrerPolicy="no-referrer"
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                borderRadius: 20,
              }}
            />
          ) : (
            <Fingerprint size={44} />
          )}
        </div>
        <div>
          <span className="eyebrow">
            {kind === "profiles"
              ? `@${row.username}`
              : "REGISTERED DELIVERY RECORD"}
          </span>
          <h1>{row.title}</h1>
          <p>{String(row.data.role || row.data.industry || labels[kind])}</p>
          <code>{row.owner}</code>
        </div>
        <ShareButton />
      </div>
      <div className="detail-grid">
        <div>
          <div className="panel">
            <div className="section-heading">
              <h2>公开档案</h2>
              <span className="tag">
                {row.visibility === "public" ? "公开记录" : "授权访问"}
              </span>
            </div>
            <dl className="detail-content">
              {Object.entries(row.data)
                .filter(
                  ([k, v]) =>
                    displayNames[k] &&
                    v !== "" &&
                    v != null &&
                    (!Array.isArray(v) || v.length),
                )
                .map(([k, v]) => (
                  <div key={k}>
                    <dt>{displayNames[k]}</dt>
                    <dd>
                      {["github", "website", "x", "demo", "contact"].includes(
                        k,
                      ) && /^https?:\/\//.test(String(v)) ? (
                        <a
                          className="text-link"
                          href={String(v)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {String(v)} <ArrowUpRight size={13} />
                        </a>
                      ) : Array.isArray(v) ? (
                        <div className="tags">
                          {v.map((item, i) => (
                            <span className="tag" key={i}>
                              {String(item)}
                            </span>
                          ))}
                        </div>
                      ) : typeof v === "boolean" ? (
                        v ? (
                          "支持"
                        ) : (
                          "不支持"
                        )
                      ) : (
                        String(v)
                      )}
                    </dd>
                  </div>
                ))}
            </dl>
          </div>
          {kind === "profiles" && (
            <div className="panel">
              <h2>公开项目履历</h2>
              {portfolio
                .filter((r) => r.owner === row.owner)
                .map((r) => (
                  <Link
                    className="portfolio-link"
                    key={r.id}
                    href={`/cases/${r.id}`}
                  >
                    {r.title}
                    <ArrowUpRight size={16} />
                  </Link>
                ))}
            </div>
          )}
        </div>
        <aside>
          <div className="panel proof-panel">
            <ShieldCheck size={28} />
            <h2>证明与来源</h2>
            <ReputationBadge wallet={row.owner} />
            <p>
              以下是关联凭证索引。点击逐一从 EAS
              查询当前有效性、签发者和撤销状态。
            </p>
            {related.length ? (
              related.map((p) => (
                <Link
                  className="proof-link"
                  key={p.uid}
                  href={`/verify/${p.uid}`}
                >
                  <span>{p.kind.toUpperCase()} / 链上凭证</span>
                  <code>
                    {p.uid.slice(0, 12)}…{p.uid.slice(-6)}
                  </code>
                  <small>
                    签发者 {p.issuer.slice(0, 10)}… <ArrowUpRight size={13} />
                  </small>
                </Link>
              ))
            ) : (
              <div className="notice">
                L0 · Self Claimed
                <br />
                尚无关联的链上证明。
              </div>
            )}
            <p className="caption">
              登记内容不等于独立认证。无公开证据的维度不计算声誉。
            </p>
          </div>
          {kind === "cases" && (
            <Link
              className="btn btn-primary full-width"
              href={`/dashboard/projects?caseId=${row.id}`}
            >
              我是客户，确认交付 <ArrowUpRight size={16} />
            </Link>
          )}
          {kind === "projects" && (
            <Link
              className="btn btn-primary full-width"
              href={`/dashboard/projects?projectId=${row.id}`}
            >
              申请项目合作 <ArrowUpRight size={16} />
            </Link>
          )}
          {kind === "providers" && row.data.contact != null && (
            <a
              className="btn btn-primary full-width"
              href={String(row.data.contact)}
              target="_blank"
              rel="noreferrer"
            >
              联系服务商 <ArrowUpRight size={16} />
            </a>
          )}
          <div className="panel">
            <span className="eyebrow">RECORD INFORMATION</span>
            <p className="record-id">ID / {row.id}</p>
            <p className="caption">
              登记于{" "}
              {new Date(row.created_at).toLocaleDateString("zh-CN", {
                timeZone: "Asia/Shanghai",
              })}
            </p>
            <p className="caption">网络 / {chain.name}</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
export default async function Page({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const path = (await params).path || [];
  const [root, slug] = path;
  if (path.length > 2) notFound();
  if (!root) return <Home counts={await getCounts()} />;
  if (root === "verified" && !slug) return <Verified />;
  if (root === "verify")
    return (
      <main className="container section">
        <PageHeading
          eyebrow="ON-CHAIN VERIFICATION"
          title="验证一份凭证。"
          description="直接读取 EAS 合约，核对签发者、接收者、Schema、完整性和撤销状态。"
        />
        <VerifySearch />
        {slug && <CredentialView uid={slug} />}
      </main>
    );
  if (root === "explore" && !slug)
    return (
      <main className="container section">
        <PageHeading
          eyebrow="EXPLORE / FDE CHAIN"
          title="真实工作，连接成网。"
          description="发现构建 AI 经济的工程师、团队、项目与智能资产。"
          action={
            <Link href="/dashboard" className="btn btn-primary">
              加入网络 <ArrowUpRight size={16} />
            </Link>
          }
        />
        <div className="module-grid">
          {modules.map((m) => (
            <Link className="module-card" href={m.href} key={m.name}>
              <div className="icon-tile">
                <m.icon />
              </div>
              <h3>{m.name}</h3>
              <p>{m.description}</p>
              <span className="text-link">
                {m.cn}
                <ArrowUpRight size={16} />
              </span>
            </Link>
          ))}
        </div>
        <div className="section">
          <h2>网络中的人</h2>
          <Catalog
            kind="profiles"
            initialRows={await listRows("profiles")}
            unconfigured={!configured()}
          />
        </div>
      </main>
    );
  if (root === "dashboard") {
    const section = slug || "overview";
    if (
      ![
        "overview",
        "profile",
        "verification",
        "providers",
        "cases",
        "agents",
        "projects",
        "settings",
        "issuance",
      ].includes(section)
    )
      notFound();
    const titles: Record<string, string> = {
      issuance: "签署经过审核的真实证明。",
      overview: "你的交付，正在积累信任。",
      profile: "管理你的数字护照。",
      verification: "让能力获得独立验证。",
      providers: "加入可信服务商网络。",
      cases: "记录真实项目交付。",
      agents: "登记你的智能资产。",
      projects: "把合作变成可验证的交付。",
      settings: "钱包、账户与网络。",
    };
    return (
      <WorkspaceShell>
        <PageHeading
          eyebrow="MY WORKSPACE / FDE CHAIN"
          title={titles[section]}
          description="身份属于你，履历由真实工作构成。"
        />
        {section === "settings" ? (
          <Settings />
        ) : (
          <AuthGate>
            {section === "overview" ? (
              <>
                <div className="welcome-panel">
                  <div>
                    <span className="eyebrow">START YOUR TRUST JOURNEY</span>
                    <h2>从第一份 Passport 开始。</h2>
                    <p>完善身份 → 记录交付 → 申请认证 → 获得链上证明</p>
                    <Link href="/dashboard/profile" className="btn btn-primary">
                      完善数字护照 <ArrowRight size={16} />
                    </Link>
                  </div>
                  <Fingerprint size={100} strokeWidth={1} />
                </div>
                <div className="module-grid">
                  {modules.map((m) => (
                    <Link href={m.href} className="module-card" key={m.name}>
                      <m.icon />
                      <h3>{m.cn}</h3>
                      <p>{m.description}</p>
                    </Link>
                  ))}
                </div>
              </>
            ) : section === "issuance" ? (
              <>
                <RecordManager
                  kind="verifications"
                  scope="issuance"
                  allowCreate={false}
                />
                <RecordManager
                  kind="cases"
                  scope="issuance"
                  allowCreate={false}
                />
              </>
            ) : (
              <DashboardModules section={section} />
            )}
          </AuthGate>
        )}
      </WorkspaceShell>
    );
  }
  if (root === "admin") {
    if (slug && !["verifications", "cases", "issuers"].includes(slug))
      notFound();
    return (
      <WorkspaceShell admin>
        <PageHeading
          eyebrow="NETWORK ADMINISTRATION"
          title={
            slug === "issuers"
              ? "管理可信签发方。"
              : slug === "cases"
                ? "审核真实项目案例。"
                : slug === "verifications"
                  ? "审核身份与能力认证。"
                  : "让网络的信任有据可循。"
          }
          description="审核、签发与撤销分别留痕。管理权限在服务端验证，禁止自我审核。"
        />
        <AuthGate admin>
          {slug === "issuers" ? (
            <Issuers />
          ) : slug === "verifications" || slug === "cases" ? (
            <RecordManager kind={slug} adminMode />
          ) : (
            <>
              <div className="notice">
                审核通过后，需使用独立管理员或可信签发方钱包签署 EAS
                交易，才能生成链上凭证。
              </div>
              <AuditLog />
            </>
          )}
        </AuthGate>
      </WorkspaceShell>
    );
  }
  if (root === "passport" && slug) {
    if (!configured()) notFound();
    const row = check(
      await db()
        .from("profiles")
        .select("*")
        .eq("username", slug)
        .maybeSingle(),
    ) as Row | null;
    if (!row) notFound();
    const s = await session(false);
    if (!(await canRead(row, "profiles", s?.wallet))) notFound();
    return <Detail kind="profiles" row={row} />;
  }
  const kind = root as Kind;
  if (catalogInfo[kind]) {
    if (slug) {
      if (!/^[0-9a-f-]{36}$/i.test(slug) || !configured()) notFound();
      let row: Row;
      try {
        row = await getRow(kind, slug);
      } catch (e) {
        if (e instanceof HttpError && e.status === 404) notFound();
        throw e;
      }
      const s = await session(false);
      if (!(await canRead(row, kind, s?.wallet))) notFound();
      return <Detail kind={kind} row={row} />;
    }
    const info = catalogInfo[kind]!;
    return (
      <main className="container section">
        <PageHeading
          eyebrow={info.en}
          title={info.title}
          description={info.description}
          action={
            <Link
              className="btn btn-primary"
              href={`/dashboard/${kind === "profiles" ? "profile" : kind}`}
            >
              登记{labels[kind]} <ArrowUpRight size={16} />
            </Link>
          }
        />
        <Catalog
          kind={kind}
          initialRows={await listRows(kind)}
          unconfigured={!configured()}
        />
      </main>
    );
  }
  if (
    ["organizations", "contributions", "endorsements"].includes(root) &&
    slug &&
    configured()
  ) {
    try {
      const row = await getRow(root as Kind, slug);
      const s = await session(false);
      if (!(await canRead(row, root as Kind, s?.wallet))) notFound();
      return <Detail kind={root as Kind} row={row} />;
    } catch (e) {
      if (e instanceof HttpError && e.status === 404) notFound();
      throw e;
    }
  }
  notFound();
}
