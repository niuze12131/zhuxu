/**
 * 04 · 权限矩阵（37 行 × 3 角色）
 * y = 允许；own = 仅本人负责/上传/主持；draft = 仅生成草稿；n = 禁止
 * 服务端唯一判定出口：can(); 页面显隐只是提示。
 *
 * 实现口径（2026-12 定案，取代 docs/04 原设计的分层矩阵）：
 *   1. 项目管理是「两档」模型 —— 项目经理与成员在一个项目内同权（member 列 == pm 列），
 *      只读观察者只读。原因：本项目是单组织小团队协作，分层带来的是日常摩擦而非治理收益；
 *      该口径已由 E2E 固化（成员可编辑他人工作包、可关闭漏洞/需求、可提交他人交付物）。
 *   2. 唯一例外：`project.purge`（彻底删除项目，不可恢复且级联清除全部数据）
 *      仅项目经理可执行 —— 这是不可逆的治理动作，不应与日常执行同权。
 * 若将来要回到 docs/04 的完整分层，改这里即可，但必须同步改 E2E 与文案，不要只改一半。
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
  | "vuln.close" | "admin.manage" | "audit.view" | "reqbug.manage" | "reqbug.close"
  | "project.purge";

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
  // 唯一不对成员开放的项目级动作：彻底删除不可恢复，且级联清空全部数据
  "project.purge": ["y", "n", "n"],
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
