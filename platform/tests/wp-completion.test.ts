import { describe, expect, it } from "vitest";
import { latestCompletedAt } from "@/lib/domain/wp-completion";

describe("父级完成时间", () => {
  it("取最后一个子级的完成时间", () => {
    const a = new Date("2026-12-04T02:00:00Z");
    const b = new Date("2026-12-09T08:30:00Z");
    expect(latestCompletedAt([{ completedAt: a }, { completedAt: b }])?.toISOString()).toBe(b.toISOString());
  });

  it("未完成的子级不参与，全部未完成返回 null", () => {
    expect(latestCompletedAt([{ completedAt: null }, { completedAt: null }])).toBeNull();
    const d = new Date("2026-12-09T00:00:00Z");
    expect(latestCompletedAt([{ completedAt: null }, { completedAt: d }])?.toISOString()).toBe(d.toISOString());
  });
});
