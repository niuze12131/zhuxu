import { describe, expect, it } from "vitest";
// @ts-expect-error 脚本是纯 JS，导出函数供测试使用
import { cnWeekStart, shouldRun } from "../scripts/weekly-cron.mjs";

describe("周报定时规则", () => {
  it("只命中配置的星期与时间（东八区）", () => {
    // 2026-12-07 08:00 东八区 = 2026-12-07T00:00Z（周一）
    const now = new Date("2026-12-07T00:00:00Z");
    expect(shouldRun(now, { enabled: true, weekday: 1, time: "08:00" })).toBe(true);
    expect(shouldRun(now, { enabled: false, weekday: 1, time: "08:00" })).toBe(false);
    expect(shouldRun(now, { enabled: true, weekday: 2, time: "08:00" })).toBe(false);
    expect(shouldRun(now, { enabled: true, weekday: 1, time: "08:01" })).toBe(false);
  });

  it("自然周从周一 00:00（东八区）开始", () => {
    const start = cnWeekStart(new Date("2026-12-09T03:00:00Z")); // 周三 11:00 东八区
    expect(start.toISOString()).toBe("2026-12-06T16:00:00.000Z"); // 周一 00:00 东八区
  });
});
