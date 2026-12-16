import { prisma } from "@/lib/db";

/** 同一管理员 30 分钟内只提醒一次，避免通道故障时刷屏 */
const ALERT_THROTTLE_MS = 30 * 60 * 1000;

/**
 * 投递失败时通知平台管理员。
 * 说明：这是系统级通知（kind = delivery），不受用户通知偏好开关影响——
 * 通道挂了属于运维事件，必须有人知道；但做 30 分钟节流，避免逐条消息建通知。
 */
export async function alertDeliveryFailures(
  input: { failed: number; lastError?: string | null },
  now = new Date()
): Promise<number> {
  if (input.failed <= 0) return 0;

  const admins = await prisma.user.findMany({ where: { isAdmin: true, disabledAt: null }, select: { id: true } });
  if (admins.length === 0) return 0;

  const since = new Date(now.getTime() - ALERT_THROTTLE_MS);
  let created = 0;
  for (const a of admins) {
    const recent = await prisma.notification.findFirst({
      where: { userId: a.id, kind: "delivery", createdAt: { gte: since } },
      select: { id: true },
    });
    if (recent) continue;
    await prisma.notification.create({
      data: {
        userId: a.id,
        kind: "delivery",
        title: `通知投递失败 ${input.failed} 条`,
        body: (input.lastError ?? "请检查通知通道配置").slice(0, 400),
        link: "/admin?tab=notify",
      },
    });
    created++;
  }
  return created;
}
