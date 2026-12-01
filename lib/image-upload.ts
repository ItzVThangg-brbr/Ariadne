// Tải ảnh hiện vật lên. Chế độ thật: Supabase Storage (tải trực tiếp từ trình duyệt). Chế độ giả: data URL.

import { createClient } from "@/lib/supabase/client";

export type UploadedImage = { path: string; url: string; alt?: string | null };

export const SPECIMEN_BUCKET = "specimen-images";

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Không đọc được ảnh đã chọn."));
    reader.readAsDataURL(file);
  });
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function uploadImages(
  files: File[],
  ctx: { userId: string; mockMode: boolean },
): Promise<UploadedImage[]> {
  if (files.length === 0) return [];

  if (ctx.mockMode) {
    const out: UploadedImage[] = [];
    for (const file of files) {
      out.push({ path: `mock/${newId()}.jpg`, url: await readAsDataUrl(file) });
    }
    return out;
  }

  const supabase = createClient();
  const out: UploadedImage[] = [];
  for (const file of files) {
    const path = `${ctx.userId}/${newId()}.jpg`;
    let result;
    try {
      result = await supabase.storage
        .from(SPECIMEN_BUCKET)
        .upload(path, file, { contentType: file.type || "image/jpeg", upsert: false });
    } catch {
      throw new Error("Mất kết nối khi tải ảnh lên. Hãy kiểm tra mạng rồi thử lại.");
    }
    if (result.error) {
      const msg = result.error.message.toLowerCase();
      if (msg.includes("row-level security") || msg.includes("unauthorized") || msg.includes("permission")) {
        throw new Error("Bạn chưa có quyền tải ảnh lên. Hãy đăng nhập lại rồi thử lại.");
      }
      if (msg.includes("size") || msg.includes("too large")) {
        throw new Error("Ảnh quá lớn để tải lên.");
      }
      throw new Error("Không tải được ảnh lên, vui lòng thử lại.");
    }
    const { data } = supabase.storage.from(SPECIMEN_BUCKET).getPublicUrl(path);
    out.push({ path, url: data.publicUrl });
  }
  return out;
}
