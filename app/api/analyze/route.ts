// POST /api/analyze: AI gợi ý thông tin hiện vật từ ảnh. Chỉ nhà khảo cổ được dùng.
// Không lưu ảnh ở đây; ảnh chỉ được chuyển tiếp tới Gemini.

import { NextResponse } from "next/server";

import { getActor } from "@/lib/data/actor";
import { DataError } from "@/lib/data/errors";
import { addLog } from "@/lib/data/logs";
import { getSettings } from "@/lib/data/settings";
import type { AiSuggestion } from "@/lib/data/types";
import { analyzeImage } from "@/lib/gemini";
import { hasRole } from "@/lib/roles";
import { UNKNOWN } from "@/lib/taxonomy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

function fail(error: string, status: number) {
  return NextResponse.json({ ok: false as const, error }, { status, headers: { "Cache-Control": "no-store" } });
}

/** Kiểm tra chữ ký tệp để không tin hoàn toàn vào Content-Type do client khai báo. */
function matchesSignature(bytes: Uint8Array, mime: string): boolean {
  if (mime === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8;
  if (mime === "image/png") return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (mime === "image/webp") {
    // "RIFF" .... "WEBP"
    return (
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    );
  }
  return false;
}

function clean(value: unknown, max: number, fallback: string = UNKNOWN): string {
  if (typeof value !== "string") return fallback;
  const v = value.replace(/\s+/g, " ").trim().slice(0, max);
  return v || fallback;
}

/** Ép dữ liệu thô của model về đúng kiểu AiSuggestion (làm sạch, cắt độ dài, kẹp confidence). */
function toSuggestion(raw: unknown): AiSuggestion {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const conf = typeof r.confidence === "number" && Number.isFinite(r.confidence) ? r.confidence : 0;
  const other = typeof r.otherNames === "string" ? r.otherNames.replace(/\s+/g, " ").trim().slice(0, 200) : "";
  return {
    name: clean(r.name, 120),
    otherNames: other || null,
    category: clean(r.category, 60),
    material: clean(r.material, 60),
    period: clean(r.period, 80),
    ageEstimate: clean(r.ageEstimate, 120),
    condition: clean(r.condition, 60),
    decoration: clean(r.decoration, 600),
    function: clean(r.function, 400),
    description: clean(r.description, 1500),
    confidence: Math.min(1, Math.max(0, conf)),
    notes: clean(r.notes, 600, ""),
  };
}

export async function POST(request: Request) {
  try {
    const actor = await getActor();
    if (!actor) return fail("Bạn cần đăng nhập để dùng chức năng này.", 401);
    if (!hasRole(actor.role, "expert")) return fail("Chỉ nhà khảo cổ mới dùng được AI phân tích ảnh.", 403);

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return fail("Yêu cầu không hợp lệ.", 400);
    }

    const image = form.get("image");
    if (!(image instanceof File) || image.size === 0) return fail("Vui lòng chọn một ảnh.", 400);
    if (!ALLOWED.includes(image.type)) return fail("Chỉ nhận ảnh JPEG, PNG hoặc WebP.", 415);
    if (image.size > MAX_BYTES) return fail("Ảnh quá lớn, tối đa 4MB.", 413);

    const buffer = Buffer.from(await image.arrayBuffer());
    if (!matchesSignature(buffer, image.type)) return fail("Tệp không phải ảnh hợp lệ.", 415);

    const settings = await getSettings();
    const rawKey = form.get("promptKey");
    const promptKey = typeof rawKey === "string" && rawKey ? rawKey : "general";
    if (!Object.prototype.hasOwnProperty.call(settings.aiPrompts, promptKey)) {
      return fail("Loại mẫu không hợp lệ.", 400);
    }

    // Ghi chú của nhà khảo cổ về mẫu (không bắt buộc), chỉ là dữ liệu tham khảo cho AI.
    const rawNote = form.get("note");
    const note = typeof rawNote === "string" ? rawNote.replace(/\s+/g, " ").trim().slice(0, 500) : "";

    const result = await analyzeImage({
      prompt: settings.aiPrompts[promptKey],
      note: note || undefined,
      mimeType: image.type,
      base64: buffer.toString("base64"),
    });

    await addLog({ action: "ai.analyze", meta: { promptKey, mock: result.mock } }, actor);

    return NextResponse.json(
      { ok: true as const, suggestion: toSuggestion(result.raw), model: result.model, mock: result.mock },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof DataError) return fail(error.message, 502);
    console.error("[api/analyze]", error);
    return fail("Có lỗi xảy ra, vui lòng thử lại.", 500);
  }
}
