import { describe, expect, it } from "vitest";
// @ts-expect-error 脚本是纯 JS，导出函数供测试使用
import { cnWeekStart, shouldRun, cnDayStart, dueBucket, buildDueDigest, runDueNotifications } from "../scripts/weekly-cron.mjs";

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

describe("到期通知规则", () => {
  // 2026-12-21 08:00 东八区
  const now = new Date("2026-12-21T00:00:00Z");

  it("按东八区自然日分桶", () => {
    expect(cnDayStart(now).toISOString()).toBe("2026-12-20T16:00:00.000Z");
    expect(dueBucket(new Date("2026-12-19T16:00:00Z"), now)).toBe("overdue"); // 12-20 00:00
    expect(dueBucket(new Date("2026-12-20T16:00:00Z"), now)).toBe("today"); // 12-21 00:00
    expect(dueBucket(new Date("2026-12-22T16:00:00Z"), now)).toBe("soon"); // 12-23 00:00
    expect(dueBucket(new Date("2026-12-24T16:00:00Z"), now)).toBeNull(); // 12-25 00:00，超出 3 天
  });

  it("生成摘要标题与内容", () => {
    const items = [
      { code: "WP-1", subject: "逾期任务", dueDate: new Date("2026-12-19T16:00:00Z"), projectName: "项目甲" },
      { code: "WP-2", subject: "今日任务", dueDate: new Date("2026-12-20T16:00:00Z"), projectName: "项目甲" },
      { code: "WP-3", subject: "即将到期", dueDate: new Date("2026-12-22T16:00:00Z"), projectName: "项目甲" },
    ];
    const digest = buildDueDigest(items, now);
    expect(digest.title).toBe("到期提醒：1 项已逾期 · 1 项今天到期 · 1 项 3 天内到期");
    expect(digest.body).toContain("WP-1 逾期任务（项目甲 · 已逾期 1 天）");
    expect(digest.body).toContain("WP-2 今日任务（项目甲 · 今天到期）");
    expect(digest.body).toContain("WP-3 即将到期（项目甲 · 12-23 到期）");
  });

  it("只给负责人和关注者生成摘要，并尊重外发偏好", async () => {
    const created: { notifications: any[]; outbox: any[] } = { notifications: [], outbox: [] };
    const wps = [
      { code: "WP-1", subject: "逾期任务", dueDate: new Date("2026-12-19T16:00:00Z"), projectId: 1, project: { name: "项目甲" }, assignee: { userId: 2 }, watchers: [{ userId: 3 }] },
      { code: "WP-2", subject: "今日任务", dueDate: new Date("2026-12-20T16:00:00Z"), projectId: 1, project: { name: "项目甲" }, assignee: { userId: 2 }, watchers: [] },
      { code: "WP-3", subject: "即将到期", dueDate: new Date("2026-12-22T16:00:00Z"), projectId: 1, project: { name: "项目甲" }, assignee: null, watchers: [{ userId: 4 }] },
    ];
    const members = [2, 3, 4].map((userId) => ({ projectId: 1, userId, user: { disabledAt: null } }));
    const users = [2, 3, 4].map((id) => ({ id, email: `u${id}@example.com`, name: `U${id}` }));
    const fake = {
      workPackage: { findMany: async () => wps },
      projectMember: { findMany: async () => members },
      notification: {
        findMany: async () => [],
        createMany: async ({ data }: { data: any[] }) => { created.notifications.push(...data); return { count: data.length }; },
      },
      userPreference: { findMany: async () => [{ userId: 2, notify: { "due.email": true } }] },
      user: { findMany: async () => users },
      outbox: {
        createMany: async ({ data }: { data: any[] }) => { created.outbox.push(...data); return { count: data.length }; },
      },
      $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
    };

    const count = await runDueNotifications(fake, now);
    expect(count).toBe(3);
    expect(created.notifications).toHaveLength(3);
    const byUser = new Map(created.notifications.map((n) => [n.userId, n]));
    expect(byUser.get(2).title).toBe("到期提醒：1 项已逾期 · 1 项今天到期");
    expect(byUser.get(3).title).toBe("到期提醒：1 项已逾期");
    expect(byUser.get(4).title).toBe("到期提醒：1 项 3 天内到期");
    expect(created.outbox).toHaveLength(1);
    expect(created.outbox[0]).toMatchObject({ channel: "email", to: "u2@example.com" });
  });

  it("08:00 之前不生成", async () => {
    expect(await runDueNotifications({}, new Date("2026-12-20T23:00:00Z"))).toBe(0);
  });
});
