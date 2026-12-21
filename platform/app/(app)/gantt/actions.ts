"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { createBaseline } from "@/lib/domain/baseline";
import { setFlash } from "@/lib/flash";
import { fmtMD } from "@/lib/format";
import { notifyWorkPackage } from "@/lib/notify/work-packages";

export async function setBaseline(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const projectId = Number(formData.get("projectId"));
  const reason = String(formData.get("reason") ?? "").trim();
  if (!Number.isFinite(projectId)) return;

  const m = await projectRole(user.id, projectId);
  if (!m) { await setFlash("error", "无权访问该项目"); return; }
  if (!can(m.role, "baseline.manage", { isAdmin: user.isAdmin })) { await setFlash("error", "当前角色不能设基线"); return; }
  if (reason.length < 10) { await setFlash("error", "请填写基线变更理由（至少 10 个字）"); return; }

  const res = await createBaseline(projectId, reason, user.id);
  if ("error" in res) { await setFlash("error", res.error); return; }

  await setFlash("ok", `已设定基线 v${res.version}（${res.items} 条已排期工作包）`);
  revalidatePath("/gantt");
  revalidatePath("/overview");
  revalidatePath("/weekly");
}

/**
 * 甘特拖拽改期：整条平移 N 天（正数推迟，负数提前），保持工期不变。
 * 权限与「改计划日期」一致；未排期的工作包不参与拖拽。
 */
export async function shiftWorkPackageDates(
  wpId: number,
  days: number
): Promise<{ ok?: boolean; error?: string; start?: string; due?: string }> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  if (!Number.isInteger(days) || days === 0) return { error: "没有产生日期变化" };
  if (Math.abs(days) > 365) return { error: "单次调整不能超过 365 天" };

  const wp = await prisma.workPackage.findUnique({
    where: { id: wpId },
    select: { id: true, projectId: true, code: true, subject: true, startDate: true, dueDate: true, deletedAt: true },
  });
  if (!wp || wp.deletedAt) return { error: "工作包不存在" };

  const m = await projectRole(user.id, wp.projectId);
  if (!m) return { error: "无权访问该项目" };
  if (!can(m.role, "wp.changeDates", { isAdmin: user.isAdmin })) return { error: "当前角色不能改计划日期" };
  if (!wp.startDate || !wp.dueDate) return { error: "该工作包未排期，请先在详情里填开始与截止" };

  const shift = days * 86_400_000;
  const startDate = new Date(wp.startDate.getTime() + shift);
  const dueDate = new Date(wp.dueDate.getTime() + shift);

  await prisma.$transaction([
    prisma.workPackage.update({ where: { id: wp.id }, data: { startDate, dueDate } }),
    prisma.activity.create({
      data: {
        projectId: wp.projectId,
        actorId: user.id,
        action: "wp.shift",
        targetType: "work_package",
        targetId: wp.id,
        summary: `拖动改期：${wp.code} ${days > 0 ? "推迟" : "提前"} ${Math.abs(days)} 天`,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "shift_schedule",
        targetType: "work_package",
        targetId: wp.id,
        detail: `${wp.code} ${wp.subject}：${days > 0 ? "+" : ""}${days} 天`,
      },
    }),
  ]);

  await notifyWorkPackage({
    wpId: wp.id,
    actorId: user.id,
    kind: "status",
    title: `工作包更新：${wp.code} ${wp.subject}`,
    body: `开始日期：${fmtMD(wp.startDate)} → ${fmtMD(startDate)}\n截止日期：${fmtMD(wp.dueDate)} → ${fmtMD(dueDate)}`,
  });

  revalidatePath("/gantt");
  revalidatePath("/work-packages");
  revalidatePath(`/work-packages/${wp.id}`);
  return { ok: true, start: startDate.toISOString(), due: dueDate.toISOString() };
}
