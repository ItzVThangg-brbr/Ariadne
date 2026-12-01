"use client";

import { useState } from "react";
import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Biểu tượng đơn sắc (SVG hoặc PNG nền trong suốt) được nhuộm sang màu chủ đạo của web (màu primary),
 * bất kể màu gốc trong tệp. Dùng làm mặt nạ: nét vẽ trong tệp thành màu cam, vùng trong suốt giữ nguyên trong suốt.
 * Chỉ hợp với biểu tượng một màu (nét mảnh, hình khối); ảnh nhiều màu sẽ mất màu.
 * Tệp chưa có thì hiện biểu tượng giữ chỗ.
 */
export function TintedIcon({ src, label, className }: { src: string; label: string; className?: string }) {
  const [failed, setFailed] = useState(false);

  return (
    <span role="img" aria-label={label} className={cn("relative block", className)}>
      {failed ? (
        <span className="flex size-full items-center justify-center rounded-xl bg-secondary/60 text-muted-foreground">
          <ImageIcon className="size-5 opacity-60" aria-hidden />
        </span>
      ) : (
        <span
          aria-hidden
          className="absolute inset-0 bg-primary"
          style={{
            WebkitMaskImage: `url("${src}")`,
            maskImage: `url("${src}")`,
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
            WebkitMaskSize: "contain",
            maskSize: "contain",
            WebkitMaskPosition: "left center",
            maskPosition: "left center",
          }}
        />
      )}
      {/* Ảnh ẩn chỉ để biết tệp có tồn tại hay không (mặt nạ lỗi thì không báo gì). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className="hidden" onError={() => setFailed(true)} />
    </span>
  );
}
