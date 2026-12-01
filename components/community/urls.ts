// Dựng đường dẫn /community với trạng thái lưu trên URL (di chỉ, từ khóa, bộ lọc).

export interface CommunityParams {
  /** slug di chỉ, "unknown" hoặc "all"; bỏ trống = chưa chọn. */
  site?: string;
  q?: string;
  category?: string;
  period?: string;
}

export function communityHref(params: CommunityParams): string {
  const sp = new URLSearchParams();
  if (params.site) sp.set("site", params.site);
  if (params.q) sp.set("q", params.q);
  if (params.category) sp.set("category", params.category);
  if (params.period) sp.set("period", params.period);
  const qs = sp.toString();
  return qs ? `/community?${qs}` : "/community";
}
