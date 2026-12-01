// Thư viện ảnh robot (bảng robot_captures + kho riêng tư "robot-captures"). Chỉ dùng ở server.
// Mỗi nhà khảo cổ chỉ thấy ảnh của mình (RLS); hàm ở đây vẫn lọc theo actor.id.

import { isMock, throwDb } from "@/lib/data/db";
import { DataError } from "@/lib/data/errors";
import { isMissingTable } from "@/lib/data/history";
import type { Actor } from "@/lib/data/types";
import { createClient } from "@/lib/supabase/server";

export const CAPTURE_BUCKET = "robot-captures";
export const CAPTURE_PAGE = 60;
const URL_TTL_SECONDS = 3600;
const NOT_SET_UP = "Chưa tạo thư viện ảnh. Hãy chạy supabase/sql/50-history-library.sql trong SQL Editor của Supabase.";

export type CaptureSource = "auto-stop" | "interval" | "manual" | "upload";

export interface Capture {
  id: string;
  /** Đường dẫn xem tạm (hết hạn sau 1 giờ). */
  url: string;
  source: CaptureSource;
  note: string | null;
  temperature: number | null;
  humidity: number | null;
  takenAt: string;
}

export interface NewCapture {
  /** Đường dẫn trong bucket (chế độ thử: data URL). */
  path: string;
  source: CaptureSource;
  temperature: number | null;
  humidity: number | null;
}

type Row = {
  id: string;
  path: string;
  source: CaptureSource;
  note: string | null;
  temperature: number | string | null;
  humidity: number | string | null;
  taken_at: string;
};

const COLUMNS = "id, path, source, note, temperature, humidity, taken_at";

type MockCapture = Row & { ownerId: string };
const g = globalThis as typeof globalThis & { __ariadneCaptures__?: MockCapture[] };
const mockRows = () => (g.__ariadneCaptures__ ??= []);

const num = (v: number | string | null) => (v === null ? null : Number(v));

function toCapture(row: Row, url: string): Capture {
  return {
    id: row.id,
    url,
    source: row.source,
    note: row.note,
    temperature: num(row.temperature),
    humidity: num(row.humidity),
    takenAt: row.taken_at,
  };
}

function fail(error: { code?: string; message: string }, context: string): never {
  if (isMissingTable(error.code)) throw new DataError(NOT_SET_UP);
  throwDb(error, context);
}

async function withUrls(rows: Row[]): Promise<Capture[]> {
  if (rows.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(CAPTURE_BUCKET)
    .createSignedUrls(rows.map((r) => r.path), URL_TTL_SECONDS);
  if (error) throw new DataError("Không lấy được đường dẫn ảnh.");
  const byPath = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  return rows.map((r) => toCapture(r, byPath.get(r.path) ?? ""));
}

/** Ảnh mới nhất trước. `before`: chỉ lấy ảnh chụp trước mốc này (tải thêm). */
export async function listCaptures(actor: Actor, before?: string): Promise<Capture[]> {
  if (isMock()) {
    return mockRows()
      .filter((r) => r.ownerId === actor.id && (!before || r.taken_at < before))
      .sort((a, b) => b.taken_at.localeCompare(a.taken_at))
      .slice(0, CAPTURE_PAGE)
      .map((r) => toCapture(r, r.path));
  }
  const supabase = await createClient();
  let query = supabase.from("robot_captures").select(COLUMNS).eq("owner_id", actor.id);
  if (before) query = query.lt("taken_at", before);
  const { data, error } = await query.order("taken_at", { ascending: false }).limit(CAPTURE_PAGE);
  if (error) fail(error, "Tải thư viện ảnh");
  return withUrls((data ?? []) as Row[]);
}

async function findRows(actor: Actor, ids: string[]): Promise<Row[]> {
  if (ids.length === 0) return [];
  let rows: Row[];
  if (isMock()) {
    rows = mockRows().filter((r) => r.ownerId === actor.id && ids.includes(r.id));
  } else {
    const supabase = await createClient();
    const { data, error } = await supabase.from("robot_captures").select(COLUMNS).eq("owner_id", actor.id).in("id", ids);
    if (error) fail(error, "Tải ảnh trong thư viện");
    rows = (data ?? []) as Row[];
  }
  // giữ đúng thứ tự người dùng chọn
  return ids.map((id) => rows.find((r) => r.id === id)).filter((r): r is Row => Boolean(r));
}

export async function getCaptures(actor: Actor, ids: string[]): Promise<Capture[]> {
  const rows = await findRows(actor, ids);
  return isMock() ? rows.map((r) => toCapture(r, r.path)) : withUrls(rows);
}

/** Nội dung ảnh (base64) để gửi cho AI. */
export async function readCaptureImages(
  actor: Actor,
  ids: string[],
): Promise<{ capture: Capture; mimeType: string; base64: string }[]> {
  const rows = await findRows(actor, ids);
  const out: { capture: Capture; mimeType: string; base64: string }[] = [];
  for (const row of rows) {
    if (isMock()) {
      const match = /^data:(image\/[a-z]+);base64,(.+)$/.exec(row.path);
      if (match) out.push({ capture: toCapture(row, row.path), mimeType: match[1], base64: match[2] });
      continue;
    }
    const supabase = await createClient();
    const { data, error } = await supabase.storage.from(CAPTURE_BUCKET).download(row.path);
    if (error || !data) throw new DataError("Không đọc được ảnh trong thư viện.");
    out.push({
      capture: toCapture(row, ""),
      mimeType: "image/jpeg",
      base64: Buffer.from(await data.arrayBuffer()).toString("base64"),
    });
  }
  return out;
}

export async function addCapture(actor: Actor, input: NewCapture): Promise<Capture> {
  if (isMock()) {
    const rows = mockRows();
    const row: MockCapture = {
      id: crypto.randomUUID(),
      ownerId: actor.id,
      path: input.path,
      source: input.source,
      note: null,
      temperature: input.temperature,
      humidity: input.humidity,
      taken_at: new Date().toISOString(),
    };
    rows.push(row);
    if (rows.length > 100) rows.shift();
    return toCapture(row, row.path);
  }
  if (!input.path.startsWith(`${actor.id}/`)) throw new DataError("Đường dẫn ảnh không hợp lệ.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("robot_captures")
    .insert({ path: input.path, source: input.source, temperature: input.temperature, humidity: input.humidity })
    .select(COLUMNS)
    .single();
  if (error) fail(error, "Lưu ảnh vào thư viện");
  const [capture] = await withUrls([data as Row]);
  return capture;
}

export async function setCaptureNote(actor: Actor, id: string, note: string): Promise<void> {
  const value = note.trim() || null;
  if (isMock()) {
    const row = mockRows().find((r) => r.id === id && r.ownerId === actor.id);
    if (!row) throw new DataError("Không tìm thấy ảnh.");
    row.note = value;
    return;
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("robot_captures")
    .update({ note: value })
    .eq("id", id)
    .eq("owner_id", actor.id)
    .select("id")
    .maybeSingle();
  if (error) fail(error, "Lưu ghi chú ảnh");
  if (!data) throw new DataError("Không tìm thấy ảnh.");
}

export async function deleteCaptures(actor: Actor, ids: string[]): Promise<void> {
  const rows = await findRows(actor, ids);
  if (rows.length === 0) return;
  if (isMock()) {
    const store = mockRows();
    for (const r of rows) {
      const i = store.findIndex((x) => x.id === r.id);
      if (i >= 0) store.splice(i, 1);
    }
    return;
  }
  const supabase = await createClient();
  // Xóa tệp trước: nếu lỗi thì dòng dữ liệu vẫn còn để xóa lại.
  const removed = await supabase.storage.from(CAPTURE_BUCKET).remove(rows.map((r) => r.path));
  if (removed.error) throw new DataError("Không xóa được tệp ảnh, vui lòng thử lại.");
  const { error } = await supabase.from("robot_captures").delete().eq("owner_id", actor.id).in("id", rows.map((r) => r.id));
  if (error) fail(error, "Xóa ảnh");
}
