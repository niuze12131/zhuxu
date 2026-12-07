import type { Prisma } from "@prisma/client";

export type ProjectTemplate = "standard" | "light" | "full";

export const TEMPLATE_LABEL: Record<ProjectTemplate, string> = {
  standard: "标准（启动 / 设计 / 实施 / 验收）",
  light: "轻量（启动 / 实施 / 验收）",
  full: "完整（启动 / 设计 / 采购 / 实施 / 验收）",
};

/** 各模板的阶段名 */
export const TEMPLATE_PHASES: Record<ProjectTemplate, string[]> = {
  light: ["启动", "实施", "验收"],
  standard: ["启动", "设计", "实施", "验收"],
  full: ["启动", "设计", "采购", "实施", "验收"],
};

/**
 * 建项目后按组织默认模板生成初始阶段工作包。
 * 阶段平均分摊项目周期，状态为「未开始」。
 */
export async function applyProjectTemplate(
  tx: Prisma.TransactionClient,
  opts: { projectId: number; template: ProjectTemplate; start: Date; due: Date; actorId: number; onlyMissing?: boolean },
): Promise<number> {
  const phases = TEMPLATE_PHASES[opts.template] ?? TEMPLATE_PHASES.standard;
  const [phaseType, status] = await Promise.all([
    tx.wpType.findFirst({ where: { code: "phase" }, select: { id: true } }),
    tx.wpStatus.findFirst({ where: { code: "not_started" }, select: { id: true } }),
  ]);
  if (!phaseType || !status) return 0;

  const existing = opts.onlyMissing
    ? new Set(
        (await tx.workPackage.findMany({ where: { projectId: opts.projectId, deletedAt: null, code: { startsWith: "WP-" } }, select: { subject: true } }))
          .map((r) => r.subject.replace(/^阶段：/, "")),
      )
    : new Set<string>();

  const codes = (await tx.workPackage.findMany({ where: { code: { startsWith: "WP-" } }, select: { code: true } })).map((r) => r.code);
  const seqs = codes.map((c) => Number(/^WP-(\d{1,6})$/.exec(c)?.[1] ?? 0));
  let next = Math.max(0, ...seqs, 100);

  const total = Math.max(1, opts.due.getTime() - opts.start.getTime());
  const per = Math.floor(total / phases.length);
  const dayMs = 86400_000;

  let created = 0;
  for (let i = 0; i < phases.length; i++) {
    if (existing.has(phases[i])) continue;
    const from = new Date(opts.start.getTime() + per * i);
    const to = new Date(i === phases.length - 1 ? opts.due.getTime() : opts.start.getTime() + per * (i + 1) - dayMs);
    next += 1;
    await tx.workPackage.create({
      data: {
        projectId: opts.projectId,
        code: `WP-${String(next).padStart(4, "0")}`,
        subject: `阶段：${phases[i]}`,
        typeId: phaseType.id,
        statusId: status.id,
        startDate: from,
        dueDate: to < from ? from : to,
        progress: 0,
        sortOrder: i,
      },
    });
    created += 1;
  }

  if (created > 0) {
    await tx.activity.create({
      data: {
        projectId: opts.projectId,
        actorId: opts.actorId,
        action: "project.template",
        targetType: "project",
        targetId: opts.projectId,
        summary: `${opts.onlyMissing ? "补齐" : "按"}「${TEMPLATE_LABEL[opts.template]}」模板${opts.onlyMissing ? "补齐" : "生成"} ${created} 个阶段`,
      },
    });
  }

  return created;
}
