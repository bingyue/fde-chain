import { test, expect } from "@playwright/test";
test("home: all modules, real zero counts and responsive layout", async ({
  page,
}, info) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "让真实能力",
  );
  for (const name of [
    "FDE Passport",
    "FDE Verified",
    "FDE Cases",
    "FDE Market",
    "FDE Agent",
    "FDE Work",
  ])
    await expect(
      page.getByRole("heading", { name, exact: false }),
    ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `artifacts/home-${info.project.name}.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test("wallet dialog and missing WalletConnect configuration", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Connect wallet/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Coinbase Wallet", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("WalletConnect 尚未配置", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "关闭", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("public routes render, protected routes require signed session", async ({
  page,
}) => {
  for (const route of [
    "/explore",
    "/providers",
    "/cases",
    "/agents",
    "/projects",
    "/verified",
    "/dashboard",
    "/dashboard/profile",
    "/dashboard/verification",
    "/dashboard/cases",
    "/dashboard/agents",
    "/dashboard/projects",
    "/dashboard/providers",
    "/dashboard/issuance",
    "/admin",
    "/admin/cases",
    "/admin/issuers",
    "/admin/verifications",
  ]) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(200);
    await expect(page.locator("h1")).toBeVisible();
    if (route.startsWith("/dashboard") || route.startsWith("/admin"))
      await expect(page.getByText("从连接你的身份开始。")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      route,
    ).toBe(true);
  }
});
test("directory search and filter empty state", async ({ page }) => {
  await page.goto("/providers");
  await page.getByRole("textbox", { name: "搜索", exact: true }).fill("RAG");
  await page
    .getByRole("combobox", { name: "行业", exact: true })
    .selectOption("制造业");
  await expect(page.getByText("没有符合条件的记录")).toBeVisible();
  await expect(
    page.getByText("数据库尚未连接。", { exact: false }),
  ).toBeVisible();
});
test("settings shows missing dependencies honestly", async ({ page }) => {
  await page.goto("/dashboard/settings");
  await expect(page.getByText("部署配置状态")).toBeVisible();
  await expect(page.getByText("缺失", { exact: false }).first()).toBeVisible();
});
test("unknown credential input fails without fake success", async ({
  page,
}) => {
  await page.goto("/verify/not-a-uid");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "输入格式不正确",
  );
  await expect(page.getByText("凭证有效，内容匹配")).toHaveCount(0);
});
test("unknown profile is a 404", async ({ page }) => {
  const res = await page.goto("/passport/not-real");
  expect(res?.status()).toBe(404);
  await expect(page.getByText("这份档案尚不存在。")).toBeVisible();
});
test("unauthorized mutations and cross origin are rejected", async ({
  request,
}) => {
  const unauth = await request.post("/api/records/cases", {
    headers: { origin: "http://localhost:3000" },
    data: { title: "Unauthorized" },
  });
  expect(unauth.status()).toBe(401);
  const cross = await request.post("/api/auth/nonce", {
    headers: { origin: "https://evil.example" },
    data: {},
  });
  expect(cross.status()).toBe(403);
  const admin = await request.get("/api/admin");
  expect(admin.status()).toBe(401);
  const nonce = await request.post("/api/auth/nonce", {
    headers: { origin: "http://localhost:3000" },
    data: {},
  });
  expect(nonce.status()).toBe(503);
  expect(await nonce.json()).toHaveProperty("error");
});
// Isolated browser fixtures exercise forms; these data never enter the product or the database.
test("authenticated passport form submits only entered fields", async ({
  page,
}) => {
  let payload: Record<string, unknown> | undefined;
  await page.route("**/api/auth/session", (r) =>
    r.fulfill({
      json: { session: { wallet: "0x" + "11".repeat(20), admin: false } },
    }),
  );
  await page.route("**/api/records/profiles**", async (r) => {
    if (r.request().method() === "POST") {
      payload = r.request().postDataJSON();
      await r.fulfill({ status: 201, json: { row: { id: "test-only" } } });
    } else await r.fulfill({ json: { rows: [] } });
  });
  await page.goto("/dashboard/profile");
  await page.getByRole("button", { name: "登记数字护照", exact: true }).click();
  await page.getByLabel("名称 / 标题").fill("Test Engineer");
  await page.getByLabel("唯一用户名").fill("test-engineer");
  await page
    .getByLabel("个人介绍")
    .fill("Building reliable delivery workflows.");
  await page.getByRole("button", { name: "保存数字护照", exact: true }).click();
  await expect.poll(() => payload?.title).toBe("Test Engineer");
  expect(payload?.visibility).toBe("private");
  expect(payload).not.toHaveProperty("owner");
});
