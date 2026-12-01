import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** Nhận mã từ Google OAuth / link email xác nhận / link đặt lại mật khẩu, đổi lấy phiên đăng nhập. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  // Chỉ cho phép đường dẫn nội bộ để tránh chuyển hướng ra ngoài.
  const rawNext = searchParams.get("next") ?? "/community";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/community";

  if (code && isSupabaseConfigured) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }
  return NextResponse.redirect(`${origin}/auth`);
}
