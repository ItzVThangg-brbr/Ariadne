import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { hasRole, parseRole, type Role } from "@/lib/roles";
import { DEV_USER_IDS, getDevFakeRole } from "@/lib/dev-role";

export interface Profile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  role: Role;
  wants_expert: boolean;
}

export interface Session {
  email: string | null;
  role: Role;
  profile: Profile | null;
}

const GUEST: Session = { email: null, role: "guest", profile: null };

/** Lấy người dùng + vai trò hiện tại từ phiên Supabase (đọc vai trò từ bảng `profiles`). */
export const getSession = cache(async (): Promise<Session> => {
  // Trang phụ thuộc phiên đăng nhập phải luôn render động, kể cả khi chưa cấu hình Supabase.
  await cookies();

  // Chế độ xem thử (chỉ development): đóng vai thành viên/nhà khảo cổ mà không cần Supabase.
  const fake = getDevFakeRole();
  if (fake) {
    return {
      email: `${fake}@dev.local`,
      role: fake,
      profile: {
        id: DEV_USER_IDS[fake],
        display_name: fake === "expert" ? "Nhà khảo cổ (xem thử)" : "Thành viên (xem thử)",
        avatar_url: null,
        bio: null,
        role: fake,
        wants_expert: false,
      },
    };
  }

  if (!isSupabaseConfigured) return GUEST;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return GUEST;

  const { data } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url, bio, role, wants_expert")
    .eq("id", user.id)
    .maybeSingle();

  const profile: Profile | null = data ? { ...data, role: parseRole(data.role) } : null;
  return { email: user.email ?? null, role: profile?.role ?? "member", profile };
});

/**
 * Chặn trang phía server (lớp bảo vệ thứ hai, ngoài middleware).
 * Khách -> /auth; thành viên vào khu khảo cổ -> /community.
 */
export async function requireRole(min: Exclude<Role, "guest">): Promise<Session> {
  const session = await getSession();
  if (session.role === "guest") redirect("/auth");
  if (!hasRole(session.role, min)) redirect("/community");
  return session;
}
