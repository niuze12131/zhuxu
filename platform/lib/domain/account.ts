import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

const password = z
  .string()
  .min(10, "密码至少 10 位")
  .max(64)
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "密码需同时包含字母与数字");

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "姓名至少 2 个字").max(20),
    email: z.string().trim().toLowerCase().email("邮箱格式不正确"),
    password,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "两次输入的密码不一致", path: ["confirm"] });

export const inviteAcceptSchema = z
  .object({
    name: z.string().trim().min(2, "姓名至少 2 个字").max(20),
    password,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "两次输入的密码不一致", path: ["confirm"] });

export const inviteCreateSchema = z.object({
  email: z.string().trim().toLowerCase().email("邮箱格式不正确"),
  roleCode: z.enum(["pm", "member", "viewer"]),
  days: z.coerce.number().int().min(1).max(30),
});

/** 数据库只存令牌哈希，链接里给明文 */
export function hashToken(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

export function newToken() {
  return randomBytes(24).toString("base64url");
}

export const RESET_TTL_MINUTES = 30;

export const requestResetSchema = z.object({
  email: z.string().trim().toLowerCase().email("邮箱格式不正确"),
});

export const resetAcceptSchema = z
  .object({
    password,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "两次输入的密码不一致", path: ["confirm"] });
