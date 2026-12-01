// Góp ý từ người dùng (khách cũng gửi được). Chỉ dùng ở server.

import { isMock, throwDb } from "@/lib/data/db";
import { DataError } from "@/lib/data/errors";
import { getStore, newId, nowIso } from "@/lib/data/mock/store";
import {
  assertExpert,
  clampLimit,
  decodeCursor,
  encodeCursor,
  isAfterCursor,
} from "@/lib/data/rules";
import type { Actor, FeedbackEntry, Page } from "@/lib/data/types";
import { createClient } from "@/lib/supabase/server";

const PAGE_SIZE = 30;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Công khai: ai cũng gửi được. Cắt độ dài, kiểm tra nội dung tối thiểu. */
export async function addFeedback(input: {
  name?: string | null;
  email?: string | null;
  message: string;
}): Promise<void> {
  const message = (input.message ?? "").trim().slice(0, 2000);
  if (!message) throw new DataError("Vui lòng nhập nội dung góp ý.");
  const name = (input.name ?? "").trim().slice(0, 100) || null;
  const email = (input.email ?? "").trim().slice(0, 200) || null;
  if (email && !EMAIL_RE.test(email)) throw new DataError("Email không hợp lệ.");

  if (isMock()) {
    getStore().feedback.unshift({ id: newId(), name, email, message, createdAt: nowIso() });
    return;
  }
  const supabase = await createClient();
  // khách (anon) không đọc lại được bản ghi, nên không .select() sau khi chèn
  const { error } = await supabase.from("feedback").insert({ name, email, message });
  if (error) throwDb(error, "Gửi góp ý");
}

/** Danh sách góp ý, mới nhất trước (chỉ nhà khảo cổ). */
export async function listFeedback(actor: Actor, cursor?: string): Promise<Page<FeedbackEntry>> {
  assertExpert(actor, "Chỉ nhà khảo cổ mới được xem góp ý.");
  const limit = clampLimit(undefined, PAGE_SIZE);
  const decoded = decodeCursor(cursor);

  if (isMock()) {
    let list = [...getStore().feedback].sort((a, b) => {
      const d = Date.parse(b.createdAt) - Date.parse(a.createdAt);
      return d !== 0 ? d : a.id < b.id ? 1 : -1;
    });
    if (decoded) list = list.filter((f) => isAfterCursor({ time: f.createdAt, id: f.id }, decoded));
    const items = list.slice(0, limit).map((f) => ({ ...f }));
    const last = items[items.length - 1];
    return { items, nextCursor: list.length > limit && last ? encodeCursor(last.createdAt, last.id) : null };
  }

  const supabase = await createClient();
  let query = supabase.from("feedback").select("id, name, email, message, created_at");
  if (decoded) {
    query = query.or(`created_at.lt."${decoded.time}",and(created_at.eq."${decoded.time}",id.lt.${decoded.id})`);
  }
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (error) throwDb(error, "Tải góp ý");
  const rows = data ?? [];
  const pageRows = rows.slice(0, limit);
  const last = pageRows[pageRows.length - 1];
  return {
    items: pageRows.map((r) => ({
      id: r.id as string,
      name: r.name as string | null,
      email: r.email as string | null,
      message: r.message as string,
      createdAt: r.created_at as string,
    })),
    nextCursor: rows.length > limit && last ? encodeCursor(last.created_at as string, last.id as string) : null,
  };
}
