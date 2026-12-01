import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getDevFakeRole } from "@/lib/dev-role";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/env";

const PROTECTED = ["/community", "/profile", "/lab"];

function startsWithPath(pathname: string, base: string) {
  return pathname === base || pathname.startsWith(`${base}/`);
}

// Next 16 đổi tên "middleware" thành "proxy" (chạy trên Node.js runtime).
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED.some((p) => startsWithPath(pathname, p));
  const isAuthPage = pathname === "/auth";

  // Chế độ xem thử (chỉ development, xem lib/dev-role.ts): áp dụng đúng luật theo vai trò giả.
  const fakeRole = getDevFakeRole();
  if (fakeRole) {
    if (isAuthPage) return NextResponse.redirect(new URL("/community", request.url));
    if (startsWithPath(pathname, "/lab") && fakeRole !== "expert") {
      return NextResponse.redirect(new URL("/community", request.url));
    }
    return NextResponse.next();
  }

  // Chưa cấu hình Supabase: coi như khách, vẫn chặn các trang riêng tư.
  if (!isSupabaseConfigured) {
    if (isProtected) return NextResponse.redirect(new URL("/auth", request.url));
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Dùng getUser() (xác thực với Supabase), không dùng getSession() (chỉ đọc cookie).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Chuyển hướng nhưng giữ cookie phiên vừa được làm mới.
  const redirectTo = (path: string) => {
    const res = NextResponse.redirect(new URL(path, request.url));
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };

  if (!user) {
    return isProtected ? redirectTo("/auth") : response;
  }

  if (isAuthPage) return redirectTo("/community");

  if (startsWithPath(pathname, "/lab")) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (profile?.role !== "expert") return redirectTo("/community");
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
