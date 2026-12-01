"use client";

import { cn } from "@/lib/utils";

/** Ảnh đại diện tròn; chưa có ảnh (hoặc ảnh lỗi) thì hiện chữ cái đầu của tên. Kích thước đặt bằng className (size-*). */
export function UserAvatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  const initial = (name || "?").trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      aria-hidden
      className={cn(
        "font-heading relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/15 font-extrabold text-primary select-none",
        className,
      )}
    >
      {initial}
      {src && (
        // eslint-disable-next-line @next/next/no-img-element -- ảnh đại diện có thể là data URL hoặc ảnh ngoài, cần tự ẩn khi lỗi
        <img
          src={src}
          alt=""
          className="absolute inset-0 size-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      )}
    </span>
  );
}
