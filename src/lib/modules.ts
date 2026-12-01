import {
  IdCard,
  ShieldCheck,
  Layers,
  Users,
  Bot,
  Briefcase,
} from "lucide-react";
export const modules = [
  {
    name: "FDE Passport",
    cn: "数字身份",
    description: "让能力有出处，让履历可验证。",
    href: "/dashboard/profile",
    icon: IdCard,
  },
  {
    name: "FDE Verified",
    cn: "可信认证",
    description: "从自主声明到可信伙伴，每一步有据可查。",
    href: "/verified",
    icon: ShieldCheck,
  },
  {
    name: "FDE Cases",
    cn: "交付案例",
    description: "用真实项目证明价值，沉淀交付经验。",
    href: "/cases",
    icon: Layers,
  },
  {
    name: "FDE Market",
    cn: "服务商网络",
    description: "找到理解业务、能交付的 AI 合作伙伴。",
    href: "/providers",
    icon: Users,
  },
  {
    name: "FDE Agent",
    cn: "智能资产",
    description: "登记 Agent、Skill 与 Workflow 的能力和版本。",
    href: "/agents",
    icon: Bot,
  },
  {
    name: "FDE Work",
    cn: "协作交付",
    description: "连接团队、确认贡献、记录客户验收。",
    href: "/projects",
    icon: Briefcase,
  },
];
