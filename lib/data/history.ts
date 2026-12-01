// Lịch sử nhiệt độ, độ ẩm (bảng sensor_readings, xem supabase/sql/50-history-library.sql). Chỉ dùng ở server.

import { isMock, throwDb } from "@/lib/data/db";
import { DataError } from "@/lib/data/errors";
import { createClient } from "@/lib/supabase/server";

export interface SensorSample {
  sensorId: 1 | 2;
  temperature: number;
  humidity: number;
}

export interface HistoryPoint extends SensorSample {
  /** Epoch mili giây (đầu khoảng gộp). */
  t: number;
}

export const HISTORY_RANGES = {
  "1h": { label: "1 giờ", ms: 3_600_000, bucketSeconds: 60 },
  "24h": { label: "24 giờ", ms: 86_400_000, bucketSeconds: 600 },
  "7d": { label: "7 ngày", ms: 7 * 86_400_000, bucketSeconds: 3600 },
} as const;

export type HistoryRange = keyof typeof HISTORY_RANGES;

const NOT_SET_UP = "Chưa tạo bảng lịch sử. Hãy chạy supabase/sql/50-history-library.sql trong SQL Editor của Supabase.";

/** Lỗi do chưa chạy file SQL 50 (thiếu bảng, thiếu hàm). */
export function isMissingTable(code: string | undefined): boolean {
  return code === "42P01" || code === "42883" || code === "PGRST205" || code === "PGRST202";
}

type MockRow = HistoryPoint;
const g = globalThis as typeof globalThis & { __ariadneHistory__?: MockRow[] };
const mockRows = () => (g.__ariadneHistory__ ??= []);

/** Ghi số đo của phút hiện tại; phút đó đã có thì bỏ qua. Giờ lấy theo máy chủ. */
export async function recordReadings(samples: SensorSample[]): Promise<void> {
  if (samples.length === 0) return;
  if (isMock()) {
    const t = Math.floor(Date.now() / 60_000) * 60_000;
    const rows = mockRows();
    for (const s of samples) {
      if (!rows.some((r) => r.t === t && r.sensorId === s.sensorId)) rows.push({ ...s, t });
    }
    if (rows.length > 20_000) rows.splice(0, rows.length - 20_000);
    return;
  }
  const supabase = await createClient();
  // Không gửi cột "minute": CSDL tự điền phút hiện tại. Trùng khóa (đã ghi phút này) thì bỏ qua.
  const { error } = await supabase.from("sensor_readings").upsert(
    samples.map((s) => ({ sensor_id: s.sensorId, temperature: s.temperature, humidity: s.humidity })),
    { onConflict: "sensor_id,minute", ignoreDuplicates: true },
  );
  if (error) {
    if (isMissingTable(error.code)) throw new DataError(NOT_SET_UP);
    throwDb(error, "Lưu lịch sử cảm biến");
  }
}

export async function listHistory(range: HistoryRange): Promise<HistoryPoint[]> {
  const { ms, bucketSeconds } = HISTORY_RANGES[range];
  const from = Date.now() - ms;
  if (isMock()) {
    const size = bucketSeconds * 1000;
    const groups = new Map<string, { sensorId: 1 | 2; t: number; temp: number; hum: number; n: number }>();
    for (const r of mockRows()) {
      if (r.t < from) continue;
      const t = Math.floor(r.t / size) * size;
      const key = `${r.sensorId}:${t}`;
      const acc = groups.get(key) ?? { sensorId: r.sensorId, t, temp: 0, hum: 0, n: 0 };
      acc.temp += r.temperature;
      acc.hum += r.humidity;
      acc.n += 1;
      groups.set(key, acc);
    }
    return [...groups.values()]
      .map((a) => ({
        sensorId: a.sensorId,
        t: a.t,
        temperature: Math.round((a.temp / a.n) * 10) / 10,
        humidity: Math.round((a.hum / a.n) * 10) / 10,
      }))
      .sort((a, b) => a.t - b.t || a.sensorId - b.sensorId);
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sensor_history", {
    p_from: new Date(from).toISOString(),
    p_bucket_seconds: bucketSeconds,
  });
  if (error) {
    if (isMissingTable(error.code)) throw new DataError(NOT_SET_UP);
    throwDb(error, "Tải lịch sử cảm biến");
  }
  const rows = (data ?? []) as { sensor_id: number; bucket: string; temperature: number | string; humidity: number | string }[];
  return rows.map((r) => ({
    sensorId: r.sensor_id === 2 ? 2 : 1,
    t: Date.parse(r.bucket),
    temperature: Number(r.temperature),
    humidity: Number(r.humidity),
  }));
}
