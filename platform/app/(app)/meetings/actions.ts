"use server";

import { revalidatePath } from "next/cache";
import { setFlash } from "@/lib/flash";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentProject } from "@/lib/data/work-packages";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";

export async function addDecision(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const meetingId = Number(formData.get("meetingId"));
  const text = String(formData.get("text") ?? "").trim();
  const dueRaw = String(formData.get("dueDate") ?? "").trim();
  if (text.length < 5) return;

  const m = await prisma.meeting.findUnique({ where: { id: meetingId }, select: { projectId: true } });
  if (!m) return;
  const membership = await projectRole(user.id, m.projectId);
  if (!membership || !can(membership.role, "meeting.manage", { isAdmin: user.isAdmin })) return;

  await prisma.$transaction([
    prisma.decision.create({ data: { meetingId, text, ownerId: user.id, dueDate: dueRaw ? new Date(dueRaw) : null } }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "add_decision", targetType: "meeting", targetId: meetingId, detail: text.slice(0, 80) } }),
  ]);
  revalidatePath(`/meetings/${meetingId}`);
}


const meetingSchema = z.object({
  projectId: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(2, "会议主题至少 2 个字").max(60),
  startAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "开始时间格式不正确"),
  durationHours: z.coerce.number().min(0.5).max(12).default(1),
  location: z.string().trim().max(60).optional(),
  agenda: z.string().trim().max(1000).optional(),
});

export type MeetingCreateState = { error?: string };

/** 新建会议（可选一次性录入议程，每行一项） */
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
  const end = new Date(start.getTime() + d.durationHours * 3600_000);

  const items = (d.agenda ?? "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 20);

  const meeting = await prisma.$transaction(async (tx) => {
    const created = await tx.meeting.create({
      data: {
        projectId,
        title: d.title,
        startAt: start,
        endAt: end,
        location: d.location || null,
        items: items.length ? { create: items.map((title, i) => ({ title, sortOrder: i })) } : undefined,
      },
      select: { id: true },
    });
    await tx.auditLog.create({ data: { actorId: user.id, action: "create_meeting", targetType: "meeting", targetId: created.id, detail: d.title } });
    await tx.activity.create({ data: { projectId, actorId: user.id, action: "meeting.create", targetType: "meeting", targetId: created.id, summary: `新建会议：${d.title}` } });
    return created;
  });

  redirect(`/meetings/${meeting.id}`);
}

const agendaSchema = z.object({
  meetingId: z.coerce.number().int().positive(),
  title: z.string().trim().min(2, "议程至少 2 个字").max(80),
});

/** 追加议程项 */
export async function addAgendaItem(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const parsed = agendaSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) { await setFlash("error", parsed.error.issues[0]?.message ?? "议程内容不合法"); return; }

  const meeting = await prisma.meeting.findUnique({ where: { id: parsed.data.meetingId }, select: { projectId: true } });
  if (!meeting) return;
  const m = await projectRole(user.id, meeting.projectId);
  if (!m || !can(m.role, "meeting.manage", { isAdmin: user.isAdmin })) { await setFlash("error", "当前角色不能修改议程"); return; }

  const count = await prisma.meetingItem.count({ where: { meetingId: parsed.data.meetingId } });
  await prisma.meetingItem.create({ data: { meetingId: parsed.data.meetingId, title: parsed.data.title, sortOrder: count } });
  await setFlash("ok", "已添加议程");
  revalidatePath(`/meetings/${parsed.data.meetingId}`);
}

/* ---------------- 会议编辑 / 删除 ---------------- */

export type MeetingEditState = { ok?: boolean; error?: string };

const meetingEditSchema = z.object({
  id: z.coerce.number().int().positive(),
  title: z.string().trim().min(2, "会议主题至少 2 个字").max(60),
  startAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "开始时间格式不正确"),
  durationHours: z.coerce.number().min(0.5).max(12),
  location: z.string().trim().max(60).optional(),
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
  const end = new Date(start.getTime() + d.durationHours * 3600_000);

  await prisma.$transaction([
    prisma.meeting.update({ where: { id: d.id }, data: { title: d.title, startAt: start, endAt: end, location: d.location || null } }),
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

export async function deleteAgendaItem(formData: FormData): Promise<void> {
  const id = Number(formData.get("itemId"));
  const item = await prisma.meetingItem.findUnique({ where: { id }, select: { meetingId: true, title: true, meeting: { select: { projectId: true } } } });
  if (!item) return;
  const user = await getSessionUser();
  if (!user) return;
  const m = await projectRole(user.id, item.meeting.projectId);
  if (!m || !can(m.role, "meeting.manage", { isAdmin: user.isAdmin })) { await setFlash("error", "当前角色不能删除议程"); return; }

  await prisma.meetingItem.delete({ where: { id } });
  await setFlash("ok", "议程已删除");
  revalidatePath(`/meetings/${item.meetingId}`);
}

export async function deleteDecision(formData: FormData): Promise<void> {
  const id = Number(formData.get("decisionId"));
  const d = await prisma.decision.findUnique({ where: { id }, select: { meetingId: true, meeting: { select: { projectId: true } } } });
  if (!d) return;
  const user = await getSessionUser();
  if (!user) return;
  const m = await projectRole(user.id, d.meeting.projectId);
  if (!m || !can(m.role, "meeting.manage", { isAdmin: user.isAdmin })) { await setFlash("error", "当前角色不能删除决议"); return; }

  await prisma.decision.delete({ where: { id } });
  await setFlash("ok", "决议已删除");
  revalidatePath(`/meetings/${d.meetingId}`);
}
