import { z } from "zod";

const ymd = /^\d{4}-\d{2}-\d{2}$/;

export const riskCreateSchema = z.object({
  subject: z.string().trim().min(2, "风险描述至少 2 个字").max(80),
  category: z.enum(["tech", "schedule", "supplier", "acceptance", "other"]),
  level: z.enum(["high", "mid", "low"]),
  probability: z.coerce.number().int().min(1).max(5),
  impact: z.coerce.number().int().min(1).max(5),
  response: z.string().trim().max(500).optional(),
  dueDate: z.string().regex(ymd, "截止日期格式为 YYYY-MM-DD").optional().or(z.literal("")),
});

export const vulnCreateSchema = z.object({
  title: z.string().trim().min(2, "漏洞标题至少 2 个字").max(80),
  source: z.string().trim().min(2, "请填写发现来源").max(40),
  asset: z.string().trim().min(1, "请填写资产/系统").max(60),
  type: z.string().trim().min(1, "请填写漏洞类型").max(40),
  level: z.enum(["critical", "high", "mid", "low"]),
  cvss: z.coerce.number().min(0).max(10).optional().or(z.literal("")),
  ownerId: z.coerce.number().int().positive("请选择负责人"),
  foundAt: z.string().regex(ymd, "发现日期格式为 YYYY-MM-DD"),
  dueAt: z.string().regex(ymd, "整改期限格式为 YYYY-MM-DD"),
  description: z.string().trim().min(2, "请填写漏洞描述").max(2000),
  plan: z.string().trim().max(1000).optional(),
});

export const reqbugCreateSchema = z
  .object({
    kind: z.enum(["requirement", "bug"]),
    title: z.string().trim().min(2, "标题至少 2 个字").max(80),
    module: z.string().trim().min(1, "请填写模块").max(40),
    source: z.string().trim().min(1, "请填写来源").max(40),
    priority: z.enum(["high", "mid", "low"]).optional(),
    severity: z.enum(["critical", "high", "mid", "low"]).optional(),
    ownerId: z.coerce.number().int().positive("请选择负责人"),
    expectAt: z.string().regex(ymd).optional().or(z.literal("")),
    description: z.string().trim().max(2000).optional(),
  })
  .refine((v) => (v.kind === "requirement" ? Boolean(v.priority) : Boolean(v.severity)), {
    message: "需求需选择优先级，缺陷需选择严重度",
  });

export const deliverableCreateSchema = z.object({
  title: z.string().trim().min(2, "交付物名称至少 2 个字").max(80),
  kind: z.enum(["document", "hardware", "acceptance"]),
  workPackageId: z.coerce.number().int().positive("请选择关联工作包"),
  ownerId: z.coerce.number().int().positive("请选择负责人"),
  plannedDate: z.string().regex(ymd, "计划日期格式为 YYYY-MM-DD"),
});

/** 台账编号：VUL-01 / REQ-01 / BUG-01 / R-01 */
export function nextCode(prefix: string, existing: string[], width = 2) {
  const nums = existing
    .map((c) => {
      const m = new RegExp(`^${prefix}-(\\d+)$`).exec(c);
      return m ? Number(m[1]) : 0;
    })
    .filter((n) => n > 0);
  const next = (nums.length ? Math.max(...nums) : 0) + 1;
  return `${prefix}-${String(next).padStart(width, "0")}`;
}
