"use server";

// Gửi góp ý từ trang chủ. Công khai (khách cũng gửi được) nên KHÔNG dùng requireActor;
// bù lại phải validate chặt và có ô bẫy chống spam.

import { headers } from "next/headers";
import { addFeedback } from "@/lib/data";
import { runAction, type ActionResult } from "@/lib/actions/guard";
import { DataError } from "@/lib/data/errors";
import { feedbackSchema } from "@/lib/validators";

// Giới hạn tần suất theo IP: tối đa 5 góp ý mỗi giờ.
// TODO(nối thật): bộ đếm trong bộ nhớ chỉ có tác dụng trong một tiến trình; khi triển khai nhiều
// instance cần chuyển sang kho dùng chung (Redis/bảng Supabase) hoặc thêm CAPTCHA.
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const MAX_TRACKED_IPS = 5000;
const hits = new Map<string, number[]>();

async function enforceRateLimit() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) throw new DataError("Bạn gửi quá nhanh, thử lại sau.");
  recent.push(now);
  hits.set(ip, recent);

  // Dọn bớt để Map không phình vô hạn.
  if (hits.size > MAX_TRACKED_IPS) {
    for (const [key, times] of hits) {
      if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(key);
    }
  }
}

export async function submitFeedback(raw: unknown): Promise<ActionResult<void>> {
  return runAction(async () => {
    if (!raw || typeof raw !== "object") throw new DataError("Dữ liệu không hợp lệ.");

    // Ô bẫy "website": người thật không thấy nên không điền. Nếu bị điền thì báo thành công giả, không lưu.
    const trap = (raw as Record<string, unknown>).website;
    if (typeof trap === "string" && trap.length > 0) return;

    const parsed = feedbackSchema.safeParse(raw);
    if (!parsed.success) throw new DataError(parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ.");

    await enforceRateLimit();

    // Giới hạn độ dài đã do feedbackSchema đảm bảo; lớp dữ liệu giữ giới hạn rộng hơn làm lưới an toàn.
    const { name, email, message } = parsed.data;
    await addFeedback({
      name: name || null,
      email: email || null,
      message,
    });
  });
}
