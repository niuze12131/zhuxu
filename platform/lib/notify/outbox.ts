import { prisma } from "@/lib/db";

export type NotifyKind = "assign" | "due" | "comment" | "note" | "status" | "weekly";

/** 站内必发；按 UserPreference.notify 的 15 键决定是否进发件箱（email / im） */
export async function enqueueNotify(opts: {
  projectId: number;
  recipients: number[];
  kind: NotifyKind;
  title: string;
  body: string;
  link?: string;
  /** 操作者本人默认不接收自己触发的通知 */
  excludeUserId?: number;
}) {
  const uniq = [...new Set(opts.recipients)].filter((id) => Number.isFinite(id) && id !== opts.excludeUserId);
  if (!uniq.length) return { notified: 0, queued: 0 };

  const [prefs, users] = await Promise.all([
    prisma.userPreference.findMany({ where: { userId: { in: uniq } }, select: { userId: true, notify: true } }),
    prisma.user.findMany({ where: { id: { in: uniq } }, select: { id: true, email: true, name: true } }),
  ]);
  const prefMap = new Map(prefs.map((p) => [p.userId, (p.notify ?? {}) as Record<string, boolean>]));

  const notifications = uniq.map((userId) => ({
    userId,
    kind: opts.kind,
    title: opts.title,
    body: opts.body.slice(0, 500),
    link: opts.link ?? null,
  }));

  const outbox: { channel: string; to: string; subject: string; body: string }[] = [];
  for (const u of users) {
    const p = prefMap.get(u.id) ?? {};
    if (p[`${opts.kind}.email`]) outbox.push({ channel: "email", to: u.email, subject: opts.title, body: opts.body });
    if (p[`${opts.kind}.im`]) outbox.push({ channel: "im", to: u.name, subject: opts.title, body: opts.body });
  }

  await prisma.$transaction([
    prisma.notification.createMany({ data: notifications }),
    ...(outbox.length ? [prisma.outbox.createMany({ data: outbox })] : []),
  ]);

  return { notified: uniq.length, queued: outbox.length };
}
