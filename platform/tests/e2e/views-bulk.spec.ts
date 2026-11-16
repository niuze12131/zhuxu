import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe("保存视图", () => {
  test("保存当前筛选为视图，刷新后仍可应用", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages?status=blocked");
    await page.getByRole("button", { name: /视图/ }).click();
    await page.fill('input[name="name"]', "阻塞清单");
    await page.getByRole("button", { name: "保存当前筛选" }).click();
    await expect(page.getByText("已保存")).toBeVisible();

    await page.reload();
    await page.getByRole("button", { name: /视图/ }).click();
    await expect(page.getByRole("button", { name: "阻塞清单" })).toBeVisible();
    await page.getByRole("button", { name: "阻塞清单" }).click();
    await expect(page).toHaveURL(/status=blocked/);
  });

  test("同名视图被拒绝", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages?status=in_progress");
    await page.getByRole("button", { name: /视图/ }).click();
    await page.fill('input[name="name"]', "进行中清单");
    await page.getByRole("button", { name: "保存当前筛选" }).click();
    await expect(page.getByText("已保存")).toBeVisible();

    await page.reload();
    await page.getByRole("button", { name: /视图/ }).click();
    await page.locator('input[name="name"]').fill("进行中清单");
    await page.getByRole("button", { name: "保存当前筛选" }).click();
    await expect(page.getByText("同名视图已存在")).toBeVisible();
  });
});

test.describe("批量改状态与撤销", () => {
  test("批量改为已完成并撤销回原状态", async ({ page }) => {
    await login(page);
    await page.goto("/work-packages");

    const row = page.locator("tbody tr").filter({ hasText: "WP-0133" });
    const statusCell = row.locator("td").nth(4);
    const before = (await statusCell.innerText()).trim();

    await row.locator("[data-row-check]").click();
    await expect(page.getByText("已选 1 项")).toBeVisible();

    await page.locator(".toolbar select").last().selectOption("done");
    await page.waitForTimeout(1200);
    await page.reload();
    await expect(page.locator("tbody tr").filter({ hasText: "WP-0133" }).locator("td").nth(4)).toHaveText("已完成");

    await expect(page.getByRole("button", { name: "撤销" })).toBeVisible();
    await page.getByRole("button", { name: "撤销" }).click();
    await page.waitForTimeout(1200);
    await page.reload();
    await expect(page.locator("tbody tr").filter({ hasText: "WP-0133" }).locator("td").nth(4)).toHaveText(before);
  });
});
