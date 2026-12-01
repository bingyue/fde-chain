import { z } from "zod";
export const kinds = [
  "profiles",
  "organizations",
  "providers",
  "cases",
  "agents",
  "projects",
  "verifications",
  "contributions",
  "endorsements",
  "applications",
] as const;
export type Kind = (typeof kinds)[number];
export type Row = {
  id: string;
  owner: string;
  title: string;
  username?: string;
  data: Record<string, unknown>;
  visibility: "private" | "public";
  status: string;
  created_at: string;
  updated_at: string;
  updated_by: string;
};
export const roles = [
  "FDE Engineer",
  "FDE Expert",
  "OPC Builder",
  "AI Studio",
  "Service Provider",
  "Enterprise",
  "Agent Owner",
] as const;
export const industries = [
  "制造业",
  "跨境电商",
  "外贸",
  "金融",
  "医疗",
  "教育",
  "营销",
  "供应链",
  "企业知识库",
  "AI 研发效能",
];
const text = z.string().trim().max(10000);
const short = z.string().trim().max(200);
const url = z
  .union([
    z.literal(""),
    z.url().refine((v) => /^https?:\/\//.test(v), "仅支持 HTTP(S) 链接"),
  ])
  .optional();
const wallet = z
  .string()
  .regex(/^0x[a-fA-F0-9]{40}$/)
  .transform((v) => v.toLowerCase());
const uuid = z.uuid();
const tags = z.array(z.string().trim().min(1).max(60)).max(30).default([]);
const common = {
  description: text.default(""),
  industry: short.default(""),
  skills: tags,
  evidenceId: uuid.optional(),
};
export const dataSchemas = {
  profiles: z.object({
    ...common,
    role: z.enum(roles),
    bio: text.default(""),
    organization: short.default(""),
    expertise: tags,
    github: url,
    website: url,
    x: url,
    avatar: url,
  }),
  organizations: z.object({
    ...common,
    type: z.enum(["OPC", "AI Studio", "Enterprise", "Service Provider"]),
    website: url,
  }),
  providers: z.object({
    ...common,
    organizationId: uuid,
    contact: url,
    portfolio: tags,
  }),
  cases: z.object({
    ...common,
    projectId: uuid.optional(),
    background: text,
    solution: text,
    results: text,
    deliveryDate: z.iso.date(),
    clientWallet: wallet,
    participants: tags,
    agents: tags,
    publicConsent: z.boolean().default(false),
  }),
  agents: z.object({
    ...common,
    type: z.enum(["Agent", "Skill", "Workflow"]),
    version: short.min(1),
    mcp: z.boolean().default(false),
    github: url,
    demo: url,
    license: short,
    evaluation: text.default(""),
    previousVersionId: uuid.optional(),
  }),
  projects: z.object({
    ...common,
    clientWallet: wallet,
    budget: short.default(""),
    milestones: tags,
    members: z.array(wallet).max(50).default([]),
    revenueRules: text.default(""),
  }),
  verifications: z.object({
    profileId: uuid,
    level: z.number().int().min(1).max(4),
    description: text.min(20),
    evidenceId: uuid,
  }),
  contributions: z.object({
    projectId: uuid,
    description: text.min(10),
    role: short.min(1),
    milestone: short.min(1),
  }),
  endorsements: z.object({ caseId: uuid, description: text.min(10) }),
  applications: z.object({
    projectId: uuid,
    description: text.min(20),
    contact: url,
  }),
};
export const recordInput = z.object({
  title: short.min(2),
  username: z
    .string()
    .regex(/^[a-z0-9][a-z0-9_-]{2,31}$/)
    .optional(),
  visibility: z.enum(["private", "public"]).default("private"),
  data: z.record(z.string(), z.unknown()),
});
export function parseRecord(kind: Kind, input: unknown) {
  const base = recordInput.parse(input);
  if (kind === "profiles" && !base.username)
    throw new Error("请填写 3–32 位用户名");
  const data = dataSchemas[kind].parse(base.data);
  if (
    kind === "cases" &&
    base.visibility === "public" &&
    !(data as { publicConsent?: boolean }).publicConsent
  )
    throw new Error("公开案例需要授权确认");
  return { ...base, data };
}
export const labels: Record<Kind, string> = {
  profiles: "数字护照",
  organizations: "组织",
  providers: "服务商",
  cases: "项目案例",
  agents: "Agent 资产",
  projects: "项目需求",
  verifications: "认证申请",
  contributions: "贡献记录",
  endorsements: "客户背书",
  applications: "合作申请",
};
export const statusLabels: Record<string, string> = {
  draft: "草稿",
  submitted: "待审核",
  approved: "审核通过 · 待存证",
  rejected: "审核未通过",
  attested: "已提交链上凭证",
  open: "开放合作",
  completed: "已验收",
  active: "已登记",
};
export const contentSnapshot = (r: Pick<Row, "title" | "data" | "owner">) => ({
  title: r.title,
  data: r.data,
  owner: r.owner,
});
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
      .join(",")}}`;
  return JSON.stringify(value);
}
