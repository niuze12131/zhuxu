import { z } from "zod";

export const projectEditSchema = z
  .object({
    name: z.string().trim().min(2, "项目名称至少 2 个字").max(60),
    client: z.string().trim().min(2, "甲方/客户至少 2 个字").max(60),
    status: z.enum(["planning", "active", "delivered", "paused"]),
    health: z.enum(["normal", "at_risk", "critical"]),
    visibility: z.enum(["members", "org"]).default("members"),
    managerId: z.coerce.number().int().positive("请选择项目负责人"),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "开始日期格式为 YYYY-MM-DD"),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "计划完成日期格式为 YYYY-MM-DD"),
    warrantyStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
    warrantyEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
    warrantySla: z.string().trim().max(40).optional(),
  })
  .refine((v) => v.dueDate >= v.startDate, { message: "计划完成日期不能早于开始日期", path: ["dueDate"] })
  .refine((v) => !v.warrantyEnd || v.warrantyEnd >= v.startDate, { message: "质保到期不能早于项目开始日期", path: ["warrantyEnd"] })
  .refine(
    (v) => !v.warrantyStart || !v.warrantyEnd || v.warrantyEnd >= v.warrantyStart,
    { message: "质保到期不能早于质保开始", path: ["warrantyEnd"] },
  );
