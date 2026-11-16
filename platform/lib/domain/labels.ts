export const VULN_STATUS: Record<string, { label: string; badge: string }> = {
  pending: { label: "待确认", badge: "badge-gray" },
  fixing: { label: "整改中", badge: "badge-amber" },
  retest: { label: "待复测", badge: "badge-blue" },
  closed: { label: "已关闭", badge: "badge-green" },
  accepted: { label: "风险接受", badge: "badge-gray" },
};

export const VULN_LEVEL: Record<string, { label: string; badge: string }> = {
  critical: { label: "严重", badge: "badge-red" },
  high: { label: "高", badge: "badge-red" },
  medium: { label: "中", badge: "badge-amber" },
  low: { label: "低", badge: "badge-outline" },
};

export const REQBUG_STATUS: Record<string, { label: string; badge: string }> = {
  pending_review: { label: "待评估", badge: "badge-gray" },
  confirmed: { label: "已确认", badge: "badge-green" },
  developing: { label: "开发中", badge: "badge-blue" },
  released: { label: "已上线", badge: "badge-green" },
  rejected: { label: "已拒绝", badge: "badge-red" },
  pending_confirm: { label: "待确认", badge: "badge-gray" },
  fixing: { label: "修复中", badge: "badge-amber" },
  pending_verify: { label: "待验证", badge: "badge-blue" },
  closed: { label: "已关闭", badge: "badge-green" },
  wont_fix: { label: "不予修复", badge: "badge-gray" },
};

export const RISK_CATEGORY: Record<string, string> = { risk: "风险", issue: "问题" };
export const RISK_LEVEL: Record<string, { label: string; badge: string }> = {
  severe: { label: "严重", badge: "badge-red" },
  high: { label: "高", badge: "badge-amber" },
  mid: { label: "中", badge: "badge-outline" },
};
export const RISK_STATUS: Record<string, { label: string; badge: string }> = {
  watching: { label: "监控中", badge: "badge-blue" },
  mitigated: { label: "已缓解", badge: "badge-green" },
  handling: { label: "处理中", badge: "badge-amber" },
  pending: { label: "待确认", badge: "badge-gray" },
  closed: { label: "已关闭", badge: "badge-green" },
};
