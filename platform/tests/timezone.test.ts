import { describe, expect, it } from "vitest";
import { cnStartOfDay, cnWeekStart, isOverdueCN, ymdCN } from "@/lib/date";
import { bucketOf } from "@/lib/domain/reminders";

/**
 * 回归：容器时区通常是 UTC，而日期按东八区零点写库。
 * 修复前这里会把「今天到期」算成「已逾期」，并且列表与提醒页给出相反结论。
 */
const cn = (s: string) => new Date(`${s}+08:00`);

describe("东八区日期口径", () => {
  it("cnStartOfDay 得到东八区当天 00:00（UTC 前一天 16:00）", () => {
    expect(cnStartOfDay(cn("2026-11-12T10:00:00")).toISOString()).toBe("2026-11-11T16:00:00.000Z");
  });

  it("ymdCN 不会因 UTC 退一天", () => {
    expect(ymdCN(cn("2026-11-12T00:30:00"))).toBe("2026-11-12");
    expect(ymdCN(cn("2026-11-12T23:30:00"))).toBe("2026-11-12");
  });

  it("cnWeekStart 落在东八区周一 00:00", () => {
    // 2026-11-12 是周四
    expect(cnWeekStart(cn("2026-11-12T10:00:00")).toISOString()).toBe("2026-11-08T16:00:00.000Z");
  });
});

describe("到期判定：当天不算逾期", () => {
  it("当天任意时刻都不算逾期（修复前 UTC 08:00 后即判逾期）", () => {
    const due = cn("2026-11-12T00:00:00");
    for (const now of ["00:00", "00:30", "08:00", "10:00", "23:59"]) {
      expect(isOverdueCN(due, cn(`2026-11-12T${now}:00`))).toBe(false);
    }
  });

  it("次日起算逾期", () => {
    const due = cn("2026-11-12T00:00:00");
    expect(isOverdueCN(due, cn("2026-11-13T00:00:00"))).toBe(true);
  });

  it("空闲值与空值不报逾期", () => {
    expect(isOverdueCN(null)).toBe(false);
    expect(isOverdueCN(undefined)).toBe(false);
  });
});

describe("提醒分桶与列表同口径", () => {
  it("东八区白天（UTC 已跨日）仍归「今天」", () => {
    const due = cn("2026-11-12T00:00:00");
    const now = cn("2026-11-12T10:00:00"); // = UTC 02:00，旧实现这里会判 overdue
    expect(bucketOf(due, now)).toBe("today");
  });

  it("前一天归「已逾期」", () => {
    expect(bucketOf(cn("2026-11-11T00:00:00"), cn("2026-11-12T10:00:00"))).toBe("overdue");
  });

  it("东八区零点刚过仍按自然日归桶", () => {
    expect(bucketOf(cn("2026-11-12T00:00:00"), cn("2026-11-12T00:01:00"))).toBe("today");
    expect(bucketOf(cn("2026-11-13T00:00:00"), cn("2026-11-12T23:59:00"))).toBe("week");
  });
});
