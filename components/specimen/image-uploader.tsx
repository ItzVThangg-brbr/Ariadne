"use client";

import { useId, useRef, useState } from "react";
import { Camera, ImagePlus, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Một ảnh trong trình chọn: ảnh sẵn có (đã lưu), ảnh mới chọn (chưa tải lên),
 * hoặc ảnh đã tải lên trước đó nhưng chưa gắn vào hiện vật (ví dụ từ bước AI phân tích).
 */
export type ImageItem =
  | { key: string; kind: "existing"; id: string; url: string; alt: string }
  | { key: string; kind: "new"; file: File; url: string; alt: string }
  | { key: string; kind: "uploaded"; path: string; url: string; alt: string };

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif";

function isImageFile(f: File) {
  return f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name);
}

interface ImageUploaderProps {
  items: ImageItem[];
  primaryKey: string | null;
  max: number;
  disabled?: boolean;
  onAdd: (files: File[]) => void;
  onRemove: (key: string) => void;
  onSetPrimary: (key: string) => void;
}

/** Chọn / kéo thả nhiều ảnh, xem trước, xóa và đặt ảnh chính. Component điều khiển từ ngoài (không giữ state ảnh). */
export function ImageUploader({ items, primaryKey, max, disabled, onAdd, onRemove, onSetPrimary }: ImageUploaderProps) {
  const inputId = useId();
  const pickRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const remaining = max - items.length;
  const full = remaining <= 0;

  function handleFiles(list: FileList | File[] | null) {
    if (!list || disabled) return;
    const files = Array.from(list);
    if (files.length === 0) return;

    const problems: string[] = [];
    const valid = files.filter((f) => {
      if (!isImageFile(f)) {
        problems.push(`"${f.name}" không phải ảnh`);
        return false;
      }
      if (f.size > MAX_FILE_BYTES) {
        problems.push(`"${f.name}" lớn hơn 25MB`);
        return false;
      }
      return true;
    });

    const accepted = valid.slice(0, Math.max(0, remaining));
    if (valid.length > accepted.length) problems.push(`chỉ nhận tối đa ${max} ảnh`);

    setMessage(problems.length ? `Bỏ qua: ${problems.join("; ")}.` : null);
    if (accepted.length) onAdd(accepted);
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !full) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!full) handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center gap-3 rounded-xl border-2 border-dashed p-5 text-center transition-colors",
          dragging ? "border-primary bg-primary/5" : "border-border bg-secondary/30",
          (disabled || full) && "opacity-60",
        )}
      >
        <ImagePlus className="size-6 text-muted-foreground" aria-hidden />
        <p className="text-sm text-muted-foreground">
          Kéo ảnh vào đây hoặc chọn từ máy. Đã có {items.length}/{max} ảnh (JPG, PNG, WebP, HEIC).
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {/* Input thật được ẩn bằng sr-only để vẫn focus được bằng bàn phím; nút bên dưới kích hoạt nó. */}
          <input
            id={inputId}
            ref={pickRef}
            type="file"
            accept={ACCEPT}
            multiple
            className="sr-only"
            tabIndex={-1}
            disabled={disabled || full}
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            disabled={disabled || full}
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <Button type="button" variant="outline" disabled={disabled || full} onClick={() => pickRef.current?.click()}>
            <ImagePlus aria-hidden /> Chọn ảnh
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={disabled || full}
            onClick={() => cameraRef.current?.click()}
            className="sm:hidden"
          >
            <Camera aria-hidden /> Chụp ảnh
          </Button>
        </div>
      </div>

      {message && (
        <p role="alert" className="text-xs text-destructive">
          {message}
        </p>
      )}

      {items.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {items.map((it, idx) => {
            const isPrimary = it.key === primaryKey;
            return (
              <li key={it.key} className="glass relative overflow-hidden rounded-xl">
                <div className="aspect-square bg-secondary/60">
                  {/* eslint-disable-next-line @next/next/no-img-element -- ảnh xem trước từ blob/data URL */}
                  <img src={it.url} alt={it.alt || `Ảnh ${idx + 1}`} className="size-full object-cover" />
                </div>
                {isPrimary && (
                  <span className="absolute top-1.5 left-1.5 rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">
                    Ảnh chính
                  </span>
                )}
                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  className="absolute top-1.5 right-1.5 bg-background/90"
                  aria-label={`Xóa ảnh ${idx + 1}`}
                  disabled={disabled}
                  onClick={() => onRemove(it.key)}
                >
                  <X aria-hidden />
                </Button>
                <div className="flex items-center justify-between gap-2 p-2">
                  <span className="text-xs text-muted-foreground">{it.kind === "existing" ? "Đã lưu" : "Ảnh mới"}</span>
                  {!isPrimary && (
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      disabled={disabled}
                      onClick={() => onSetPrimary(it.key)}
                      aria-label={`Đặt ảnh ${idx + 1} làm ảnh chính`}
                    >
                      <Star aria-hidden /> Đặt chính
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
