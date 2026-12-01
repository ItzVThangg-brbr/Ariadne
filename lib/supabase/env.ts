// Chỉ dùng khóa công khai (anon). TUYỆT ĐỐI không đưa service_role hay khóa AI vào phía web.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
// Supabase đã đổi tên "anon key" thành "publishable key" (sb_publishable_...): chấp nhận cả hai tên biến.
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
