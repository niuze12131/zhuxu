"use server";

import { revalidatePath } from "next/cache";
import { setFlash } from "@/lib/flash";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { cleanupExpired } from "@/lib/maintenance";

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
  if (kind === "wp") await prisma.workPackage.update({ where: { id }, data: { deletedAt: null } });
  if (kind === "doc") await prisma.document.update({ where: { id }, data: { deletedAt: null } });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "restore", targetType: kind, targetId: id } });
  revalidatePath("/admin");
}

export async function purgeItem(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  if (!user) return;
  const kind = String(formData.get("kind"));
  const id = Number(formData.get("id"));
  if (kind === "wp") await prisma.workPackage.update({ where: { id }, data: { deletedAt: new Date(0) } });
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
