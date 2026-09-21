// 权限码判定, 与后端 User.has_permission 同语义: "*" 通配全部。
export const ALL_PERMISSIONS = "*";

export const PERM = {
  userRead: "user:read",
  userWrite: "user:write",
  roleRead: "role:read",
  roleWrite: "role:write",
} as const;

export function hasPermission(codes: readonly string[] | undefined, code: string): boolean {
  if (!codes) {
    return false;
  }
  return codes.includes(ALL_PERMISSIONS) || codes.includes(code);
}
