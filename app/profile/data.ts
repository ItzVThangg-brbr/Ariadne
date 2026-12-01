// Dữ liệu hồ sơ của chính người đang đăng nhập, dùng chung cho trang xem (/profile) và trang sửa (/profile/edit).

import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getActor, getProfileView } from "@/lib/data";

export async function getOwnProfile() {
  const session = await requireRole("member");
  const actor = await getActor();
  if (!actor) redirect("/auth");

  // Hồ sơ thật từ lớp dữ liệu; nếu chưa có (hoặc đọc lỗi) thì dùng thông tin trong phiên.
  let view = null;
  try {
    view = await getProfileView(actor.id);
  } catch (error) {
    console.error("[profile] Không tải được hồ sơ:", error);
  }

  return {
    session,
    actor,
    displayName: view?.displayName ?? session.profile?.display_name ?? "",
    bio: view?.bio ?? session.profile?.bio ?? "",
    avatarUrl: view?.avatarUrl ?? session.profile?.avatar_url ?? "",
    extra: {
      organization: view?.organization ?? "",
      position: view?.position ?? "",
      expertise: view?.expertise ?? "",
      location: view?.location ?? "",
      website: view?.website ?? "",
    },
    wantsExpert: view?.wantsExpert ?? session.profile?.wants_expert ?? false,
  };
}
