import { describe, expect, it } from "vitest";
import { bucketOf, isReminderHidden, snoozeUntilFrom, startOfToday } from "@/lib/domain/reminders";

const now = new Date("2026-11-12T10:00:00+08:00");
const day = (n: number) => new Date(startOfToday(now).getTime() + n * 86400000);

describe("到期提醒分桶", () => {
  it("边界正确", () => {
    expect(bucketOf(day(-1), now)).toBe("overdue");
    expect(bucketOf(day(0), now)).toBe("today");
    expect(bucketOf(day(1), now)).toBe("week");
    expect(bucketOf(day(7), now)).toBe("week");
    expect(bucketOf(day(8), now)).toBe("month");
    expect(bucketOf(day(30), now)).toBe("month");
    expect(bucketOf(day(31), now)).toBe("quarter");
    expect(bucketOf(day(90), now)).toBe("quarter");
    expect(bucketOf(day(91), now)).toBe("later");
  });

  it("当天早于当前时刻仍属今天", () => {
    expect(bucketOf(new Date("2026-11-12T08:00:00+08:00"), now)).toBe("today");
    expect(bucketOf(new Date("2026-11-12T23:30:00+08:00"), now)).toBe("today");
  });
});

describe("提醒处理：忽略与稍后", () => {
  const now = new Date("2026-11-12T10:00:00+08:00");

  it("没有记录时不隐藏", () => {
    expect(isReminderHidden(null, now)).toBe(false);
    expect(isReminderHidden({}, now)).toBe(false);
  });

  it("永久忽略一直隐藏", () => {
    expect(isReminderHidden({ ackedAt: new Date("2026-11-01T00:00:00Z") }, now)).toBe(true);
  });

  it("稍后未到期隐藏，到期后自动恢复", () => {
    expect(isReminderHidden({ snoozeUntil: new Date("2026-11-13T00:00:00+08:00") }, now)).toBe(true);
    expect(isReminderHidden({ snoozeUntil: new Date("2026-11-12T00:00:00+08:00") }, now)).toBe(false);
  });

  it("稍后到期时间按东八区自然日顺延", () => {
    expect(snoozeUntilFrom(1, now).toISOString()).toBe("2026-11-12T16:00:00.000Z"); // 11-13 00:00 CST
    expect(snoozeUntilFrom(3, now).toISOString()).toBe("2026-11-14T16:00:00.000Z");
    expect(snoozeUntilFrom(7, now).toISOString()).toBe("2026-11-18T16:00:00.000Z");
  });

  it("天数非法时按 1 天兜底", () => {
    expect(snoozeUntilFrom(0, now).toISOString()).toBe(snoozeUntilFrom(1, now).toISOString());
    expect(snoozeUntilFrom(-5, now).toISOString()).toBe(snoozeUntilFrom(1, now).toISOString());
  });
});
