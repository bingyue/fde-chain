# 参与 FDE Chain 共建

感谢你参与 FDE Chain。项目由邴越发起，欢迎 FDE前线、FDE中国社区的实践者和所有开源开发者贡献。

## 开始之前

先阅读 [README](README.md) 与 [验收记录](docs/acceptance.md)，了解已实现功能、配置依赖和 MVP 边界。Bug 报告请说明运行版本、复现步骤、预期行为与实际结果，不要上传密钥、会话 Cookie、客户合同或未经授权的材料。

## 提交修改

1. Fork 本仓库，从 `main` 创建自己的功能分支。
2. 使用 Node.js 22.12+ 与 pnpm 11，执行 `pnpm install --frozen-lockfile`。
3. 复制 `.env.example` 为 `.env.local`，按需配置自己的测试环境；默认使用 Base Sepolia。
4. 实现修改，并为身份、权限、数据完整性或链上业务逻辑变化补充有意义的测试。
5. 提交 Pull Request，说明问题、改动与验证结果。界面修改请附桌面/手机截图；纯文档修改检查命令与链接即可。

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

浏览器测试默认使用未配置远端服务的环境，其中独立的表单 fixture 只存在于测试网络拦截中。完整钱包、Supabase 和 EAS 公网验收请遵循 README 的多钱包流程。

## 交付原则

- 不用模拟交易、虚构案例或用户自填分数冒充可信认证。
- 公开链只记录必要标识和摘要，私有证据必须经过授权访问。
- 数据库写入必须进行服务端身份与权限校验。
- 链上成功以真实合约回执为准，撤销与失效状态必须可查询。
- 保留来源和测试证据，明确尚未完成的外部验收。

贡献按本项目 [MIT License](LICENSE) 发布。社区交流见 [FDE中国社区](https://fdechina.ai/community/join)，微信公众号「FDE前线」。
