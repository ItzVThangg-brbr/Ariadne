// Nhật ký hoạt động. addLog KHÔNG BAO GIỜ ném lỗi (ghi nhật ký hỏng không được làm hỏng tính năng chính).
// Chỉ dùng ở server.

import { getActor } from "@/lib/data/actor";
import { isMock, safeLike, throwDb } from "@/lib/data/db";
import { DataError } from "@/lib/data/errors";
import { getStore, newId, nowIso } from "@/lib/data/mock/store";
import {
  assertExpert,
  clampLimit,
  decodeCursor,
  encodeCursor,
  isAfterCursor,
  parseBoundary,
  startOfVnDayIso,
  UUID_RE,
} from "@/lib/data/rules";
import type { Actor, LogEntry, Page } from "@/lib/data/types";
import { normalize } from "@/lib/text";
import { createClient } from "@/lib/supabase/server";

const MAX_MOCK_LOGS = 500;
const MAX_META_CHARS = 4000;

/** Chuẩn hóa meta: phải serialize được và không quá lớn. */
function safeMeta(meta: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!meta) return {};
  try {
    const text = JSON.stringify(meta);
    if (text.length > MAX_META_CHARS) return { truncated: true };
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** Ghi một dòng nhật ký. Nuốt mọi lỗi (chỉ console.error). */
export async function addLog(
  entry: { action: string; targetType?: string | null; targetId?: string | null; meta?: Record<string, unknown> },
  actor: Actor | null,
): Promise<void> {
  try {
    const action = (entry.action ?? "").trim().slice(0, 100);
    if (!action) return;
    const targetType = entry.targetType ? String(entry.targetType).slice(0, 50) : null;
    const targetId = entry.targetId ? String(entry.targetId).slice(0, 100) : null;
    const meta = safeMeta(entry.meta);

    if (isMock()) {
      const store = getStore();
      store.logs.unshift({
        id: newId(),
        actorId: actor?.id ?? null,
        actorName: actor?.name ?? null,
        action,
        targetType,
        targetId,
        meta,
        createdAt: nowIso(),
      });
      if (store.logs.length > MAX_MOCK_LOGS) store.logs.length = MAX_MOCK_LOGS;
      return;
    }

    const supabase = await createClient();
    const { error } = await supabase.from("activity_logs").insert({
      actor_id: actor?.id ?? null,
      actor_name: actor?.name ?? null,
      action,
      target_type: targetType,
      target_id: targetId,
      meta,
    });
    if (error) console.error("[data] Ghi nhật ký thất bại:", error);
  } catch (err) {
    console.error("[data] Ghi nhật ký thất bại:", err);
  }
}

interface LogRow {
  id: string;
  actor_id: string | null;
  actor_name: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  meta: Record<string, unknown> | null;
  created_at: string;
}

/** Nhật ký, mới nhất trước (chỉ nhà khảo cổ). Mặc định 30 dòng mỗi trang. */
export async function listLogs(
  actor: Actor,
  params: { action?: string; actorQuery?: string; from?: string; to?: string; cursor?: string; limit?: number },
): Promise<Page<LogEntry>> {
  assertExpert(actor, "Chỉ nhà khảo cổ mới được xem nhật ký.");
  const limit = clampLimit(params.limit, 30, 100);
  const cursor = decodeCursor(params.cursor);
  const from = parseBoundary(params.from, false);
  const to = parseBoundary(params.to, true);
  const actorQuery = (params.actorQuery ?? "").trim();

  if (isMock()) {
    let list = [...getStore().logs];
    if (params.action) list = list.filter((l) => l.action === params.action);
    if (actorQuery) {
      const q = normalize(actorQuery);
      list = list.filter((l) => l.actorId === actorQuery || normalize(l.actorName ?? "").includes(q));
    }
    if (from) list = list.filter((l) => Date.parse(l.createdAt) >= Date.parse(from));
    if (to) list = list.filter((l) => Date.parse(l.createdAt) <= Date.parse(to));
    list.sort((a, b) => {
      const d = Date.parse(b.createdAt) - Date.parse(a.createdAt);
      return d !== 0 ? d : a.id < b.id ? 1 : -1;
    });
    if (cursor) list = list.filter((l) => isAfterCursor({ time: l.createdAt, id: l.id }, cursor));
    const items = list.slice(0, limit).map((l) => ({ ...l, meta: { ...l.meta } }));
    const last = items[items.length - 1];
    return { items, nextCursor: list.length > limit && last ? encodeCursor(last.createdAt, last.id) : null };
  }

  const supabase = await createClient();
  let query = supabase
    .from("activity_logs")
    .select("id, actor_id, actor_name, action, target_type, target_id, meta, created_at");
  if (params.action) query = query.eq("action", params.action);
  if (actorQuery) {
    if (UUID_RE.test(actorQuery)) query = query.eq("actor_id", actorQuery);
    else {
      const like = safeLike(actorQuery);
      if (like) query = query.ilike("actor_name", `%${like}%`);
    }
  }
  if (from) query = query.gte("created_at", from);
  if (to) query = query.lte("created_at", to);
  if (cursor) {
    query = query.or(`created_at.lt."${cursor.time}",and(created_at.eq."${cursor.time}",id.lt.${cursor.id})`);
  }
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (error) throwDb(error, "Tải nhật ký");
  const rows = (data ?? []) as unknown as LogRow[];
  const pageRows = rows.slice(0, limit);
  const last = pageRows[pageRows.length - 1];
  return {
    items: pageRows.map((r) => ({
      id: r.id,
      actorId: r.actor_id,
      actorName: r.actor_name,
      action: r.action,
      targetType: r.target_type,
      targetId: r.target_id,
      meta: r.meta ?? {},
      createdAt: r.created_at,
    })),
    nextCursor: rows.length > limit && last ? encodeCursor(last.created_at, last.id) : null,
  };
}

export type ChatQuotaResult =
  | { ok: true; used: number; id: string }
  | { ok: false; reason: "user" | "global" | "rate"; used: number };

/**
 * Giữ chỗ một lượt chatbot trước khi gọi Gemini (đếm + ghi nhật ký nguyên tử, chống gọi song song).
 * Chế độ giả: chạy tuần tự trong một tiến trình nên không có khoảng hở giữa đếm và ghi.
 */
export async function reserveChatQuota(
  params: { limit: number; globalLimit: number; perMinute: number; targetId: string; mock: boolean },
  actor: Actor,
): Promise<ChatQuotaResult> {
  if (isMock()) {
    const store = getStore();
    const start = Date.parse(startOfVnDayIso());
    const mine = store.logs.filter((l) => l.actorId === actor.id && l.action === "chat.message");
    const used = mine.filter((l) => Date.parse(l.createdAt) >= start).length;
    if (used >= params.limit) return { ok: false, reason: "user", used };
    const minuteAgo = Date.now() - 60_000;
    if (mine.filter((l) => Date.parse(l.createdAt) >= minuteAgo).length >= params.perMinute) {
      return { ok: false, reason: "rate", used };
    }
    const global = store.logs.filter((l) => l.action === "chat.message" && Date.parse(l.createdAt) >= start).length;
    if (global >= params.globalLimit) return { ok: false, reason: "global", used };
    const id = newId();
    store.logs.unshift({
      id,
      actorId: actor.id,
      actorName: actor.name,
      action: "chat.message",
      targetType: "specimen",
      targetId: params.targetId.slice(0, 100),
      meta: { mock: params.mock },
      createdAt: nowIso(),
    });
    if (store.logs.length > MAX_MOCK_LOGS) store.logs.length = MAX_MOCK_LOGS;
    return { ok: true, used: used + 1, id };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reserve_chat_quota", {
    p_limit: params.limit,
    p_global_limit: params.globalLimit,
    p_per_minute: params.perMinute,
    p_target_id: params.targetId,
    p_mock: params.mock,
  });
  if (error) throwDb(error, "Giữ lượt chatbot");
  const r = (data ?? {}) as { ok?: boolean; reason?: "user" | "global" | "rate"; used?: number; id?: string };
  if (r.ok && r.id) return { ok: true, used: r.used ?? 0, id: r.id };
  return { ok: false, reason: r.reason ?? "user", used: r.used ?? 0 };
}

/** Hoàn lại lượt đã giữ khi không trả lời được. Nuốt lỗi. */
export async function releaseChatQuota(id: string, actor: Actor): Promise<void> {
  try {
    if (isMock()) {
      const logs = getStore().logs;
      const i = logs.findIndex((l) => l.id === id && l.actorId === actor.id);
      if (i >= 0) logs.splice(i, 1);
      return;
    }
    const supabase = await createClient();
    const { error } = await supabase.rpc("release_chat_quota", { p_id: id });
    if (error) console.error("[data] Hoàn lượt chatbot thất bại:", error);
  } catch (err) {
    console.error("[data] Hoàn lượt chatbot thất bại:", err);
  }
}

/**
 * Số lần một người đã làm hành động trong hôm nay (giờ Việt Nam UTC+7), dùng cho hạn mức chatbot.
 * Chế độ thật: chỉ đếm được cho chính người đang đăng nhập (hàm SQL count_my_actions_today).
 */
export async function countActionsToday(actorId: string, action: string): Promise<number> {
  if (isMock()) {
    const start = Date.parse(startOfVnDayIso());
    return getStore().logs.filter(
      (l) => l.actorId === actorId && l.action === action && Date.parse(l.createdAt) >= start,
    ).length;
  }
  const current = await getActor();
  if (!current || current.id !== actorId) throw new DataError("Bạn không có quyền xem thống kê này.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("count_my_actions_today", { p_action: action });
  if (error) throwDb(error, "Đếm hành động trong ngày");
  return typeof data === "number" ? data : 0;
}
