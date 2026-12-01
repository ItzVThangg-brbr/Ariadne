"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Hiện ra và mất đi theo vị trí cuộn, cả hai chiều:
 * - Vào khung nhìn: ô nét dần, trượt về chỗ cũ (data-reveal="in").
 * - Ra khỏi khung nhìn phía dưới (đang cuộn lên): ô nhòe, mờ và chìm xuống (data-reveal="below").
 * - Ra khỏi khung nhìn phía trên (đang cuộn xuống): ô nhòe, mờ và bay lên (data-reveal="above").
 * Nhờ vậy cuộn chiều nào các ô cũng hiện ra từ đúng phía. Chuyển động nằm trong globals.css (".reveal").
 *
 * Chưa có JS thì nội dung luôn hiển thị (không có data-reveal). Tự tắt khi người dùng bật "giảm chuyển động".
 */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.dataset.reveal = "in";
        } else {
          // Ô nằm phía trên hay phía dưới vùng nhìn thấy thì quyết định hướng trượt khi mất đi và khi quay lại.
          const topEdge = entry.rootBounds?.top ?? 0;
          el.dataset.reveal = entry.boundingClientRect.top < topEdge ? "above" : "below";
        }
      },
      // Vùng theo dõi hẹp hơn màn hình một chút (6% mỗi đầu) để người dùng thấy rõ ô đang hiện và đang mất đi.
      { rootMargin: "-6% 0px -6% 0px", threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={cn("reveal", className)} style={{ ["--reveal-delay" as string]: `${delay}ms` }}>
      {children}
    </div>
  );
}
