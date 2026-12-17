import { expect, test } from "@playwright/test";
import { login } from "./helpers";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAIAQMAAAD+wSzIAAAABlBMVEX///+/v7+jQ3Y5AAAADklEQVQI12P4AIX8EAgALgAD/aNpbtEAAAAASUVORK5CYII=",
  "base64",
);

test.describe("账户资料", () => {
  test("可修改姓名/手机/岗位，侧栏同步显示", async ({ page }) => {
    await login(page);
    await page.goto("/account");

    const name = page.locator('input[name="name"]');
    await expect(name).toHaveValue("周维");
    await name.fill("周维E2E");
    await page.fill('input[name="phone"]', "13800000000");
    await page.fill('input[name="jobTitle"]', "项目经理");
    await page.getByRole("button", { name: "保存资料" }).click();
    await expect(page.getByText("资料已保存")).toBeVisible();

    await page.reload();
    await expect(page.locator('input[name="name"]')).toHaveValue("周维E2E");
    await expect(page.locator(".sidebar-foot .who b")).toContainText("周维E2E");

    // 复原
    await page.locator('input[name="name"]').fill("周维");
    await page.fill('input[name="phone"]', "");
    await page.fill('input[name="jobTitle"]', "");
    await page.getByRole("button", { name: "保存资料" }).click();
    await expect(page.getByText("资料已保存")).toBeVisible();
  });

  test("普通成员可直接改登录邮箱（无需密码），重复邮箱被拦", async ({ page }) => {
    await login(page, "member");
    await page.goto("/account");

    // 合并在基本信息里，没有独立「登录邮箱」卡片，也没有密码框
    await expect(page.locator(".card-title").filter({ hasText: "登录邮箱" })).toHaveCount(0);
    await expect(page.locator('input[name="currentPassword"]')).toHaveCount(0);

    // 与他人重复被拦
    await page.fill('input[name="email"]', "zhou.wei@zhuxu.cn");
    await page.getByRole("button", { name: "保存资料" }).click();
    await expect(page.getByText("该邮箱已被其他账号使用")).toBeVisible();

    // 改成自己的新邮箱，刷新仍生效
    await page.reload();
    await page.fill('input[name="email"]', "lin.lan.new@zhuxu.cn");
    await page.getByRole("button", { name: "保存资料" }).click();
    await expect(page.getByText("资料与登录邮箱已更新")).toBeVisible();
    await page.reload();
    await expect(page.locator('input[name="email"]')).toHaveValue("lin.lan.new@zhuxu.cn");

    // 还原
    await page.fill('input[name="email"]', "lin.lan@zhuxu.cn");
    await page.getByRole("button", { name: "保存资料" }).click();
    await expect(page.getByText(/资料与登录邮箱已更新|资料已保存/)).toBeVisible();
  });

  test("上传头像后账户与侧栏都显示，移除后恢复首字", async ({ page }) => {
    await login(page);
    await page.goto("/account");
    await expect(page.locator(".avatar-big img")).toHaveCount(0);

    await page.setInputFiles('input[name="avatar"]', { name: "me.png", mimeType: "image/png", buffer: png });
    await page.getByRole("button", { name: "保存头像" }).click();
    await expect(page.getByText("头像已更新")).toBeVisible();
    await page.reload();

    await expect(page.locator(".avatar-big img")).toBeVisible();
    await expect(page.locator(".sidebar-foot img")).toBeVisible();

    // 更换头像：地址版本参数必须变化，避免浏览器继续显示旧图（issue #2）
    const firstSrc = await page.locator(".avatar-big img").getAttribute("src");
    expect(firstSrc).toContain("?v=");
    await page.setInputFiles('input[name="avatar"]', { name: "me2.png", mimeType: "image/png", buffer: png });
    await page.getByRole("button", { name: "保存头像" }).click();
    await expect(page.getByText("头像已更新")).toBeVisible();
    await page.reload();
    const secondSrc = await page.locator(".avatar-big img").getAttribute("src");
    expect(secondSrc).toContain("?v=");
    expect(secondSrc).not.toBe(firstSrc);
    await expect(page.locator(".sidebar-foot img")).toHaveAttribute("src", secondSrc!);

    await page.getByRole("button", { name: "移除" }).click();
    await page.waitForTimeout(1200);
    await page.reload();
    await expect(page.locator(".avatar-big img")).toHaveCount(0);
    await expect(page.locator(".avatar-big span")).toBeVisible();
  });

  test("非图片文件被拒绝", async ({ page }) => {
    await login(page);
    await page.goto("/account");
    await page.setInputFiles('input[name="avatar"]', { name: "note.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
    await page.getByRole("button", { name: "保存头像" }).click();
    await expect(page.locator(".state-error")).toContainText("只支持图片文件");
  });
});

test.describe("管理员换绑邮箱", () => {
  test("管理员必须输入当前密码，成员不需要", async ({ browser }) => {
    // 管理员
    const adminCtx = await browser.newContext();
    const admin = await adminCtx.newPage();
    await login(admin);
    await admin.goto("/account");
    await expect(admin.locator('input[name="currentPassword"]')).toBeVisible();

    await admin.fill('input[name="email"]', "zhou.wei.admin@zhuxu.cn");
    await admin.getByRole("button", { name: "保存资料" }).click();
    await expect(admin.getByText("管理员修改登录邮箱需要输入当前密码")).toBeVisible();

    // 新开一次提交，避免上一条错误状态干扰
    await admin.reload();
    await admin.fill('input[name="email"]', "zhou.wei.admin@zhuxu.cn");
    await admin.fill('input[name="currentPassword"]', "wrong-pass");
    await admin.getByRole("button", { name: "保存资料" }).click();
    await expect(admin.getByText("当前密码不正确")).toBeVisible();
    await adminCtx.close();

    // 普通成员：没有密码框
    const memberCtx = await browser.newContext();
    const member = await memberCtx.newPage();
    await login(member, "member");
    await member.goto("/account");
    await expect(member.locator('input[name="currentPassword"]')).toHaveCount(0);
    await memberCtx.close();
  });
});
