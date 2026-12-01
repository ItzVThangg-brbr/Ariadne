// Thu nhỏ ảnh ngay trên trình duyệt trước khi tải lên (giảm dung lượng, tránh giới hạn body của Vercel).

export interface ResizeOptions {
  /** Cạnh dài tối đa (px). Mặc định 1600. */
  maxSize?: number;
  /** Chất lượng JPEG 0..1. Mặc định 0.82. */
  quality?: number;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Trình duyệt không đọc được ảnh này. Hãy thử ảnh JPG hoặc PNG."));
    };
    img.src = url;
  });
}

/** Thu nhỏ ảnh về cạnh dài tối đa maxSize và nén JPEG. Trả về File mới có đuôi .jpg. */
export async function resizeImage(file: File, opts: ResizeOptions = {}): Promise<File> {
  const maxSize = opts.maxSize ?? 1600;
  const quality = opts.quality ?? 0.82;

  if (!file.type.startsWith("image/") && !/\.(heic|heif)$/i.test(file.name)) {
    throw new Error("Tệp này không phải là ảnh.");
  }

  const img = await loadImage(file);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) throw new Error("Ảnh bị lỗi hoặc rỗng.");

  const scale = Math.min(1, maxSize / Math.max(w, h));
  const width = Math.max(1, Math.round(w * scale));
  const height = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ xử lý ảnh.");
  // Nền trắng để ảnh PNG trong suốt không bị đen khi chuyển sang JPEG.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("Không nén được ảnh, vui lòng thử ảnh khác.");

  const base = file.name.replace(/\.[^.]+$/, "") || "anh";
  return new File([blob], `${base}.jpg`, { type: "image/jpeg", lastModified: Date.now() });
}
