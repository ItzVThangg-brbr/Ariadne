"use client";

import { useEffect, useRef } from "react";
import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface SmartImageProps {
  /** Đường dẫn trong public/, ví dụ "/images/robot/robot-v4.jpg". */
  src: string;
  alt: string;
  className?: string;
  /** Cách lấp đầy khung: logo/sơ đồ dùng "contain", ảnh chụp dùng "cover". */
  fit?: "cover" | "contain";
  /** Khung nhỏ (logo, avatar): khung giữ chỗ chỉ hiện biểu tượng, không hiện chữ. */
  compact?: boolean;
  /** Ảnh nằm ở màn hình đầu: tải ngay thay vì lazy. */
  priority?: boolean;
  /** Chữ hiện khi chưa có ảnh (ví dụ chữ cái đầu của tên). */
  fallback?: string;
}

/**
 * Hiện ảnh nếu file tồn tại; nếu chưa có (chưa bỏ vào public/images) thì hiện khung giữ chỗ.
 * Khung giữ chỗ nằm dưới ảnh; ảnh tự ẩn khi lỗi, và khung giữ chỗ tự ẩn khi ảnh tải xong
 * (nếu không, ảnh nền trong suốt như SVG hay PNG logo sẽ để lộ biểu tượng giữ chỗ phía sau). Không dùng state.
 */
export function SmartImage({ src, alt, className, fit = "cover", compact = false, priority = false, fallback }: SmartImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const placeholderRef = useRef<HTMLDivElement>(null);

  const hidePlaceholder = () => {
    if (placeholderRef.current) placeholderRef.current.style.display = "none";
  };

  // Ảnh có thể đã tải xong (hoặc lỗi) trước khi React gắn onLoad/onError (SSR), nên kiểm tra lại sau khi mount.
  useEffect(() => {
    const img = imgRef.current;
    if (!img || !img.complete) return;
    if (img.naturalWidth === 0) img.style.display = "none";
    else if (placeholderRef.current) placeholderRef.current.style.display = "none";
  }, []);

  // Ảnh data URL (dữ liệu giả) không có tên file hợp lý: dùng alt làm nhãn.
  const label = src.startsWith("data:") ? alt : src.split("/").pop();

  return (
    <div className={cn("relative overflow-hidden bg-secondary/60", className)}>
      <div
        ref={placeholderRef}
        aria-hidden
        className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-2 text-center text-xs text-muted-foreground"
      >
        {fallback ? (
          <span className="font-heading text-3xl font-extrabold text-primary">{fallback}</span>
        ) : (
          <>
            <ImageIcon className="size-5 opacity-60" />
            {!compact && <span>{process.env.NODE_ENV === "production" ? "Ảnh sẽ được cập nhật" : label}</span>}
          </>
        )}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- ảnh có thể chưa tồn tại, cần tự xử lý lỗi */}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        // Khung cha đã cố định tỉ lệ nên không gây xô lệch bố cục; width/height chỉ để trình duyệt biết tỉ lệ.
        width={1200}
        height={800}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        onLoad={hidePlaceholder}
        onError={(e) => {
          e.currentTarget.style.display = "none";
        }}
        className={cn("relative size-full", fit === "cover" ? "object-cover" : "object-contain")}
      />
    </div>
  );
}
