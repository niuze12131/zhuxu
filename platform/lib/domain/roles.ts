export type GlobalRole = "pm" | "member" | "viewer";

/** 全局角色 → 项目内角色 code */
export function projectRoleFor(globalRole: string | null | undefined): "pm" | "member" | "viewer" {
  if (globalRole === "pm") return "pm";
  if (globalRole === "viewer") return "viewer";
  return "member";
}

export const GLOBAL_ROLE_LABEL: Record<GlobalRole, string> = {
  pm: "项目经理",
  member: "成员",
  viewer: "只读观察者",
};
