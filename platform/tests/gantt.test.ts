import { describe, expect, it } from "vitest";
import { buildMonthScale } from "@/lib/data/gantt";

describe("时间线月份刻度", () => {
  it("东八区 12-01 开始的项目，首月是 12 月且标签不重叠", () => {
    // 东八区 2026-12-01 00:00 = UTC 2026-11-30 16:00
    const start = new Date("2026-11-30T16:00:00.000Z");
    const due = new Date("2027-03-26T16:00:00.000Z"); // 东八区 03-27
    const months = buildMonthScale(start, due, 120);
    expect(months[0].label).toBe("12月");
    expect(months.map((m) => m.left)).toEqual([...new Set(months.map((m) => m.left))]);
    expect(months[0].left).toBe(0);
    expect(months.every((m) => m.width > 0)).toBe(true);
    expect(months.map((m) => m.label)).toEqual(["12月", "1月", "2月", "3月"]);
  });

  it("月中开始的项目首月只占剩余天数", () => {
    const start = new Date("2026-12-10T16:00:00.000Z"); // 东八区 12-11
    const months = buildMonthScale(start, new Date("2027-01-31T16:00:00.000Z"), 53);
    expect(months[0].label).toBe("12月");
    expect(months[0].width).toBeCloseTo((21 / 53) * 100, 1);
  });
});
