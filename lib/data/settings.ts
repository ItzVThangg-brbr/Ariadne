// Cài đặt hệ thống (một bản ghi duy nhất). Chỉ dùng ở server.

import { DEFAULT_AI_PROMPTS } from "@/lib/ai-prompts";
import { isMock, throwDb } from "@/lib/data/db";
import { getActor } from "@/lib/data/actor";
import { DataError } from "@/lib/data/errors";
import { getStore } from "@/lib/data/mock/store";
import { assertExpert } from "@/lib/data/rules";
import type { Actor, AppSettings } from "@/lib/data/types";
import { createClient } from "@/lib/supabase/server";

const DEFAULTS: Omit<AppSettings, "aiPrompts"> = {
  humidityMin: 40,
  humidityMax: 70,
  tempMin: 15,
  tempMax: 30,
  staleSeconds: 15,
  chatDailyLimit: 30,
};

/** Gộp prompt đã lưu với mặc định: khóa thiếu hoặc rỗng thì lấy mặc định. */
function mergePrompts(saved: unknown): Record<string, string> {
  const out: Record<string, string> = { ...DEFAULT_AI_PROMPTS };
  if (saved && typeof saved === "object") {
    for (const [key, value] of Object.entries(saved as Record<string, unknown>)) {
      if (typeof value === "string" && value.trim()) out[key] = value;
    }
  }
  return out;
}

function numberOr(value: unknown, fallback: number): number {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : fallback;
}

interface SettingsRow {
  humidity_min: number | string;
  humidity_max: number | string;
  temp_min: number | string;
  temp_max: number | string;
  stale_seconds: number;
  chat_daily_limit: number;
  ai_prompts: Record<string, unknown> | null;
}

function rowToSettings(row: SettingsRow): AppSettings {
  return {
    humidityMin: numberOr(row.humidity_min, DEFAULTS.humidityMin),
    humidityMax: numberOr(row.humidity_max, DEFAULTS.humidityMax),
    tempMin: numberOr(row.temp_min, DEFAULTS.tempMin),
    tempMax: numberOr(row.temp_max, DEFAULTS.tempMax),
    staleSeconds: numberOr(row.stale_seconds, DEFAULTS.staleSeconds),
    chatDailyLimit: numberOr(row.chat_daily_limit, DEFAULTS.chatDailyLimit),
    aiPrompts: mergePrompts(row.ai_prompts),
  };
}

function defaultSettings(): AppSettings {
  return { ...DEFAULTS, aiPrompts: { ...DEFAULT_AI_PROMPTS } };
}

/** Đọc cài đặt; chưa có bản ghi hoặc lỗi đọc thì trả mặc định (không làm hỏng trang). */
export async function getSettings(): Promise<AppSettings> {
  if (isMock()) {
    const s = getStore().settings;
    return { ...s, aiPrompts: mergePrompts(s.aiPrompts) };
  }
  try {
    const supabase = await createClient();
    const actor = await getActor();
    if (actor?.role === "expert") {
      // chỉ nhà khảo cổ đọc được bảng gốc (có prompt AI tùy chỉnh)
      const { data, error } = await supabase
        .from("settings")
        .select("humidity_min, humidity_max, temp_min, temp_max, stale_seconds, chat_daily_limit, ai_prompts")
        .eq("id", 1)
        .maybeSingle();
      if (error) {
        console.error("[data] Đọc cài đặt:", error);
        return defaultSettings();
      }
      return data ? rowToSettings(data as unknown as SettingsRow) : defaultSettings();
    }
    // Người khác chỉ nhận phần an toàn (ngưỡng, hạn mức) qua hàm SQL; prompt luôn là mặc định.
    const { data, error } = await supabase.rpc("get_public_settings");
    if (error) {
      console.error("[data] Đọc cài đặt công khai:", error);
      return defaultSettings();
    }
    const row = Array.isArray(data) ? data[0] : data;
    return row ? rowToSettings({ ...(row as Omit<SettingsRow, "ai_prompts">), ai_prompts: null }) : defaultSettings();
  } catch (err) {
    console.error("[data] Đọc cài đặt:", err);
    return defaultSettings();
  }
}

function validate(next: AppSettings): void {
  const nums: [number, string][] = [
    [next.humidityMin, "Độ ẩm"],
    [next.humidityMax, "Độ ẩm"],
    [next.tempMin, "Nhiệt độ"],
    [next.tempMax, "Nhiệt độ"],
  ];
  for (const [n, label] of nums) {
    if (!Number.isFinite(n)) throw new DataError(`${label} không hợp lệ.`);
  }
  if (next.humidityMin < 0 || next.humidityMax > 100) throw new DataError("Độ ẩm phải nằm trong khoảng 0 đến 100 %.");
  if (next.humidityMin >= next.humidityMax) throw new DataError("Độ ẩm tối thiểu phải nhỏ hơn tối đa.");
  if (next.tempMin < -50 || next.tempMax > 100) throw new DataError("Nhiệt độ phải nằm trong khoảng -50 đến 100 °C.");
  if (next.tempMin >= next.tempMax) throw new DataError("Nhiệt độ tối thiểu phải nhỏ hơn tối đa.");
  if (!Number.isInteger(next.staleSeconds) || next.staleSeconds < 1 || next.staleSeconds > 3600) {
    throw new DataError("Số giây coi là mất kết nối phải là số nguyên từ 1 đến 3600.");
  }
  if (!Number.isInteger(next.chatDailyLimit) || next.chatDailyLimit < 0 || next.chatDailyLimit > 1000) {
    throw new DataError("Giới hạn tin nhắn mỗi ngày phải là số nguyên từ 0 đến 1000.");
  }
}

/** Lưu cài đặt (chỉ nhà khảo cổ). Chỉ các trường có trong patch bị đổi; prompt được gộp theo khóa. */
export async function saveSettings(patch: Partial<AppSettings>, actor: Actor): Promise<AppSettings> {
  assertExpert(actor, "Chỉ nhà khảo cổ mới được đổi cài đặt.");
  const current = await getSettings();

  const prompts = { ...current.aiPrompts };
  if (patch.aiPrompts) {
    for (const [key, value] of Object.entries(patch.aiPrompts)) {
      if (!(key in DEFAULT_AI_PROMPTS)) continue; // chỉ nhận các loại prompt đã biết
      const text = String(value ?? "").trim();
      if (text.length > 4000) throw new DataError("Mỗi prompt tối đa 4000 ký tự.");
      // để trống nghĩa là quay về mặc định
      prompts[key] = text || DEFAULT_AI_PROMPTS[key];
    }
  }

  const next: AppSettings = {
    humidityMin: patch.humidityMin ?? current.humidityMin,
    humidityMax: patch.humidityMax ?? current.humidityMax,
    tempMin: patch.tempMin ?? current.tempMin,
    tempMax: patch.tempMax ?? current.tempMax,
    staleSeconds: patch.staleSeconds ?? current.staleSeconds,
    chatDailyLimit: patch.chatDailyLimit ?? current.chatDailyLimit,
    aiPrompts: prompts,
  };
  validate(next);

  if (isMock()) {
    getStore().settings = { ...next, aiPrompts: { ...next.aiPrompts } };
    return { ...next, aiPrompts: { ...next.aiPrompts } };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("settings").upsert({
    id: 1,
    humidity_min: next.humidityMin,
    humidity_max: next.humidityMax,
    temp_min: next.tempMin,
    temp_max: next.tempMax,
    stale_seconds: next.staleSeconds,
    chat_daily_limit: next.chatDailyLimit,
    // Chỉ lưu prompt đã chỉnh khác mặc định: sửa mặc định trong lib/ai-prompts.ts sau này vẫn có hiệu lực
    // với prompt chưa chỉnh, và tổng dung lượng không chạm giới hạn của cột.
    ai_prompts: Object.fromEntries(
      Object.entries(next.aiPrompts).filter(([key, text]) => text.trim() && text !== DEFAULT_AI_PROMPTS[key]),
    ),
  });
  if (error) throwDb(error, "Lưu cài đặt");
  return next;
}
