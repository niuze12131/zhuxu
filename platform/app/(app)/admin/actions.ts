"use server";

import { revalidatePath } from "next/cache";
import { setFlash } from "@/lib/flash";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { cleanupExpired } from "@/lib/maintenance";
import { dispatchPending } from "@/lib/notify/dispatch";
import { syncParentChain } from "@/lib/domain/wp-hierarchy";

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user?.isAdmin) return null;
  return user;
}

export async function restoreItem(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  if (!user) return;
  const kind = String(formData.get("kind"));
  const id = Number(formData.get("id"));
  if (kind === "wp") {
    await prisma.$transaction(async (tx) => {
      const wp = await tx.workPackage.findUnique({ where: { id }, select: { parentId: true } });
      await tx.workPackage.update({ where: { id }, data: { deletedAt: null } });
      // 恢复子项后，父级进度要回算
      await syncParentChain(tx, wp?.parentId ?? null, user.id);
    });
  }
  if (kind === "doc") await prisma.document.update({ where: { id }, data: { deletedAt: null } });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "restore", targetType: kind, targetId: id } });
  revalidatePath("/admin");
}

export async function purgeItem(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  if (!user) return;
  const kind = String(formData.get("kind"));
  const id = Number(formData.get("id"));
  if (kind === "wp") {
    await prisma.$transaction(async (tx) => {
      const wp = await tx.workPackage.findUnique({ where: { id }, select: { parentId: true } });
      await tx.workPackage.update({ where: { id }, data: { deletedAt: new Date(0) } });
      // 彻底删除子项后，父级进度也要回算
      await syncParentChain(tx, wp?.parentId ?? null, user.id);
    });
  }
  if (kind === "doc") await prisma.document.update({ where: { id }, data: { deletedAt: new Date(0) } });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "purge", targetType: kind, targetId: id, detail: "彻底删除（原型标记 deletedAt=0）" } });
  revalidatePath("/admin");
}

export async function runCleanup(): Promise<void> {
  const user = await requireAdmin();
  if (!user) return;
  const r = await cleanupExpired();
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "cleanup",
      targetType: "maintenance",
      detail: `保留 ${r.days} 天：工作包 ${r.workPackages} / 文档 ${r.documents} / 附件 ${r.attachments} / 会话 ${r.sessions} / 通知 ${r.notifications} / 发件箱 ${r.outbox}`,
    },
  });
  revalidatePath("/admin");
}

/** 立即投递发件箱（不等待 60 秒的 worker） */
export async function dispatchOutboxNow(): Promise<void> {
  const user = await requireAdmin();
  if (!user) return;
  const res = await dispatchPending(50);
  await setFlash(
    "ok",
    res.live
      ? `已通过 ${res.channel} 投递 ${res.processed} 条：成功 ${res.sent} · 失败 ${res.failed}`
      : `未启用真实通道，已把 ${res.processed} 条标记为模拟投递`
  );
  revalidatePath("/admin");
}

/** 把失败的消息放回待投递队列，下一轮 worker 会重试 */
export async function retryFailedOutbox(): Promise<void> {
  const user = await requireAdmin();
  if (!user) return;
  const r = await prisma.outbox.updateMany({ where: { status: "failed" }, data: { status: "pending", error: null } });
  await setFlash(r.count ? "ok" : "error", r.count ? `已重新入队 ${r.count} 条失败消息` : "没有失败的消息");
  revalidatePath("/admin");
}

/** 单条重发：把任意状态的消息放回待投递队列（正文与收件人不变） */
export async function requeueOutboxItem(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  if (!user) return;
  const id = Number(formData.get("id"));
  if (!Number.isFinite(id)) return;
  const r = await prisma.outbox.updateMany({
    where: { id },
    data: { status: "pending", error: null, sentAt: null },
  });
  await setFlash(r.count ? "ok" : "error", r.count ? "已重新入队，下一轮投递会再试一次" : "消息不存在");
  revalidatePath("/admin");
}
