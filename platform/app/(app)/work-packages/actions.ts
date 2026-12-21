"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { syncAncestors, syncParentChain } from "@/lib/domain/wp-hierarchy";
import { notifyWorkPackage } from "@/lib/notify/work-packages";

export type ViewState = { ok?: boolean; error?: string };

const saveSchema = z.object({
  name: z.string().trim().min(1, "视图名不能为空").max(40, "视图名最多 40 字"),
  status: z.string().optional(),
  assignee: z.string().optional(),
  q: z.string().optional(),
});

export async function saveView(_prev: ViewState, formData: FormData): Promise<ViewState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const parsed = saveSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const { name, status, assignee, q } = parsed.data;

  const filters = Object.fromEntries(Object.entries({ status, assignee, q }).filter(([, v]) => v));
  try {
    await prisma.savedView.create({ data: { userId: user.id, scope: "work-packages", name, filters } });
  } catch {
    return { error: "同名视图已存在" };
  }
  revalidatePath("/work-packages");
  return { ok: true };
}

export async function deleteView(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const id = Number(formData.get("id"));
  if (!Number.isFinite(id)) return;
  await prisma.savedView.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/work-packages");
}

/* ---------------- 批量改状态 + 撤销 ---------------- */

export type BulkState = {
  ok?: boolean;
  error?: string;
  undo?: { ids: number[]; prev: { id: number; statusId: number; progress: number }[] };
};

export async function bulkSetStatus(_prev: BulkState, formData: FormData): Promise<BulkState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const ids = String(formData.get("ids") ?? "").split(",").map(Number).filter(Boolean);
  const statusCode = String(formData.get("status") ?? "");
  if (!ids.length) return { error: "请先选择工作包" };

  const status = await prisma.wpStatus.findUnique({ where: { code: statusCode } });
  if (!status) return { error: "状态不存在" };

  const rows = await prisma.workPackage.findMany({
    where: { id: { in: ids }, deletedAt: null },
    select: { id: true, projectId: true, statusId: true, progress: true, code: true, subject: true, status: { select: { name: true } } },
  });
  if (!rows.length) return { error: "没有可更新的工作包" };

  const projectId = rows[0].projectId;
  const membership = await projectRole(user.id, projectId);
  if (!membership) return { error: "无权访问该项目" };
  if (!can(membership.role, "wp.changeStatus", { isAdmin: user.isAdmin })) return { error: "当前角色不能批量改状态" };

  const prev = rows.map((r) => ({ id: r.id, statusId: r.statusId, progress: r.progress }));
  await prisma.$transaction(async (tx) => {
    for (const r of rows) {
      await tx.workPackage.update({
        where: { id: r.id },
        data: {
          statusId: status.id,
          progress: statusCode === "done" ? 100 : statusCode === "not_started" ? 0 : r.progress,
          completedAt: statusCode === "done" ? new Date() : null,
        },
      });
    }
    await tx.activity.create({
      data: { projectId, actorId: user.id, action: "wp.bulk_status", targetType: "work_package", summary: `批量把 ${rows.length} 个工作包改为「${status.name}」` },
    });
    await tx.auditLog.create({
      data: { actorId: user.id, action: "bulk_update_status", targetType: "work_package", detail: `${rows.map((r) => r.code).join(",")} → ${status.name}` },
    });
    // 批量改子项后，父级进度/状态要跟着回算；若改的是父级自身也按子项校正
    for (const r of rows) {
      await syncAncestors(tx, r.id, user.id);
      await syncParentChain(tx, r.id, user.id);
    }
  });

  for (const r of rows) {
    const nextProgress = statusCode === "done" ? 100 : statusCode === "not_started" ? 0 : r.progress;
    if (r.statusId === status.id && nextProgress === r.progress) continue;
    const parts = [`状态：${r.status.name} → ${status.name}`];
    if (nextProgress !== r.progress) parts.push(`进度：${r.progress}% → ${nextProgress}%`);
    await notifyWorkPackage({
      wpId: r.id,
      actorId: user.id,
      kind: "status",
      title: `工作包更新：${r.code} ${r.subject}`,
      body: parts.join("\n"),
    });
  }

  revalidatePath("/work-packages");
  return { ok: true, undo: { ids: rows.map((r) => r.id), prev } };
}

export async function undoSbulk(prevJson: string): Promise<BulkState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  let prev: { id: number; statusId: number; progress: number }[] = [];
  try {
    prev = JSON.parse(prevJson);
  } catch {
    return { error: "撤销数据无效" };
  }
  await prisma.$transaction(async (tx) => {
    for (const p of prev) {
      await tx.workPackage.update({ where: { id: p.id }, data: { statusId: p.statusId, progress: p.progress } });
    }
    for (const p of prev) {
      await syncAncestors(tx, p.id, user.id);
      await syncParentChain(tx, p.id, user.id);
    }
  });
  revalidatePath("/work-packages");
  return { ok: true };
}
