"use server";

// Server Actions của trang hồ sơ. Id người dùng luôn lấy từ phiên ở server.

import { revalidatePath } from "next/cache";
import { requireActor, runAction, type ActionResult } from "@/lib/actions/guard";
import { addLog, deleteMyAccount, updateProfileView } from "@/lib/data";
import { isMock } from "@/lib/data/db";
import { DataError } from "@/lib/data/errors";
import { createClient } from "@/lib/supabase/server";
import { profileSchema } from "@/lib/validators";

/** Cập nhật tên hiển thị và giới thiệu của chính mình (không bao giờ đụng vai trò). */
export async function updateProfileAction(raw: unknown): Promise<ActionResult<{ displayName: string }>> {
  return runAction(async () => {
    const actor = await requireActor("member");
    const parsed = profileSchema.safeParse(raw);
    if (!parsed.success) throw new DataError(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.");

    const profile = await updateProfileView(actor.id, parsed.data, actor);
    await addLog({ action: "profile.update", targetType: "profile", targetId: actor.id }, actor);
    revalidatePath("/profile");
    revalidatePath("/", "layout");
    return { displayName: profile.displayName ?? parsed.data.displayName };
  });
}

/**
 * Xóa tài khoản của chính mình. Cần gõ đúng "XOA" (kiểm tra lại ở server).
 * Chế độ thật: xóa dữ liệu rồi đăng xuất phiên ở server. Chế độ xem thử: chỉ xóa dữ liệu giả.
 */
export async function deleteAccountAction(confirmation: unknown): Promise<ActionResult<{ mock: boolean }>> {
  return runAction(async () => {
    const actor = await requireActor("member");
    if (typeof confirmation !== "string" || confirmation.trim() !== "XOA") {
      throw new DataError('Hãy gõ đúng từ "XOA" để xác nhận.');
    }

    // Ghi nhật ký trước khi xóa (sau khi xóa, người dùng không còn để gắn vào nhật ký).
    await addLog({ action: "account.delete", targetType: "profile", targetId: actor.id }, actor);
    await deleteMyAccount(actor);

    const mock = isMock();
    if (!mock) {
      try {
        const supabase = await createClient();
        await supabase.auth.signOut();
      } catch (error) {
        // Người dùng đã bị xóa nên phiên cũng vô hiệu; chỉ ghi lại để theo dõi.
        console.error("[profile] Đăng xuất sau khi xóa tài khoản:", error);
      }
    }

    revalidatePath("/", "layout");
    return { mock };
  });
}
