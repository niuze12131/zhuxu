import { z } from "zod";

export const wpCreateSchema = z
  .object({
    subject: z.string().trim().min(2, "标题至少 2 个字").max(80),
    note: z.string().trim().max(500, "备注最多 500 字").optional(),
    typeCode: z.enum(["phase", "task", "milestone"]),
    statusCode: z.enum(["not_started", "in_progress", "blocked", "done"]),
    priorityCode: z.enum(["high", "mid", "low"]).optional(),
    assigneeId: z.coerce.number().int().positive().optional().or(z.literal("0")),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "开始日期格式为 YYYY-MM-DD"),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "截止日期格式为 YYYY-MM-DD"),
    estimatedHours: z.coerce.number().min(0).max(9999).optional().or(z.literal("")),
    parentId: z.coerce.number().int().min(0).default(0),
  })
  .refine((v) => v.dueDate >= v.startDate, { message: "截止日期不能早于开始日期", path: ["dueDate"] });

/** 工作包编号：WP-<四位序号>，按年度内最大值 +1（跨项目共用编号空间） */
export function formatWpCode(seq: number) {
  return `WP-${String(seq).padStart(4, "0")}`;
}

export function parseWpCode(code: string): number | null {
  // 历史数据里有未补零的编号（如 WP-903），解析要兼容
  const m = /^WP-(\d{1,6})$/.exec(code);
  return m ? Number(m[1]) : null;
}

/** 从一组编号里取最大序号（解析失败的忽略） */
export function maxWpSeq(codes: string[]): number {
  return codes.reduce((max, c) => {
    const n = parseWpCode(c);
    return n === null ? max : Math.max(max, n);
  }, 0);
}
