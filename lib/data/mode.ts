import { getDevFakeRole } from "@/lib/dev-role";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * Chế độ dữ liệu giả (trong bộ nhớ): bật khi chưa cấu hình Supabase, hoặc đang xem thử bằng
 * DEV_FAKE_ROLE. Mọi hàm trong lib/data phải rẽ nhánh theo hàm này: giả -> mock store,
 * thật -> Supabase. Dữ liệu giả mất khi khởi động lại server.
 */
export function useMockData(): boolean {
  return !isSupabaseConfigured || getDevFakeRole() !== null;
}
