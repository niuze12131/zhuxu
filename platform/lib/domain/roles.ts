/** 全局角色 → 项目内角色 code */
export function projectRoleFor(globalRole: string | null | undefined): "pm" | "member" | "viewer" {
  if (globalRole === "pm") return "pm";
  if (globalRole === "viewer") return "viewer";
  return "member";
}
