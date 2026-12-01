import { getSession } from "@/lib/auth";
import type { Actor } from "@/lib/data/types";

/** Người dùng hiện tại ở server (null nếu là khách). Vai trò đọc từ bảng profiles, không tin client. */
export async function getActor(): Promise<Actor | null> {
  const session = await getSession();
  if (session.role === "guest" || !session.profile) return null;
  return {
    id: session.profile.id,
    name: session.profile.display_name?.trim() || session.email?.split("@")[0] || "Ẩn danh",
    role: session.role,
  };
}
