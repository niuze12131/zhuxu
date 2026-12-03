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

  test("登录邮箱在基本信息里直接修改，与他人重复时拦截", async ({ page }) => {
    await login(page);
    await page.goto("/account");

    // 合并到资料表单：页面上不再有独立的「登录邮箱」卡片
    await expect(page.locator(".card-title").filter({ hasText: "登录邮箱" })).toHaveCount(0);
    await expect(page.locator('input[name="currentPassword"]')).toHaveCount(0);

    // 与他人重复被拦
    await page.fill('input[name="email"]', "lin.lan@zhuxu.cn");
    await page.getByRole("button", { name: "保存资料" }).click();
    await expect(page.getByText("该邮箱已被其他账号使用")).toBeVisible();

    // 改成自己的新邮箱（不需要密码），再还原
    await page.fill('input[name="email"]', "zhou.wei.new@zhuxu.cn");
    await page.getByRole("button", { name: "保存资料" }).click();
    await expect(page.getByText("资料与登录邮箱已更新")).toBeVisible();
    await page.reload();
    await expect(page.locator('input[name="email"]')).toHaveValue("zhou.wei.new@zhuxu.cn");

    await page.fill('input[name="email"]', "zhou.wei@zhuxu.cn");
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
