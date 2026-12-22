import { prisma } from "@/lib/db";
import { enqueueNotify, type NotifyKind } from "@/lib/notify/outbox";

/**
 * 工作包通知的统一收件人：
 * 关注者（Watcher）+ 当前负责人 + 额外指定的人（例如评论里被 @ 的项目成员）。
 * 只发给当前项目成员；操作者本人永远排除。负责人存的是 ProjectMember.id，这里换算成 User.id。
 */
export async function workPackageAudience(
  wpId: number,
  actorId: number,
  extraUserIds: number[] = []
): Promise<{ projectId: number; recipients: number[] } | null> {
  const wp = await prisma.workPackage.findUnique({
    where: { id: wpId },
    select: {
      projectId: true,
      assignee: { select: { userId: true } },
      watchers: { select: { userId: true } },
    },
  });
  if (!wp) return null;

  const members = await prisma.projectMember.findMany({
    where: { projectId: wp.projectId },
    select: { userId: true },
  });
  const allowed = new Set(members.map((m) => m.userId));
  const recipients = new Set<number>();

  if (wp.assignee && allowed.has(wp.assignee.userId)) recipients.add(wp.assignee.userId);
  for (const w of wp.watchers) if (allowed.has(w.userId)) recipients.add(w.userId);
  for (const id of extraUserIds) if (allowed.has(id)) recipients.add(id);
  recipients.delete(actorId);

  return { projectId: wp.projectId, recipients: [...recipients] };
}

/** 发一条工作包相关通知；通知失败不影响主业务（只记日志）。 */
export async function notifyWorkPackage(input: {
  wpId: number;
  actorId: number;
  kind: NotifyKind;
  title: string;
  body: string;
  extraUserIds?: number[];
}): Promise<number> {
  try {
    const audience = await workPackageAudience(input.wpId, input.actorId, input.extraUserIds);
    if (!audience || audience.recipients.length === 0) return 0;
    const res = await enqueueNotify({
      projectId: audience.projectId,
      recipients: audience.recipients,
      kind: input.kind,
      title: input.title,
      body: input.body,
      link: `/work-packages/${input.wpId}`,
      excludeUserId: input.actorId,
    });
    return res.notified;
  } catch (err) {
    console.error("[notify:wp]", err);
    return 0;
  }
}
