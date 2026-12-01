// Luật nghiệp vụ thuần (không đụng CSDL) dùng chung cho kho dữ liệu giả và Supabase,
// để hai chế độ có cùng hành vi và cùng thông điệp lỗi.

import { DataError } from "@/lib/data/errors";
import type {
  Actor,
  AiSuggestion,
  Dimensions,
  Specimen,
  SpecimenAi,
  SpecimenInput,
  SpecimenStatus,
} from "@/lib/data/types";
import { normalize } from "@/lib/text";

export const MAX_IMAGES = 8;
export const DEFAULT_PAGE_SIZE = 12;
export const HIDDEN_COMMENT_TEXT = "Bình luận đã bị ẩn vì vi phạm quy tắc cộng đồng.";

export const STATUS_LABEL: Record<SpecimenStatus, string> = {
  draft: "Bản nháp",
  pending: "Chờ duyệt",
  approved: "Đã đăng",
  rejected: "Bị từ chối",
};

export function isExpert(actor: Actor | null | undefined): actor is Actor {
  return actor?.role === "expert";
}

export function assertExpert(actor: Actor | null | undefined, message: string): asserts actor is Actor {
  if (!isExpert(actor)) throw new DataError(message);
}

// ---------- Hiện vật: quyền xem, sửa, xóa, chuyển trạng thái ----------

type Owned = { status: SpecimenStatus; authorId: string };

/** Hiện vật đã duyệt: người đã đăng nhập xem được; chưa duyệt: chỉ tác giả hoặc nhà khảo cổ. */
export function canSeeSpecimen(s: Owned, viewer: Actor | null): boolean {
  if (!viewer) return false;
  if (s.status === "approved") return true;
  return viewer.role === "expert" || s.authorId === viewer.id;
}

export function assertCanEditSpecimen(s: Owned, actor: Actor): void {
  if (actor.role === "expert") return;
  if (s.authorId !== actor.id) throw new DataError("Bạn không có quyền sửa hiện vật này.");
  if (s.status === "approved") throw new DataError("Bài đã đăng chỉ nhà khảo cổ được sửa.");
}

export function assertCanDeleteSpecimen(s: Owned, actor: Actor): void {
  if (actor.role === "expert") return;
  if (s.authorId !== actor.id) throw new DataError("Bạn không có quyền xóa hiện vật này.");
  if (s.status !== "draft" && s.status !== "rejected") {
    throw new DataError("Chỉ xóa được bài nháp hoặc bài bị từ chối.");
  }
}

export interface TransitionPlan {
  /** Lý do từ chối mới (null = xóa lý do cũ). */
  reason: string | null;
  /** "set": đặt publishedAt = bây giờ; "clear": xóa publishedAt. */
  publish: "set" | "clear";
}

/** Kiểm tra và lập kế hoạch chuyển trạng thái; ném DataError nếu không hợp lệ. */
export function planTransition(
  s: Owned,
  to: SpecimenStatus,
  actor: Actor,
  reason?: string,
): TransitionPlan {
  const from = s.status;
  const expert = actor.role === "expert";
  const isAuthor = s.authorId === actor.id;
  const noPerm = () => new DataError("Bạn không có quyền đổi trạng thái hiện vật này.");

  if (from === to) throw new DataError("Hiện vật đã ở trạng thái này.");

  if ((from === "draft" || from === "rejected") && to === "pending") {
    if (!isAuthor) throw noPerm();
    return { reason: null, publish: "clear" };
  }
  if ((from === "draft" || from === "rejected") && to === "approved") {
    if (!expert) throw new DataError("Chỉ nhà khảo cổ mới được đăng hiện vật.");
    if (!isAuthor) throw noPerm();
    return { reason: null, publish: "set" };
  }
  if (from === "pending" && to === "approved") {
    if (!expert) throw new DataError("Chỉ nhà khảo cổ mới được duyệt bài.");
    return { reason: null, publish: "set" };
  }
  if (from === "pending" && to === "rejected") {
    if (!expert) throw new DataError("Chỉ nhà khảo cổ mới được từ chối bài.");
    const text = (reason ?? "").trim();
    if (!text) throw new DataError("Cần ghi lý do khi từ chối.");
    return { reason: text.slice(0, 1000), publish: "clear" };
  }
  if (from === "approved" && to === "draft") {
    if (!expert) throw new DataError("Chỉ nhà khảo cổ mới được gỡ bài.");
    return { reason: null, publish: "clear" };
  }
  throw new DataError(
    `Không thể chuyển hiện vật từ "${STATUS_LABEL[from]}" sang "${STATUS_LABEL[to]}".`,
  );
}

// ---------- Làm sạch dữ liệu nhập ----------

const TEXT_LIMITS = {
  name: 200,
  otherNames: 300,
  category: 100,
  material: 100,
  period: 100,
  ageEstimate: 200,
  locationNote: 500,
  condition: 100,
  decoration: 2000,
  function: 2000,
  provenance: 4000,
  description: 4000,
} as const;

type TextKey = keyof typeof TEXT_LIMITS;
const TEXT_KEYS = Object.keys(TEXT_LIMITS) as TextKey[];

function cleanText(value: unknown, max: number): string | null {
  if (value == null) return null;
  const text = String(value).trim();
  if (!text) return null;
  return text.slice(0, max);
}

function cleanNumber(value: unknown, min: number, max: number, message: string): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < min || n > max) throw new DataError(message);
  return n;
}

const DIM_KEYS = ["length", "width", "height", "diameter", "weight"] as const;

function cleanDimensions(value: Dimensions | null | undefined): Dimensions {
  const out: Dimensions = {};
  if (!value) return out;
  for (const key of DIM_KEYS) {
    const n = cleanNumber(value[key], 0, 1_000_000, "Kích thước không hợp lệ.");
    if (n !== null) out[key] = n;
  }
  return out;
}

function cleanSuggestion(value: AiSuggestion): AiSuggestion {
  const s = (v: unknown, max = 2000) => String(v ?? "").slice(0, max);
  return {
    name: s(value.name, 200),
    otherNames: value.otherNames == null ? null : s(value.otherNames, 300),
    category: s(value.category, 100),
    material: s(value.material, 100),
    period: s(value.period, 100),
    ageEstimate: s(value.ageEstimate, 200),
    condition: s(value.condition, 100),
    decoration: s(value.decoration),
    function: s(value.function),
    description: s(value.description, 4000),
    confidence: Math.min(1, Math.max(0, Number(value.confidence) || 0)),
    notes: s(value.notes),
  };
}

function cleanAi(value: SpecimenAi | null | undefined, actor: Actor): SpecimenAi | null {
  if (!value || !value.suggestion) return null;
  return {
    model: String(value.model ?? "").slice(0, 100),
    confidence: Math.min(1, Math.max(0, Number(value.confidence) || 0)),
    suggestion: cleanSuggestion(value.suggestion),
    // chỉ nhà khảo cổ mới được đánh dấu đã xác nhận
    verified: actor.role === "expert" ? Boolean(value.verified) : false,
  };
}

/**
 * Chuẩn hóa dữ liệu nhập: cắt khoảng trắng, chuỗi rỗng thành null, giới hạn độ dài, kiểm tra số.
 * Chỉ giữ các khóa có mặt trong input (undefined nghĩa là không đổi). Không xử lý siteId (cần tra CSDL).
 */
export function cleanSpecimenInput(input: SpecimenInput, actor: Actor): SpecimenInput {
  const out: SpecimenInput = {};
  const rec = out as Record<string, unknown>;
  for (const key of TEXT_KEYS) {
    if (input[key] === undefined) continue;
    rec[key] = cleanText(input[key], TEXT_LIMITS[key]);
  }
  if (input.siteId !== undefined) out.siteId = input.siteId ? String(input.siteId) : null;
  if (input.dimensions !== undefined) out.dimensions = cleanDimensions(input.dimensions);
  if (input.temperature !== undefined) {
    out.temperature = cleanNumber(input.temperature, -50, 100, "Nhiệt độ phải từ -50 đến 100 °C.");
  }
  if (input.humidity !== undefined) {
    out.humidity = cleanNumber(input.humidity, 0, 100, "Độ ẩm phải từ 0 đến 100 %.");
  }
  if (input.ai !== undefined) out.ai = cleanAi(input.ai, actor);
  return out;
}

export const FIELD_LABELS: Record<keyof SpecimenInput, string> = {
  name: "tên",
  otherNames: "tên gọi khác",
  category: "loại",
  material: "chất liệu",
  period: "thời kỳ",
  ageEstimate: "niên đại ước tính",
  siteId: "di chỉ",
  locationNote: "ghi chú vị trí",
  dimensions: "kích thước",
  condition: "tình trạng",
  decoration: "hoa văn",
  function: "chức năng",
  provenance: "hoàn cảnh phát hiện",
  description: "mô tả",
  temperature: "nhiệt độ",
  humidity: "độ ẩm",
  ai: "kết quả AI",
};

/** JSON có khóa sắp xếp, để so sánh giá trị lồng nhau không phụ thuộc thứ tự khóa. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`).join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

/** Danh sách trường thực sự thay đổi so với bản cũ. */
export function diffFields(old: Specimen, next: SpecimenInput): (keyof SpecimenInput)[] {
  const changed: (keyof SpecimenInput)[] = [];
  for (const key of Object.keys(next) as (keyof SpecimenInput)[]) {
    if (next[key] === undefined) continue;
    if (stable(old[key]) !== stable(next[key])) changed.push(key);
  }
  return changed;
}

export function revisionSummary(fields: (keyof SpecimenInput)[]): string {
  return `Sửa: ${fields.map((f) => FIELD_LABELS[f]).join(", ")}`;
}

// ---------- Tìm kiếm không dấu, slug, tọa độ, mã ----------

export interface SearchParts {
  code?: string | null;
  name?: string | null;
  otherNames?: string | null;
  category?: string | null;
  material?: string | null;
  period?: string | null;
  ageEstimate?: string | null;
  siteName?: string | null;
  locationNote?: string | null;
  description?: string | null;
}

/** Chuỗi tìm kiếm không dấu lưu ở cột search_text. */
export function buildSearchText(parts: SearchParts): string {
  return normalize(
    [
      parts.code,
      parts.name,
      parts.otherNames,
      parts.category,
      parts.material,
      parts.period,
      parts.ageEstimate,
      parts.siteName,
      parts.locationNote,
      parts.description,
    ]
      .filter(Boolean)
      .join(" "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

/** Tách từ khóa tìm kiếm: bỏ dấu, chỉ giữ chữ-số-gạch nối (an toàn khi đưa vào ilike), tối đa 6 từ. */
export function searchTokens(q: string | undefined): string[] {
  if (!q) return [];
  return normalize(q)
    .replace(/[^a-z0-9-]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .slice(0, 6);
}

export function slugify(text: string): string {
  const slug = normalize(text)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return slug || "di-chi";
}

/** Làm tròn 1 chữ số thập phân (~11 km) cho tọa độ công khai. */
export function roundCoord(n: number): number {
  return Math.round(n * 10) / 10;
}

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Năm hiện tại theo giờ Việt Nam. */
export function vnYear(now = new Date()): number {
  return new Date(now.getTime() + VN_OFFSET_MS).getUTCFullYear();
}

/** Mốc 00:00 hôm nay theo giờ Việt Nam, dạng ISO UTC. */
export function startOfVnDayIso(now = new Date()): string {
  const shifted = new Date(now.getTime() + VN_OFFSET_MS);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - VN_OFFSET_MS).toISOString();
}

export function formatCode(year: number, n: number): string {
  return `ARI-${year}-${String(n).padStart(4, "0")}`;
}

// ---------- Phân trang bằng cursor ----------

export function encodeCursor(time: string, id: string): string {
  return Buffer.from(`${time}|${id}`, "utf8").toString("base64url");
}

export function decodeCursor(cursor: string | undefined): { time: string; id: string } | null {
  if (!cursor) return null;
  try {
    const text = Buffer.from(cursor, "base64url").toString("utf8");
    const at = text.indexOf("|");
    if (at <= 0) return null;
    const time = text.slice(0, at);
    const id = text.slice(at + 1);
    // Cursor đi thẳng vào bộ lọc .or() của PostgREST: chỉ nhận đúng định dạng, không có dấu , ( ) hay nháy.
    if (!/^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:?\d{2})$/.test(time)) return null;
    if (Number.isNaN(Date.parse(time))) return null;
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
    return { time, id };
  } catch {
    return null;
  }
}

export function clampLimit(limit: number | undefined, fallback: number, max = 50): number {
  if (!limit || !Number.isFinite(limit)) return fallback;
  return Math.min(max, Math.max(1, Math.floor(limit)));
}

/** So sánh (thời gian, id) giảm dần: true nếu bản ghi nằm SAU cursor trong thứ tự mới nhất trước. */
export function isAfterCursor(
  item: { time: string; id: string },
  cursor: { time: string; id: string },
): boolean {
  const a = Date.parse(item.time);
  const b = Date.parse(cursor.time);
  if (a !== b) return a < b;
  return item.id < cursor.id;
}

/** Quy ngày "YYYY-MM-DD" (giờ Việt Nam) hoặc chuỗi ISO thành mốc ISO UTC; không hợp lệ trả undefined. */
export function parseBoundary(value: string | undefined, end: boolean): string | undefined {
  if (!value) return undefined;
  const text = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const iso = `${text}T${end ? "23:59:59.999" : "00:00:00.000"}+07:00`;
    const t = Date.parse(iso);
    return Number.isNaN(t) ? undefined : new Date(t).toISOString();
  }
  const t = Date.parse(text);
  return Number.isNaN(t) ? undefined : new Date(t).toISOString();
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
