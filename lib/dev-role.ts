import type { Role } from "@/lib/roles";

/**
 * CHỈ ĐỂ XEM THỬ giao diện khi chưa có Supabase: đặt DEV_FAKE_ROLE=member hoặc expert trong .env.local
 * rồi chạy `npm run dev`. Tự tắt hoàn toàn ở production (NODE_ENV === "production"), nên không thể
 * dùng để vượt quyền trên bản triển khai. Khi dùng chế độ này, dữ liệu là dữ liệu giả trong bộ nhớ.
 */
export function getDevFakeRole(): Exclude<Role, "guest"> | null {
  if (process.env.NODE_ENV === "production") return null;
  const value = process.env.DEV_FAKE_ROLE;
  return value === "member" || value === "expert" ? value : null;
}

export const DEV_USER_IDS = {
  member: "00000000-0000-4000-8000-000000000001",
  expert: "00000000-0000-4000-8000-000000000002",
} as const;
