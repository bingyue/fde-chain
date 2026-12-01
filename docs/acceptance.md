# FDE Chain MVP 验收记录

执行日期：2026-12-01（Asia/Shanghai）。项目：`fde-chain`。

## 已执行

| 检查 | 结果 | 实际范围 |
|---|---|---|
| TypeScript | 通过 | 前后端、脚本、测试代码严格类型检查 |
| Next.js production build | 通过 | App Router + Route Handlers 完整产物；生产模式启动 |
| Vitest | 45/45 通过 | 5 个测试文件，见下文 |
| Playwright | 18/18 通过 | 桌面 Chrome / iPhone 13 尺寸的 Chromium，每种 9 项 |
| Base Sepolia RPC | 通过 | 实际读取 chain ID 84532、EAS 与 Registry bytecode（各 2059 字节）、空 UID 合约查询 |
| 桌面与手机截图 | 已检查 | `artifacts/home-desktop.png`、`artifacts/home-mobile.png` |

### 后端与安全测试

- `security.test.ts`：18 项。SIWE 域名/URI/Chain ID/nonce/时效；真实私钥生成的签名与篡改检测；Zod 防字段提升；公开案例授权；危险 URL；标准 SHA-256；五个 EAS schema 的编码/解码。
- `database.test.ts`：9 项。PGlite 执行完整 PostgreSQL migration；所有应用表启用 RLS；浏览器角色没有私有表或敏感 RPC 权限；nonce 原子消费/重放/过期；护照唯一约束；关联外键；状态约束；私有文件桶；幂等签发关联项目历史验收。
- `auth-integration.test.ts`：4 项。真实本地钱包签名驱动 Route Handler，查询适配器连接真实内存 PostgreSQL；Nonce → SIWE → HttpOnly/SameSite Cookie → Session → 注销；钱包替换、跨域和错误受众拒绝。RPC 签名读取在测试中替换为真实本地 EOA 验签。
- `review.test.ts`：3 项。L4 双人审核、自审/重复审核拒绝、拒绝状态。
- `credentials.test.ts`：11 项。签发授权、独立签发人、拒绝他人资产签名、EAS receipt/log/payload 核对、回滚交易、假合约事件、撤销和内容变更拒绝；直接解码链上摘要并拒绝与数据库篡改摘要不一致的记录。此文件用受控 RPC 响应测试攻击场景，不代表已在公网发出这些交易。

### 浏览器测试

公开页面、所有指定 dashboard/admin 页面（未登录门禁）、钱包选择弹窗、搜索和行业筛选、配置缺失提示、错误 UID、404、API 未登录/跨域拒绝、独立浏览器 fixture 下的护照表单提交。测试将自己提供的 fixture 会话限定在浏览器网络拦截内；产品没有测试登录入口。

修复了首轮发现的服务端引用客户端模块数据问题、固定头部中钱包弹窗定位问题、手机 CTA 容器横向溢出，以及测试选择器与 Next.js route announcer 冲突。

## 未执行的外部验收

初始验收环境未配置 Supabase 项目凭据、WalletConnect Project ID、操作钱包、Schema UID 或测试网 ETH。因此以下项目保留真实实现和操作入口，但**不记为已完成实链/云端验收**：

- 远端 Supabase PostgREST 与 Storage 上传/下载全流程。
- 用户真实 MetaMask / Coinbase / WalletConnect 会话与生产域名 SIWE。
- 五个 Schema 在 Base Sepolia 的注册交易。
- 真实公网 attest → receipt → 数据库同步 → revoke 的完整回路。
- Vercel/域名生产发布。

无需修改核心业务代码即可配置这些依赖；完整多钱包验收步骤在 README 中。部署时请保存真实 UID 和 tx hash，本报告未提供任何虚构交易。

## 已知 MVP 限制

- 关联记录使用 UUID 输入；受邀团队成员通过贡献签名确认，不发送邀请邮件/消息。
- 目录最多 100 条；信誉筛选检查最近 100 条相关链上凭证。正式增长阶段需分页和 EAS 索引服务。
- 客户背书后项目状态表示历史验收；当前证明是否有效必须以链上实时查询为准，撤销不会删除历史事实记录。
- 链上签发目前使用直接 EOA 钱包交易；SIWE 的 viem 验证可支持 ERC-1271，但账户抽象 bundler 的签发交易回执不在本次 MVP 验收范围内。
- 构建可选依赖存在 React Native storage、pino-pretty、Tempo dynamic-import 警告；非阻断。测试日志含 EAS SDK 上游 sourcemap 缺失警告。
- 不含支付、托管、Token、DAO、Agent 执行或自动收益分配。
