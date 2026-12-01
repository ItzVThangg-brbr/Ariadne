"use client";

import { useRef, useState } from "react";
import { Camera, ImagePlus, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface UploadSourceProps {
  onAdd: (files: File[]) => void;
  /** Số ảnh còn thêm được. */
  remaining: number;
}

/** Nguồn ảnh tải lên: chọn nhiều file, kéo thả, hoặc chụp bằng camera điện thoại. */
export function UploadSource({ onAdd, remaining }: UploadSourceProps) {
  const pickRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function handle(list: FileList | File[] | null) {
    if (!list) return;
    const all = Array.from(list);
    const images = all.filter((f) => f.type.startsWith("image/"));
    if (images.length < all.length) toast.error("Chỉ nhận tệp ảnh.");
    if (images.length === 0) return;
    if (images.length > remaining) toast.message(`Chỉ thêm được ${remaining} ảnh nữa, các ảnh còn lại bị bỏ qua.`);
    onAdd(images.slice(0, remaining));
  }

  const full = remaining <= 0;

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!full) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!full) handle(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition-colors sm:p-10",
          dragging ? "border-primary bg-primary/5" : "border-border",
        )}
      >
        <UploadCloud className="size-8 text-muted-foreground" aria-hidden />
        <p className="text-sm text-muted-foreground">
          Kéo ảnh vào đây, hoặc chọn từ máy. Ảnh đầu tiên được AI phân tích, các ảnh sau là góc chụp khác.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" size="lg" disabled={full} onClick={() => pickRef.current?.click()}>
            <ImagePlus aria-hidden />
            {full ? "Đã đủ số ảnh" : "Chọn ảnh"}
          </Button>
          {/* Nút chụp bằng camera điện thoại: chỉ hiện trên màn hình nhỏ. */}
          <Button type="button" size="lg" variant="outline" disabled={full} className="sm:hidden" onClick={() => cameraRef.current?.click()}>
            <Camera aria-hidden />
            Chụp ảnh
          </Button>
        </div>
      </div>
      <input
        ref={pickRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-label="Chọn ảnh hiện vật"
        onChange={(e) => {
          handle(e.target.files);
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
        aria-label="Chụp ảnh hiện vật bằng camera điện thoại"
        onChange={(e) => {
          handle(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
