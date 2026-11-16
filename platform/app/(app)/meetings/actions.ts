"use server";

import { revalidatePath } from "next/cache";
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
