import { describe, expect, it } from "vitest";
import { bucketOf, startOfToday } from "@/lib/domain/reminders";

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
