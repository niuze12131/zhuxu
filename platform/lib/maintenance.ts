import { prisma } from "@/lib/db";
import { removeStored } from "@/lib/storage";

export type CleanupResult = {
  days: number;
  workPackages: number;
  documents: number;
  attachments: number;
  sessions: number;
  notifications: number;
  outbox: number;
};

/**
 * 数据保留清理：
 * - 软删除超过 N 天的工作包 / 文档 → 真正删除（含附件文件）
 * - 已撤销或过期的会话 → 删除
 * - 已读超过 90 天的通知、已投递超过 30 天的发件箱记录 → 删除
 */
export async function cleanupExpired(days = Number(process.env.RETENTION_DAYS ?? 30)): Promise<CleanupResult> {
  const now = Date.now();
  const cutoff = new Date(now - days * 86400000);
  const sessionCutoff = new Date(now - 30 * 86400000);
  const notifyCutoff = new Date(now - 90 * 86400000);
  const outboxCutoff = new Date(now - 30 * 86400000);

  const [wps, docs] = await Promise.all([
    prisma.workPackage.findMany({ where: { deletedAt: { not: null, lte: cutoff } }, select: { id: true, code: true } }),
    prisma.document.findMany({
      where: { deletedAt: { not: null, lte: cutoff } },
      select: { id: true, title: true, attachments: { select: { id: true, storageKey: true } } },
    }),
  ]);

  let attachmentCount = 0;
  for (const d of docs) {
    for (const a of d.attachments) {
      await removeStored(a.storageKey);
      attachmentCount++;
    }
  }

  const [delWp, delDoc, delSession, delNotify, delOutbox] = await prisma.$transaction([
    prisma.workPackage.deleteMany({ where: { id: { in: wps.map((w) => w.id) } } }),
    prisma.document.deleteMany({ where: { id: { in: docs.map((d) => d.id) } } }),
    prisma.userSession.deleteMany({ where: { OR: [{ revokedAt: { not: null, lte: sessionCutoff } }, { lastActiveAt: { lt: sessionCutoff } }] } }),
    prisma.notification.deleteMany({ where: { readAt: { not: null, lte: notifyCutoff } } }),
    prisma.outbox.deleteMany({ where: { status: { in: ["sent", "simulated"] }, createdAt: { lte: outboxCutoff } } }),
  ]);

  return {
    days,
    workPackages: delWp.count,
    documents: delDoc.count,
    attachments: attachmentCount,
    sessions: delSession.count,
    notifications: delNotify.count,
    outbox: delOutbox.count,
  };
}

/** 只统计待清理数量，用于平台设置展示 */
export async function cleanupPreview(days = Number(process.env.RETENTION_DAYS ?? 30)) {
  const cutoff = new Date(Date.now() - days * 86400000);
  const [wps, docs, sessions] = await Promise.all([
    prisma.workPackage.count({ where: { deletedAt: { not: null, lte: cutoff } } }),
    prisma.document.count({ where: { deletedAt: { not: null, lte: cutoff } } }),
    prisma.userSession.count({ where: { OR: [{ revokedAt: { not: null, lte: cutoff } }, { lastActiveAt: { lt: cutoff } }] } }),
  ]);
  return { days, workPackages: wps, documents: docs, sessions };
}
