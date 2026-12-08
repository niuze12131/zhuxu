"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { MAX_SIZE, asFile, isAllowedType, saveFile } from "@/lib/storage";
import { currentProject } from "@/lib/data/work-packages";
import { setFlash } from "@/lib/flash";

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


const docSchema = z.object({
  projectId: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(2, "标题至少 2 个字").max(80),
  category: z.enum(["requirement", "design", "acceptance", "security", "weekly", "other"]),
  version: z.string().trim().max(20).optional(),
});

export type DocCreateState = { error?: string };

/** 新建文档（附件在详情页上传） */
export async function createDocument(_prev: DocCreateState, formData: FormData): Promise<DocCreateState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const fallback = await currentProject();
  const parsed = docSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;
  const projectId = d.projectId ?? fallback?.id;
  if (!projectId) return { error: "请选择项目" };

  const project = await prisma.project.findUnique({ where: { id: projectId }, select: { id: true, name: true } });
  if (!project) return { error: "项目不存在" };
  if (!user.isAdmin) {
    const m = await projectRole(user.id, projectId);
    if (!m || !can(m.role, "doc.manage", { isAdmin: false })) return { error: "当前角色不能在该项目新建文档" };
  }

  const doc = await prisma.$transaction(async (tx) => {
    const created = await tx.document.create({
      data: { projectId, title: d.title, category: d.category, version: d.version || "v1" },
      select: { id: true },
    });
    await tx.auditLog.create({ data: { actorId: user.id, action: "create_document", targetType: "document", targetId: created.id, detail: d.title } });
    await tx.activity.create({ data: { projectId, actorId: user.id, action: "doc.create", targetType: "document", targetId: created.id, summary: `新建文档：${d.title}` } });
    return created;
  });

  redirect(`/docs/${doc.id}`);
}

/* ---------------- 文档编辑 / 删除 ---------------- */

export type DocEditState = { ok?: boolean; error?: string };

const docEditSchema = z.object({
  id: z.coerce.number().int().positive(),
  title: z.string().trim().min(2, "标题至少 2 个字").max(80),
  category: z.enum(["requirement", "design", "acceptance", "security", "weekly", "other"]),
});

async function docGuard(id: number) {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" as const };
  const doc = await prisma.document.findUnique({ where: { id }, select: { projectId: true, title: true, deletedAt: true } });
  if (!doc || doc.deletedAt) return { error: "文档不存在" as const };
  const m = await projectRole(user.id, doc.projectId);
  if (!m || !can(m.role, "doc.manage", { isAdmin: user.isAdmin })) return { error: "当前角色不能管理文档" as const };
  return { user, doc };
}

export async function updateDocument(_prev: DocEditState, formData: FormData): Promise<DocEditState> {
  const parsed = docEditSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;
  const g = await docGuard(d.id);
  if ("error" in g) return { error: g.error ?? "操作未生效" };

  await prisma.$transaction([
    prisma.document.update({ where: { id: d.id }, data: { title: d.title, category: d.category } }),
    prisma.auditLog.create({ data: { actorId: g.user.id, action: "update_document", targetType: "document", targetId: d.id, detail: `${g.doc.title} → ${d.title}` } }),
  ]);

  await setFlash("ok", "文档已更新");
  revalidatePath(`/docs/${d.id}`);
  revalidatePath("/docs");
  return { ok: true };
}

export async function deleteDocument(formData: FormData): Promise<void> {
  const id = Number(formData.get("id"));
  const g = await docGuard(id);
  if ("error" in g) { await setFlash("error", g.error ?? "操作未生效"); return; }

  await prisma.$transaction([
    prisma.document.update({ where: { id }, data: { deletedAt: new Date() } }),
    prisma.auditLog.create({ data: { actorId: g.user.id, action: "delete_document", targetType: "document", targetId: id, detail: g.doc.title } }),
  ]);

  await setFlash("ok", "文档已删除");
  revalidatePath("/docs");
  redirect("/docs");
}
