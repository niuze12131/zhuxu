import { z } from "zod";

export const wpCreateSchema = z
  .object({
    subject: z.string().trim().min(2, "标题至少 2 个字").max(80),
    description: z.string().trim().max(2000).optional(),
    typeCode: z.enum(["phase", "task", "milestone"]),
    statusCode: z.enum(["not_started", "in_progress", "blocked", "done"]),
    priorityCode: z.enum(["high", "mid", "low"]).optional(),
    assigneeId: z.coerce.number().int().positive().optional().or(z.literal("0")),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "开始日期格式为 YYYY-MM-DD"),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "截止日期格式为 YYYY-MM-DD"),
    estimatedHours: z.coerce.number().min(0).max(9999).optional().or(z.literal("")),
  })
  .refine((v) => v.dueDate >= v.startDate, { message: "截止日期不能早于开始日期", path: ["dueDate"] });

/** 工作包编号：WP-<四位序号>，按年度内最大值 +1（跨项目共用编号空间） */
export function formatWpCode(seq: number) {
  return `WP-${String(seq).padStart(4, "0")}`;
}

export function parseWpCode(code: string): number | null {
  const m = /^WP-(\d{4,5})$/.exec(code);
  return m ? Number(m[1]) : null;
}
