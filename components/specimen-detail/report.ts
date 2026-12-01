"use client";

import { toast } from "sonner";
import { reportAction } from "@/lib/actions/engagement";

/** Chọn "Lý do khác" thì bắt buộc ghi chú (ReasonDialog chỉ có requireNote tĩnh nên kiểm tra thêm ở đây). */
export const OTHER_REASON = "Lý do khác";

/**
 * Gửi báo cáo và báo kết quả bằng toast. Ném lỗi khi thất bại để hộp thoại giữ mở cho người dùng thử lại.
 */
export async function submitReport(input: {
  targetType: "specimen" | "comment";
  targetId: string;
  reason: string;
  note: string;
}): Promise<void> {
  if (input.reason === OTHER_REASON && input.note.trim().length < 3) {
    const message = "Hãy ghi rõ lý do khác trong ô ghi chú (ít nhất 3 ký tự).";
    toast.error(message);
    throw new Error(message);
  }
  const res = await reportAction({ ...input, note: input.note.trim() || null });
  if (!res.ok) {
    toast.error(res.error);
    throw new Error(res.error);
  }
  toast.success("Đã gửi báo cáo. Cảm ơn bạn đã giúp cộng đồng!");
}
