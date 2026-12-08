/**
 * 04 · 权限矩阵（36 行 × 3 角色）
 * y = 允许；own = 仅本人负责/上传/主持；draft = 仅生成草稿；n = 禁止
 * 服务端唯一判定出口：can(); 页面显隐只是提示。
 *
 * 实现约定（2026-12 调整）：项目经理与成员在一个项目内拥有相同权限，
 * 因此 member 列与 pm 列保持一致；只读观察者仍只读。
 */
export type RoleCode = "pm" | "member" | "viewer";
export type Level = "y" | "own" | "draft" | "n";
export type Action =
  | "project.view" | "wp.create" | "wp.edit" | "wp.delete" | "wp.changeStatus" | "wp.assign"
  | "wp.changeDates" | "wp.viewEstimate" | "comment.view" | "comment.create" | "member.manage"
  | "doc.manage" | "meeting.manage" | "risk.manage" | "project.editInfo" | "project.archive"
  | "project.export" | "portfolio.view" | "reminder.view" | "reminder.handle" | "warranty.view"
  | "warranty.edit" | "warranty.ticket" | "warranty.export" | "baseline.manage" | "weekly.generate"
  | "deliverable.submit" | "acceptance.record" | "forum.post" | "forum.manage" | "vuln.manage"
  | "vuln.close" | "admin.manage" | "audit.view" | "reqbug.manage" | "reqbug.close";

export const MATRIX: Record<Action, [Level, Level, Level]> = {
  "project.view": ["y", "y", "y"],
  "wp.create": ["y", "y", "n"],
  "wp.edit": ["y", "y", "n"],
  "wp.delete": ["y", "y", "n"],
  "wp.changeStatus": ["y", "y", "n"],
  "wp.assign": ["y", "y", "n"],
  "wp.changeDates": ["y", "y", "n"],
  "wp.viewEstimate": ["y", "y", "y"],
  "comment.view": ["y", "y", "y"],
  "comment.create": ["y", "y", "n"],
  "member.manage": ["y", "y", "n"],
  "doc.manage": ["y", "y", "n"],
  "meeting.manage": ["y", "y", "n"],
  "risk.manage": ["y", "y", "n"],
  "project.editInfo": ["y", "y", "n"],
  "project.archive": ["y", "y", "n"],
  "project.export": ["y", "y", "n"],
  "portfolio.view": ["y", "y", "y"],
  "reminder.view": ["y", "y", "y"],
  "reminder.handle": ["y", "y", "own"],
  "warranty.view": ["y", "y", "y"],
  "warranty.edit": ["y", "y", "n"],
  "warranty.ticket": ["y", "y", "n"],
  "warranty.export": ["y", "y", "n"],
  "baseline.manage": ["y", "y", "n"],
  "weekly.generate": ["y", "y", "n"],
  "deliverable.submit": ["y", "y", "n"],
  "acceptance.record": ["y", "y", "n"],
  "forum.post": ["y", "y", "n"],
  "forum.manage": ["y", "y", "n"],
  "vuln.manage": ["y", "y", "n"],
  "vuln.close": ["y", "y", "n"],
  "admin.manage": ["n", "n", "n"], // 平台设置只认 isAdmin，与项目角色正交
  "audit.view": ["n", "n", "n"], // 同上
  "reqbug.manage": ["y", "y", "n"],
  "reqbug.close": ["y", "y", "n"],
};

export type Ctx = { isOwner?: boolean; isAdmin?: boolean };

export function can(role: RoleCode, action: Action, ctx: Ctx = {}): boolean {
  if (ctx.isAdmin && (action === "admin.manage" || action === "audit.view")) return true;
  const level = MATRIX[action][role === "pm" ? 0 : role === "member" ? 1 : 2];
  if (level === "y") return true;
  if (level === "own") return Boolean(ctx.isOwner);
  return level === "draft" && role === "member";
}

/** 供 E2E 断言：矩阵覆盖率 */
export const MATRIX_SIZE = Object.keys(MATRIX).length;
