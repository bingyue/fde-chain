# FDE Chain · Trusted AI Delivery Network

**AI 时代的可信交付网络 · Proof of Delivery for the AI Economy**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-102B4E)](https://nextjs.org/)
[![Base Sepolia](https://img.shields.io/badge/Network-Base%20Sepolia-2878E5)](https://sepolia.basescan.org/)
[![Community](https://img.shields.io/badge/Community-FDE中国社区-2878E5)](https://fdechina.ai/)

让真实能力被验证，让真实交付被记录。

**作者：[邴越（Bing Yue）](https://github.com/bingyue)** · **微信公众号：FDE前线** · **社区：[FDE中国社区](https://fdechina.ai/)**

[项目介绍](#项目介绍) · [本地启动](#本地启动) · [Supabase 配置](#supabase-配置) · [Base 与 EAS](#base-与-eas) · [作者与社区](#作者与社区) · [参与贡献](CONTRIBUTING.md)

![FDE Chain 首页预览](artifacts/preview.png)

## 项目介绍

FDE Chain 面向 FDE 工程师、OPC（一人公司）、AI 工作室、企业服务商、企业客户和 Agent 开发者，将钱包身份、真实项目、证明材料与 EAS 链上凭证关联起来，帮助实践者积累可追溯的数字履历，也帮助企业从实际交付记录出发选择合作伙伴。

FDE（Forward Deployed Engineer，前线部署工程师）深入业务现场，将 AI 能力转化为可使用、可验收的业务成果。本项目围绕这种交付方式建设身份与证据基础设施。

| 产品模块 | 核心能力 |
|---|---|
| **FDE Passport** | 钱包身份、公开个人主页、技能与项目履历 |
| **FDE Verified** | L0–L4 认证、独立审核、L4 双人审批、可信签发方管理 |
| **FDE Cases** | 案例登记、私有证据、SHA-256、客户背书与交付证明 |
| **FDE Market** | OPC / 服务商目录、行业与能力筛选、联系及合作申请 |
| **FDE Agent** | Agent / Skill / Workflow 登记、版本关联、评测与存证 |
| **FDE Work** | 项目需求、团队成员、贡献签名、里程碑与客户验收 |

技术栈：Next.js App Router、TypeScript、Tailwind CSS、shadcn/ui 风格组件、Lucide、wagmi、viem、SIWE、EAS SDK、Supabase / PostgreSQL / Storage。

### 当前状态：MVP

已完成本地构建与测试；公网部署、远端数据库和真实钱包交易需由使用者配置并验收。详细结果见 [测试与验收记录](docs/acceptance.md)。

可本地运行、可部署的 Next.js 全栈 MVP。钱包连接与 SIWE、Supabase 持久化、EAS 签发/撤销/核验均采用真实接口。未配置外部服务时页面可浏览，写入明确返回配置错误；不使用模拟链上成功、预置认证或虚构网络统计。

## 本地启动

要求 Node.js 22.12+（本次使用 24.22.3）、pnpm 11。

```bash
git clone https://github.com/bingyue/fde-chain.git
cd fde-chain
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

打开 <http://localhost:3000>。不填 Supabase 时仍可浏览所有公开页面、打开真实钱包连接弹窗、查看配置状态。持久化登录、资料与业务写入需要完成下方配置。没有“演示登录”后门。

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm start
```

## Supabase 配置

1. 创建专用于 FDE Chain 的 Supabase 项目。
2. 在 SQL Editor 执行 `supabase/migrations/202612010001_initial.sql`，或使用 Supabase CLI `supabase link` 后 `supabase db push`。**使用新数据库**：初始 migration 不设计为重复执行脚本。
3. 填入服务端变量 `SUPABASE_URL` 与 `SUPABASE_SERVICE_ROLE_KEY`。
4. 设置 `ADMIN_WALLETS`，逗号分隔管理员钱包。L4 需要至少两位独立管理员；申请人不能审核自己。
5. 确认 Storage 中 `evidence` 桶为 private。迁移自动创建，允许 PDF/TXT/JSON/PNG/JPEG，文件上限 4 MB，适配 Vercel Route Handler 请求大小限制。

数据模型包括 users、profiles、organizations、providers、cases、case_members、agents、projects、verifications、contributions、endorsements、applications、attestations、attestation_requests、evidence、issuers、audit_logs、auth_nonces、sessions。

实体主键、钱包所有权、状态、可见范围、时间为约束列；不同业务的元数据为 Zod 校验的 JSONB。组织、护照、项目、案例的 JSONB 关联通过 PostgreSQL generated FK 列约束。用户、用户名、一次合作申请、一次客户背书有唯一约束。所有应用表开启 RLS。

### 身份与访问边界

此 MVP 采用 **服务端 BFF**：浏览器不持有 Supabase key，也不直接访问 Supabase Data API。`anon` / `authenticated` 对应用表和敏感 RPC 无权限，RLS 默认拒绝；服务端通过 service-role 执行已经验证会话、所有权和管理员权限的请求。**service-role 绕过 RLS，因此 Route Handler 的授权是服务端写入边界**，不可新增未经授权的通用数据库代理。数据库测试验证浏览器角色无法读取或修改敏感表。

SIWE 不将普通钱包地址当作登录凭据。服务端验证域名、URI、chain ID、随机 nonce、签发/过期时间与真实签名（viem 支持 EOA/ERC-1271）。Postgres RPC 原子消费 nonce，防止并发重放；服务端只保存随机会话 token 的 SHA-256，HttpOnly / SameSite=Lax cookie 保存原 token，HTTPS 下 Secure。会话 24 小时，注销删除服务端记录。变更接口验证 Origin 与 `NEXT_PUBLIC_APP_URL` 一致。

私有案例只允许所有者、指定客户、管理员读取；私有项目允许所有者、指定客户与受邀成员读取。申请只对申请人、项目所有者或管理员开放。证明文件仅所有者/管理员可获 60 秒下载链接；公开记录不公开文件。审计日志包含操作者、动作、对象、状态与审核意见。

## Base 与 EAS

官方部署来源：<https://docs.attest.org/docs/quick--start/contracts>（2026-12-01 核对）。

| 网络 | Chain ID | EAS | Schema Registry |
|---|---:|---|---|
| Base Sepolia | 84532 | `0x4200000000000000000000000000000000000021` | `0x4200000000000000000000000000000000000020` |
| Base Mainnet | 8453 | `0x4200000000000000000000000000000000000021` | `0x4200000000000000000000000000000000000020` |

默认连接 Base Sepolia 公共 RPC。生产请配置专用 RPC；主网切换时同步设置 chain ID、RPC、该网络实际注册的 Schema UID，并重新构建。

`pnpm check:network` 只读验证 RPC chain ID、两个部署地址的 bytecode 以及 EAS 查询 ABI。本仓库的初始验收已成功读取 Base Sepolia，未发送交易。

### 注册五个 Schema

Schema 的第一个字段各不相同：`profileId` / `caseId` / `contributionId` / `agentId` / `endorsementId`，之后为 `bytes32 contentHash,bytes32 evidenceHash,uint8 level`。个人细节、项目内容和原始证明文件不编码进链上 payload。

```bash
# 在本地 .env.local 设置专用测试钱包的 SCHEMA_DEPLOYER_PRIVATE_KEY
# 该钱包需持有 Base Sepolia ETH 支付 gas
pnpm schemas
```

脚本使用 EAS 官方 SDK，先查询是否已注册，缺失时真实签名注册，输出五个环境变量。复制输出到 `.env.local`：

- `NEXT_PUBLIC_EAS_SCHEMA_PROFILE`
- `NEXT_PUBLIC_EAS_SCHEMA_CASE`
- `NEXT_PUBLIC_EAS_SCHEMA_CONTRIBUTION`
- `NEXT_PUBLIC_EAS_SCHEMA_AGENT`
- `NEXT_PUBLIC_EAS_SCHEMA_ENDORSEMENT`

**Schema UID 不预填、不猜测。**仓库不附带已注册的 Schema 或交易凭证；部署者需要在所选网络注册并完成真实交易验收。`SCHEMA_DEPLOYER_PRIVATE_KEY` 只用于本地脚本，应用服务无需该密钥，也不要将它设置为 Vercel 的公开变量。

### 真实链上流程

1. 服务端根据已登录钱包、记录所有权、独立审核结果和可信签发方权限准备请求，核对 Registry 中的 Schema 定义与 revocable 配置。
2. 保存内容快照摘要、证据摘要、recipient、schema、chain、待签名 payload；只向钱包提供这些公开内容。
3. 浏览器通过 wagmi/viem 请求钱包签署 EAS `attest`，展示等待签名、pending、confirmed、失败和 Explorer 链接。
4. 服务端从 RPC 独立查询 receipt 与 EAS，核对合约、发起者、recipient、Schema、事件 UID、完整 payload、有效期及原始内容摘要，成功后原子记录凭证。
5. 待同步 tx hash/request ID 保存在浏览器 localStorage。交易已成功但索引同步失败时，再点签发按钮会恢复同步，不重复发送交易。
6. `/verify/[uid]` 每次直接读取合约。链上存在、未撤销/未过期、受信任 issuer、平台登记、内容一致是分别展示的检查项。
7. 原签发钱包可调用 EAS `revoke`。撤销不删除历史，目录认证筛选实时检查 EAS，不把陈旧数据库状态当作有效认证。

平台承认的认证要求平台审核记录。任何人都可能直接对无 resolver 的公开 EAS schema 发送数据；这种平台外凭证仅显示“链上存在”，不会获得平台认证。Agent 登记与贡献签名是所有者/贡献者的声明，不能转换为第三方能力认证。

## 钱包

使用 wagmi + viem 的自有连接组件，支持注入钱包（含 MetaMask）、Coinbase Wallet、WalletConnect。WalletConnect 需要 `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`；缺失时明确提示，其他钱包仍可连接。生产设置 WalletConnect 的域名 allowlist。

`wagmi@2.19.5` 的未使用 Base Account 2.4 包在 SSR 中导入了未包含的 x402 peers。`pnpm-workspace.yaml` 将该子依赖固定为 1.1.1；Coinbase Wallet 自身保持官方 4.3.6 SDK。锁文件固定完整安装结果。部分可选 React Native / logger / Tempo 模块产生构建警告，浏览器钱包与核心流程不依赖这些模块。

参考：
- <https://wagmi.sh/react/guides/connect-wallet>
- <https://docs.attest.org/docs/developer-tools/eas-sdk>
- <https://docs.login.xyz/>
- <https://supabase.com/docs/guides/database/postgres/row-level-security>

## 页面与业务验收

| 模块 | 页面与可执行动作 |
|---|---|
| 官网与生态 | `/`、`/explore`；实际公开记录统计，六模块入口 |
| Passport | `/dashboard/profile` 创建/编辑、公开授权；`/passport/[username]` 分享 |
| Verified | `/verified` 等级说明；`/dashboard/verification` 材料上传与申请 |
| Market | `/providers` 搜索、行业、技能、组织类型、有效等级、已验证案例数筛选；公开联系链接 |
| 服务商入驻 | `/dashboard/providers` 先登记组织，再使用组织 ID 创建服务商 |
| Cases | `/cases`、`/cases/[caseId]`；`/dashboard/cases` 草稿、上传证据、公开授权、提交审核 |
| Agent | `/agents`、`/agents/[agentId]`；`/dashboard/agents` 登记 Agent/Skill/Workflow、评测报告、版本前序引用、存证 |
| Work | `/projects`、`/projects/[id]`、`/dashboard/projects`；发布需求、成员钱包、里程碑、收益规则、合作申请与收件箱 |
| 贡献与验收 | 项目成员登记贡献并用钱包链上签名；案例指定客户登记背书并签发，关联项目标记为历史已验收 |
| Admin | `/admin` 审计；`/admin/verifications`、`/admin/cases` 独立审核；`/admin/issuers` 启停签发方 |
| Issuer | `/dashboard/issuance` 可信签发方处理审核通过的认证与案例 |
| 凭证 | `/verify`、`/verify/[uid]` 查询、文件本地 SHA-256 比对、撤销 |
| Settings | `/dashboard/settings` 会话钱包、网络、外部配置缺失状态 |

### 一次完整实链验收

准备 A（工程师）、B（管理员/可信签发方）、C（客户）三个钱包；L4 额外准备第二审核人 D。

1. A 连接、SIWE 登录、创建公开 Passport。
2. A 登记组织与服务商；浏览公开目录并联系。
3. A 创建公开项目，客户钱包设 C；受邀成员登记贡献，签发 contribution。
4. A 上传私有证据并创建案例，关联项目 ID 和 C，确认公开授权后提交。
5. B 审核，A 不能审核自己；B 签发 case 凭证，检查真实 tx hash。
6. A 申请 L1–L4；B 审核，L4 必须 B 和 D 两位独立审批；由可信签发方签发 profile 凭证。
7. C 在“待客户验收”或案例详情进入背书，签署 endorsement。关联项目显示历史已验收，案例显示客户凭证。
8. A 登记 Agent、上传评测、签署 agent 凭证；登记新版本并关联前一版本 ID。
9. 公开访问 `/verify/[uid]` 检查 issuer、recipient、schema、链 ID、时间、内容和文件摘要。
10. B 撤销一个自己签发的凭证；重新核验应显示撤销，目录筛选不再承认该凭证。
11. 由无关钱包请求私有案例、他人文件或管理员 API，必须拒绝。

ID 输入是 MVP 的轻量关联方式。记录在审核/签发后锁定；更新链上资产需登记新版本。公开 Passport 后续修改会让旧认证的内容一致性校验失败，需重新申请。

## 部署到 Vercel

1. 将此目录作为独立项目上传或推送到自己的仓库。
2. Vercel Framework 选择 Next.js，Node 22+，安装 `pnpm install --frozen-lockfile`，构建 `pnpm build`。
3. 配置 `.env.example` 中需要的变量。服务端只需 Supabase service role 和 ADMIN_WALLETS；**不要配置签发私钥**。
4. `NEXT_PUBLIC_APP_URL` 必须为访问的实际 HTTPS Origin（例如 `https://fdechain.ai`），不能带路径。不同 Preview URL 使用独立环境配置，SIWE 不信任请求中自行提供的域名。
5. 执行数据库迁移，注册当前网络的 schemas，重新构建以注入公开变量。
6. 绑定域名后完成上述三个钱包的实链验收。

FDEChain.ai 是产品规划域名；本仓库不将其作为已经上线的生产服务。部署步骤不会自动购买域名或创建云资源。

## 测试与边界

`pnpm test` 包括 SHA-256、Zod、SIWE 签名/受众/时效、L4 审核策略、PGlite PostgreSQL migration/约束/RLS 权限、真实本地签名驱动的认证 Route Handler + PostgreSQL 集成测试。测试数据库是临时内存实例，不替代远端 Supabase Storage/PostgREST 验收。

```bash
pnpm exec playwright install chromium
pnpm test:e2e
# 使用已经安装的 Google Chrome：
PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e
```

Playwright 在桌面与移动视口检查公开路由、钱包弹窗、授权门禁、搜索筛选、配置缺失、404、越权 API 和表单提交。表单测试中的会话只由浏览器测试拦截提供，产品没有模拟登录/链上成功代码。详见 `docs/acceptance.md`。

MVP 的目录/审计查询每次最多 100 条，尚未实现大型索引服务和全站分页。有效认证筛选对最近 100 个相关凭证直接访问 RPC，适用于早期网络。没有 Token、NFT 市场、支付、托管、Agent 执行、DAO 或自动收益分配。发起真实链上交易需要用户钱包、正确网络与 gas。


## 项目结构

```text
src/app/                  公开页面、工作台、管理后台与 API
src/components/           钱包、表单、目录、凭证核验与统一界面
src/lib/                  身份、授权、业务模型、审核与 EAS 接入
supabase/migrations/      PostgreSQL 表、约束、RLS 与事务函数
scripts/                  Schema 注册与网络只读检查
tests/                    业务、安全、数据库集成及浏览器测试
docs/                     验收记录与已知边界
artifacts/                真实运行界面截图
```

## 作者与社区

**邴越（Bing Yue）**，本项目作者，GitHub：[bingyue](https://github.com/bingyue)。关注企业 AI 转型、FDE 实践与智能体工程化交付，著有《FDE前线部署工程师：企业AI转型与智能体工程化交付》。

**FDE前线**是面向企业 AI 落地实践者的微信公众号，分享 FDE 方法、项目案例与工程化经验。在微信中搜索「FDE前线」关注。

**[FDE中国社区](https://fdechina.ai/)** 连接企业 AI 转型需求、FDE 人才、真实案例与可复用能力。欢迎工程师、独立开发者、企业团队和服务商一起讨论交付实践、完善开源工具。

| 入口 | 内容 |
|---|---|
| [FDE中国社区 · FDEChina.ai](https://fdechina.ai/) | 行业案例、知识内容、人才发展与社区活动 |
| [加入 FDE中国社区](https://fdechina.ai/community/join) | 社区交流与共建入口 |
| 微信公众号：**FDE前线** | FDE 方法与企业 AI 工程化交付实践 |
| [Awesome FDE](https://github.com/fdeopen/awesome-fde) | FDE 学习路径、精选资源、实战模板与图书配套资料 |
| [FDEOpen 开源组织](https://github.com/fdeopen) | 开源项目与协作共建 |
| [作者 GitHub](https://github.com/bingyue) | 作者主页与其他开源项目 |

FDE Chain 希望与社区共同沉淀可信交付记录。关注公众号、加入社区或参与开源贡献，不会自动获得产品中的认证等级；认证始终依赖证据、审核和可核验的凭证。

## 参与贡献

欢迎提交 Bug、文档修正、使用反馈与 Pull Request。请先阅读 [贡献指南](CONTRIBUTING.md)。

- [提交 Issue](https://github.com/bingyue/fde-chain/issues)
- [提交 Pull Request](https://github.com/bingyue/fde-chain/pulls)
- 优先改进方向：真实钱包与 Supabase 验收、列表分页、链上索引、关联记录选择器、无障碍与多语言支持。

## 开源许可

本项目采用 [MIT License](LICENSE)，允许在保留版权与许可声明的前提下使用、修改、分发及商业使用。第三方依赖遵循各自许可证。作者与社区名称用于项目署名，不表示对衍生产品的认证或背书。

Copyright © 2026 邴越（Bing Yue）及 FDE Chain 贡献者。

**Build the network. Verify the people. Prove the delivery.**
