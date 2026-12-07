import type { Prisma } from "@prisma/client";

/** 唯一的阶段模板：12 个固定阶段（顺序即执行顺序） */
export const TEMPLATE_PHASES = [
  "01_项目调研",
  "02_项目评审",
  "03_部署规划",
  "04_实施交付",
  "05_接口维护",
  "06_会议周报",
  "07_交付材料",
  "08_软件测试",
  "09_试运行",
  "10_项目验收",
  "11_软件培训",
  "12_后期维护",
] as const;

export const TEMPLATE_LABEL = "标准 12 阶段";
export const TEMPLATE_CODE = "twelve";
export const TEMPLATE_NONE = "none";

/**
 * 按 12 阶段模板生成阶段工作包；阶段平均分摊项目周期，状态为「未开始」。
 * onlyMissing=true 时只补缺失的阶段（按 subject 判断）。
 */
export async function applyProjectTemplate(
  tx: Prisma.TransactionClient,
  opts: { projectId: number; start: Date; due: Date; actorId: number; onlyMissing?: boolean },
): Promise<number> {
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
  const per = Math.floor(total / TEMPLATE_PHASES.length);
  const dayMs = 86400_000;

  let created = 0;
  for (let i = 0; i < TEMPLATE_PHASES.length; i++) {
    const name = TEMPLATE_PHASES[i];
    if (existing.has(name)) continue;
    const from = new Date(opts.start.getTime() + per * i);
    const to = new Date(i === TEMPLATE_PHASES.length - 1 ? opts.due.getTime() : opts.start.getTime() + per * (i + 1) - dayMs);
    next += 1;
    await tx.workPackage.create({
      data: {
        projectId: opts.projectId,
        code: `WP-${String(next).padStart(4, "0")}`,
        subject: `阶段：${name}`,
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
        summary: `${opts.onlyMissing ? "补齐" : "生成"} ${created} 个阶段（${TEMPLATE_LABEL}）`,
      },
    });
  }

  return created;
}
