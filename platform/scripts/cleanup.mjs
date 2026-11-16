/**
 * 数据保留清理（可挂 cron，每日一次）
 *   node scripts/cleanup.mjs            # 按 RETENTION_DAYS（默认 30）清理
 *   RETENTION_DAYS=7 node scripts/cleanup.mjs
 */
import { PrismaClient } from "@prisma/client";
import { unlink } from "node:fs/promises";
import path from "node:path";

const prisma = new PrismaClient();
const days = Number(process.env.RETENTION_DAYS ?? 30);
const now = Date.now();
const cutoff = new Date(now - days * 86400000);
const sessionCutoff = new Date(now - 30 * 86400000);
const uploadDir = path.join(process.cwd(), "data", "uploads");

const wps = await prisma.workPackage.findMany({ where: { deletedAt: { not: null, lte: cutoff } }, select: { id: true } });
const docs = await prisma.document.findMany({
  where: { deletedAt: { not: null, lte: cutoff } },
  select: { id: true, attachments: { select: { storageKey: true } } },
});

let files = 0;
for (const d of docs) {
  for (const a of d.attachments) {
    try { await unlink(path.join(uploadDir, a.storageKey)); files++; } catch { /* 文件可能已不存在 */ }
  }
}

const [wpRes, docRes, sesRes, notifRes, outRes] = await prisma.$transaction([
  prisma.workPackage.deleteMany({ where: { id: { in: wps.map((w) => w.id) } } }),
  prisma.document.deleteMany({ where: { id: { in: docs.map((d) => d.id) } } }),
  prisma.userSession.deleteMany({ where: { OR: [{ revokedAt: { not: null, lte: sessionCutoff } }, { lastActiveAt: { lt: sessionCutoff } }] } }),
  prisma.notification.deleteMany({ where: { readAt: { not: null, lte: new Date(now - 90 * 86400000) } } }),
  prisma.outbox.deleteMany({ where: { status: { in: ["sent", "simulated"] }, createdAt: { lte: new Date(now - 30 * 86400000) } } }),
]);

console.log(JSON.stringify({
  days,
  workPackages: wpRes.count,
  documents: docRes.count,
  attachments: files,
  sessions: sesRes.count,
  notifications: notifRes.count,
  outbox: outRes.count,
}));
await prisma.$disconnect();
