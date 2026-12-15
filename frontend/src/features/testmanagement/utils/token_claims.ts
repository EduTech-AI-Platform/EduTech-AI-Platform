/** Claim trong access token mà giao diện cần: người dùng và department chính (departmentId). Không kiểm tra chữ ký: server vẫn quyết định quyền. */
export interface TokenClaims {
  userId?: number;
  departmentId?: number;
}

const toNumber = (value: unknown) => {
  const number = typeof value === "string" || typeof value === "number" ? Number(value) : Number.NaN;
  return Number.isFinite(number) ? number : undefined;
};

export function tokenClaims(token?: string | null): TokenClaims {
  const payload = token?.split(".")[1];
  if (!payload) return {};
  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(payload.length / 4) * 4, "="));
    const claims = JSON.parse(json) as Record<string, unknown>;
    return { userId: toNumber(claims.uid), departmentId: toNumber(claims.departmentId) };
  } catch {
    return {};
  }
}
