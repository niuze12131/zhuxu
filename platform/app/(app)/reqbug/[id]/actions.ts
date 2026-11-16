"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { enqueueNotify } from "@/lib/notify/outbox";

export type DecideState = { ok?: boolean; error?: string };

const schema = z.object({
  id: z.coerce.number().int().positive(),
  decision: z.enum(["released", "rejected", "closed", "wont_fix"]),
  version: z.string().trim().min(1, "必须填写版本"),
  reason: z.string().trim().min(5, "说明至少 5 个字"),
});

export async function decideReqbug(_prev: DecideState, formData: FormData): Promise<DecideState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const { id, decision, version, reason } = parsed.data;

  const rec = await prisma.reqBugRecord.findUnique({ where: { id }, select: { projectId: true, code: true, kind: true, status: true, title: true, ownerId: true } });
  if (!rec) return { error: "记录不存在" };
  if (["released", "rejected", "closed", "wont_fix"].includes(rec.status)) return { error: "该记录已关闭" };

  const membership = await projectRole(user.id, rec.projectId);
  if (!membership) return { error: "无权访问该项目" };
  if (!can(membership.role, "reqbug.close", { isAdmin: user.isAdmin })) return { error: "关闭 / 拒绝仅项目经理可操作" };

  await prisma.$transaction([
    prisma.reqBugRecord.update({ where: { id }, data: { status: decision, version, closedReason: reason } }),
    prisma.activity.create({
      data: { projectId: rec.projectId, actorId: user.id, action: "reqbug.close", targetType: "reqbug", targetId: id, summary: `${rec.code} → ${decision}（${version}）：${reason.slice(0, 40)}` },
    }),
    prisma.auditLog.create({
      data: { actorId: user.id, action: "close_reqbug", targetType: "reqbug", targetId: id, detail: `${decision} / ${version} / ${reason.slice(0, 80)}` },
    }),
  ]);

  await enqueueNotify({
    projectId: rec.projectId,
    recipients: [rec.ownerId],
    kind: "status",
    title: `${rec.kind === "requirement" ? "需求" : "缺陷"}${decision === "released" ? "已上线" : decision === "rejected" ? "已拒绝" : decision === "closed" ? "已关闭" : "不予修复"}：${rec.code}`,
    body: `${rec.title}\n版本：${version}\n结论：${reason}`,
    link: `/reqbug/${id}`,
  });

  revalidatePath(`/reqbug/${id}`);
  revalidatePath("/reqbug");
  return { ok: true };
}
