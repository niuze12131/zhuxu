"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { MAX_SIZE, asFile, isAllowedType, saveFile } from "@/lib/storage";

export type UploadState = { ok?: boolean; error?: string; message?: string };

export async function uploadAttachment(_prev: UploadState, formData: FormData): Promise<UploadState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const documentId = Number(formData.get("documentId"));
  const file = asFile(formData.get("file"));
  if (!file || file.size === 0) return { error: "请选择文件" };
  if (file.size > MAX_SIZE) return { error: "文件超过 5MB 上限" };
  if (!isAllowedType(file)) return { error: `不支持的文件类型：${file.type || file.name || "未知"}` };

  const doc = await prisma.document.findUnique({ where: { id: documentId }, select: { projectId: true, title: true } });
  if (!doc) return { error: "文档不存在" };

  const m = await projectRole(user.id, doc.projectId);
  if (!m) return { error: "无权访问该项目" };
  if (!can(m.role, "doc.manage", { isAdmin: user.isAdmin, isOwner: false })) return { error: "当前角色不能上传附件" };

  const supersedesRaw = formData.get("supersedes");
  const supersedesId = supersedesRaw ? Number(supersedesRaw) : null;
  let version = 1;
  if (supersedesId) {
    const prev = await prisma.attachment.findFirst({ where: { id: supersedesId, documentId }, select: { version: true } });
    if (prev) version = prev.version + 1;
  }

  const stored = await saveFile(file);
  await prisma.$transaction([
    prisma.attachment.create({
      data: {
        documentId, filename: stored.name, mimeType: file.type, size: stored.size,
        storageKey: stored.key, uploadedBy: user.id,
        supersedesId: supersedesId && version > 1 ? supersedesId : null,
        version,
      },
    }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "upload_attachment", targetType: "document", targetId: documentId, detail: `${stored.name} · ${Math.round(stored.size / 1024)} KB` } }),
  ]);

  revalidatePath(`/docs/${documentId}`);
  return { ok: true, message: `已上传 ${stored.name}（${Math.max(1, Math.round(stored.size / 1024))} KB）` };
}
