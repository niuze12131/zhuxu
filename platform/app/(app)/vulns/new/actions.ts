"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { nextCode, vulnCreateSchema } from "@/lib/domain/ledgers";

export type VulnCreateState = { error?: string };

export async function createVuln(_prev: VulnCreateState, formData: FormData): Promise<VulnCreateState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const project = await currentProject();
  if (!project) return { error: "请先选择项目" };

  const m = await projectRole(user.id, project.id);
  if (!m || !can(m.role, "vuln.manage", { isAdmin: user.isAdmin })) return { error: "当前角色不能登记漏洞" };

  const parsed = vulnCreateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const owner = await prisma.projectMember.findFirst({ where: { id: d.ownerId, projectId: project.id }, select: { id: true } });
  if (!owner) return { error: "负责人不在该项目成员中" };

  const existing = (await prisma.vulnRecord.findMany({ where: { projectId: project.id }, select: { code: true } })).map((r) => r.code);
  const code = nextCode("VUL", existing);

  await prisma.$transaction([
    prisma.vulnRecord.create({
      data: {
        projectId: project.id,
        code,
        title: d.title,
        source: d.source,
        asset: d.asset,
        type: d.type,
        level: d.level,
        cvss: d.cvss === "" || d.cvss === undefined ? null : Number(d.cvss),
        ownerId: owner.id,
        foundAt: new Date(`${d.foundAt}T00:00:00+08:00`),
        dueAt: new Date(`${d.dueAt}T00:00:00+08:00`),
        description: d.description,
        plan: d.plan || null,
      },
    }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "create_vuln", targetType: "vuln", detail: `${code} ${d.title}` } }),
    prisma.activity.create({ data: { projectId: project.id, actorId: user.id, action: "vuln.create", targetType: "vuln", summary: `登记漏洞：${code} ${d.title}` } }),
  ]);

  redirect("/vulns?created=1");
}
