"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { enqueueNotify } from "@/lib/notify/outbox";

export type CloseState = { ok?: boolean; error?: string };

const schema = z.object({
  id: z.coerce.number().int().positive(),
  retestResult: z.string().trim().min(5, "复测结论至少 5 个字"),
});

export async function closeVuln(_prev: CloseState, formData: FormData): Promise<CloseState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const { id, retestResult } = parsed.data;

  const vuln = await prisma.vulnRecord.findUnique({ where: { id }, select: { projectId: true, code: true, status: true, title: true, ownerId: true } });
  if (!vuln) return { error: "漏洞不存在" };
  if (["closed", "accepted"].includes(vuln.status)) return { error: "该漏洞已关闭" };

  const membership = await projectRole(user.id, vuln.projectId);
  if (!membership) return { error: "无权访问该项目" };
  if (!can(membership.role, "vuln.close", { isAdmin: user.isAdmin })) return { error: "仅项目经理可关闭漏洞" };

  await prisma.$transaction([
    prisma.vulnRecord.update({ where: { id }, data: { status: "closed", retestResult } }),
    prisma.activity.create({
      data: { projectId: vuln.projectId, actorId: user.id, action: "vuln.close", targetType: "vuln", targetId: id, summary: `关闭漏洞 ${vuln.code}，复测结论：${retestResult.slice(0, 40)}` },
    }),
    prisma.auditLog.create({
      data: { actorId: user.id, action: "close_vuln", targetType: "vuln", targetId: id, detail: retestResult.slice(0, 100) },
    }),
  ]);

  await enqueueNotify({
    projectId: vuln.projectId,
    recipients: [vuln.ownerId],
    kind: "status",
    title: `漏洞已关闭：${vuln.code}`,
    body: `${vuln.title}\n复测结论：${retestResult}`,
    link: `/vulns/${id}`,
  });

  revalidatePath(`/vulns/${id}`);
  revalidatePath("/vulns");
  return { ok: true };
}
