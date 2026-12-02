import type { Prisma } from "@prisma/client";

/**
 * 项目编号规则：PRJ-<四位年份>-<三位序号>
 * 序号按「同年度已有最大值 + 1」生成，不跨年复用。
 * 例：2026 年已有 PRJ-2026-031 → 下一个是 PRJ-2026-032。
 */
export const PROJECT_CODE_PREFIX = "PRJ";

export function formatProjectCode(year: number, seq: number) {
  return `${PROJECT_CODE_PREFIX}-${year}-${String(seq).padStart(3, "0")}`;
}

export function parseProjectCode(code: string): { year: number; seq: number } | null {
  const m = /^PRJ-(\d{4})-(\d{3,4})$/.exec(code);
  if (!m) return null;
  return { year: Number(m[1]), seq: Number(m[2]) };
}

/** 在给定事务里读取该年度最大序号并 +1（SQLite 写事务串行，配合唯一约束兜底） */
export async function nextProjectCode(tx: Prisma.TransactionClient, year = new Date().getFullYear()) {
  const prefix = `${PROJECT_CODE_PREFIX}-${year}-`;
  const last = await tx.project.findFirst({
    where: { code: { startsWith: prefix } },
    orderBy: { code: "desc" },
    select: { code: true },
  });

  const seq = last ? (parseProjectCode(last.code)?.seq ?? 0) + 1 : 1;
  if (seq > 9999) throw new Error("该年度项目编号已用尽");
  return formatProjectCode(year, seq);
}
