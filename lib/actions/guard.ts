import { getActor } from "@/lib/data/actor";
import { DataError } from "@/lib/data/errors";
import type { Actor } from "@/lib/data/types";
import { hasRole } from "@/lib/roles";

/** Kết quả chuẩn của mọi Server Action: giao diện chỉ cần đọc `ok` và `error`. */
export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: string };

/**
 * Xác thực + kiểm tra vai trò ở server. LUÔN gọi ở đầu mỗi Server Action; không bao giờ tin
 * vai trò hay id do client gửi lên.
 */
export async function requireActor(min: "member" | "expert" = "member"): Promise<Actor> {
  const actor = await getActor();
  if (!actor) throw new DataError("Bạn cần đăng nhập để thực hiện thao tác này.");
  if (!hasRole(actor.role, min)) throw new DataError("Bạn không có quyền thực hiện thao tác này.");
  return actor;
}

/**
 * Bọc phần xử lý của Server Action: DataError hiện nguyên thông điệp, lỗi khác chỉ hiện thông báo chung.
 * KHÔNG gọi redirect() bên trong (redirect ném lỗi đặc biệt sẽ bị nuốt); hãy chuyển trang ở client
 * sau khi nhận ok, hoặc gọi redirect() bên ngoài runAction.
 */
export async function runAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    if (error instanceof DataError) return { ok: false, error: error.message };
    console.error("[server action]", error);
    return { ok: false, error: "Có lỗi xảy ra, vui lòng thử lại." };
  }
}
