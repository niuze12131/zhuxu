"use server";

import { revalidatePath } from "next/cache";
import { setFlash } from "@/lib/flash";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentProject } from "@/lib/data/work-packages";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";

const meetingSchema = z.object({
  projectId: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(2, "会议主题至少 2 个字").max(60),
  startAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "开始时间格式不正确"),
  location: z.string().trim().max(60).optional(),
  participants: z.string().trim().max(200).optional(),
  conclusion: z.string().trim().max(2000).optional(),
});

export type MeetingCreateState = { error?: string };

/** 新建会议（可先填参会人与会议结论，会后可补） */
export async function createMeeting(_prev: MeetingCreateState, formData: FormData): Promise<MeetingCreateState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const parsed = meetingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const fallback = await currentProject();
  const projectId = d.projectId ?? fallback?.id;
  if (!projectId) return { error: "请选择项目" };
  const project = await prisma.project.findUnique({ where: { id: projectId }, select: { id: true } });
  if (!project) return { error: "项目不存在" };
  if (!user.isAdmin) {
    const m = await projectRole(user.id, projectId);
    if (!m || !can(m.role, "meeting.manage", { isAdmin: false })) return { error: "当前角色不能在该项目新建会议" };
  }

  const start = new Date(`${d.startAt}:00+08:00`);
  if (Number.isNaN(start.getTime())) return { error: "开始时间无效" };

  const meeting = await prisma.$transaction(async (tx) => {
    const created = await tx.meeting.create({
      data: {
        projectId,
        title: d.title,
        startAt: start,
        location: d.location || null,
        participants: d.participants || null,
        conclusion: d.conclusion || null,
      },
      select: { id: true },
    });
    await tx.auditLog.create({ data: { actorId: user.id, action: "create_meeting", targetType: "meeting", targetId: created.id, detail: d.title } });
    await tx.activity.create({ data: { projectId, actorId: user.id, action: "meeting.create", targetType: "meeting", targetId: created.id, summary: `新建会议：${d.title}` } });
    return created;
  });

  redirect(`/meetings/${meeting.id}`);
}

/* ---------------- 会议编辑 / 删除 ---------------- */

export type MeetingEditState = { ok?: boolean; error?: string };

const meetingEditSchema = z.object({
  id: z.coerce.number().int().positive(),
  title: z.string().trim().min(2, "会议主题至少 2 个字").max(60),
  startAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "开始时间格式不正确"),
  location: z.string().trim().max(60).optional(),
  participants: z.string().trim().max(200).optional(),
  conclusion: z.string().trim().max(2000).optional(),
});

async function meetingGuard(id: number) {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" as const };
  const meeting = await prisma.meeting.findUnique({ where: { id }, select: { projectId: true, title: true } });
  if (!meeting) return { error: "会议不存在" as const };
  const m = await projectRole(user.id, meeting.projectId);
  if (!m || !can(m.role, "meeting.manage", { isAdmin: user.isAdmin })) return { error: "当前角色不能管理会议" as const };
  return { user, meeting };
}

export async function updateMeeting(_prev: MeetingEditState, formData: FormData): Promise<MeetingEditState> {
  const parsed = meetingEditSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;
  const g = await meetingGuard(d.id);
  if ("error" in g) return { error: g.error ?? "操作未生效" };

  const start = new Date(`${d.startAt}:00+08:00`);
  if (Number.isNaN(start.getTime())) return { error: "开始时间无效" };

  await prisma.$transaction([
    prisma.meeting.update({
      where: { id: d.id },
      data: {
        title: d.title,
        startAt: start,
        location: d.location || null,
        participants: d.participants || null,
        conclusion: d.conclusion || null,
      },
    }),
    prisma.auditLog.create({ data: { actorId: g.user.id, action: "update_meeting", targetType: "meeting", targetId: d.id, detail: d.title } }),
  ]);

  await setFlash("ok", "会议已更新");
  revalidatePath(`/meetings/${d.id}`);
  revalidatePath("/meetings");
  return { ok: true };
}

export async function deleteMeeting(formData: FormData): Promise<void> {
  const id = Number(formData.get("id"));
  const g = await meetingGuard(id);
  if ("error" in g) { await setFlash("error", g.error ?? "操作未生效"); return; }

  await prisma.$transaction([
    prisma.auditLog.create({ data: { actorId: g.user.id, action: "delete_meeting", targetType: "meeting", targetId: id, detail: g.meeting.title } }),
    prisma.meeting.delete({ where: { id } }),
  ]);

  await setFlash("ok", "会议已删除");
  revalidatePath("/meetings");
  redirect("/meetings");
}
