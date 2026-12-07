import { z } from "zod";

export const projectCreateSchema = z
  .object({
    name: z.string().trim().min(2, "项目名称至少 2 个字").max(60),
    client: z.string().trim().min(2, "甲方/客户至少 2 个字").max(60),
    managerId: z.coerce.number().int().positive("请选择项目负责人"),
    pmId: z.coerce.number().int().positive("请指定项目经理"),
    status: z.enum(["planning", "active", "delivered", "paused"]),
    health: z.enum(["normal", "at_risk", "critical"]),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "开始日期格式为 YYYY-MM-DD"),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "计划完成日期格式为 YYYY-MM-DD"),
    templateCode: z.enum(["light", "standard", "full"]).default("standard"),
    warrantyEnd: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "质保到期格式为 YYYY-MM-DD")
      .optional()
      .or(z.literal("")),
  })
  .refine((v) => v.dueDate >= v.startDate, { message: "计划完成日期不能早于开始日期", path: ["dueDate"] })
  .refine((v) => !v.warrantyEnd || v.warrantyEnd >= v.dueDate, { message: "质保到期不能早于计划完成日期", path: ["warrantyEnd"] });

export type ProjectCreateInput = z.infer<typeof projectCreateSchema>;
