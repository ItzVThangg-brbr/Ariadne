"use client";

import { useId, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "ariadne-theme";

// Trạng thái giao diện nằm ở class "dark" trên <html> (script trong layout.tsx đặt class này trước khi trang vẽ để không bị chớp).
// Dùng useSyncExternalStore để mọi nơi (nút bấm, thông báo) cùng đọc một nguồn và tự cập nhật khi class đổi.
function subscribe(cb: () => void) {
  const observer = new MutationObserver(cb);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

/** true khi đang ở giao diện tối. Phía máy chủ luôn là false (giao diện sáng mặc định). */
export function useIsDark(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
}

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { ready: Promise<void> };
};

/**
 * Đổi giao diện. Có View Transitions thì một vòng tròn lan ra từ tâm nút bấm phủ giao diện mới lên trên;
 * không có thì chuyển màu êm bằng CSS. Tự bỏ hiệu ứng khi người dùng bật "giảm chuyển động".
 */
function toggleTheme(origin: { x: number; y: number }) {
  const root = document.documentElement;
  const next = !root.classList.contains("dark");
  const apply = () => {
    root.classList.toggle("dark", next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    } catch {}
  };

  const doc = document as ViewTransitionDocument;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    apply();
    return;
  }

  if (!doc.startViewTransition) {
    root.classList.add("theme-fade");
    apply();
    window.setTimeout(() => root.classList.remove("theme-fade"), 500);
    return;
  }

  const { x, y } = origin;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const transition = doc.startViewTransition(apply);
  transition.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 800, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {});
}

/**
 * Nút đổi sáng/tối. Biểu tượng là một hình SVG duy nhất biến hình mượt giữa mặt trời và mặt trăng:
 * đĩa tròn phình to, một vòng tròn "cắn" trượt vào tạo hình lưỡi liềm, các tia nắng xoay và thu lại.
 * Chỉ dùng transform và opacity (chạy trên GPU), nên mượt cả trên máy yếu.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const dark = useIsDark();
  const maskId = useId();
  const ease = "transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={dark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
      title={dark ? "Giao diện sáng" : "Giao diện tối"}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        toggleTheme({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
      }}
      className={cn(
        "group relative flex size-10 shrink-0 items-center justify-center rounded-full border border-white/90 bg-white/65 text-primary shadow-[0_4px_14px_rgba(120,60,30,0.12)] transition-[transform,box-shadow,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none hover:-translate-y-0.5 hover:bg-white/85 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-90 motion-reduce:transition-none",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="size-6 overflow-visible" fill="none" aria-hidden>
        <defs>
          {/* Mặt nạ: vòng tròn đen "cắn" đĩa tròn thành lưỡi liềm. Giao diện sáng thì vòng tròn nằm ngoài khung nên không cắn. */}
          <mask id={maskId}>
            <rect x="-6" y="-6" width="36" height="36" fill="white" />
            <circle
              cx="18"
              cy="7"
              r="6.5"
              fill="black"
              className={ease}
              style={{
                transformBox: "fill-box",
                transformOrigin: "center",
                transform: dark ? "translate(0px, 0px) scale(1)" : "translate(14px, -14px) scale(0.6)",
              }}
            />
          </mask>
        </defs>

        {/* Đĩa tròn: mặt trời nhỏ, thành mặt trăng to hơn và nghiêng nhẹ */}
        <g mask={`url(#${maskId})`}>
          <circle
            cx="12"
            cy="12"
            r="5"
            fill="currentColor"
            className={ease}
            style={{
              transformBox: "fill-box",
              transformOrigin: "center",
              transform: dark ? "scale(1.75) rotate(-25deg)" : "scale(1) rotate(0deg)",
            }}
          />
        </g>

        {/* Tia nắng: xoay và thu nhỏ biến mất khi sang tối, xoay ngược trở lại khi sang sáng */}
        <g
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className={ease}
          style={{
            transformBox: "fill-box",
            transformOrigin: "center",
            transform: dark ? "rotate(90deg) scale(0.2)" : "rotate(0deg) scale(1)",
            opacity: dark ? 0 : 1,
          }}
        >
          <line x1="12" y1="1.5" x2="12" y2="3.5" />
          <line x1="12" y1="20.5" x2="12" y2="22.5" />
          <line x1="1.5" y1="12" x2="3.5" y2="12" />
          <line x1="20.5" y1="12" x2="22.5" y2="12" />
          <line x1="4.6" y1="4.6" x2="6" y2="6" />
          <line x1="18" y1="18" x2="19.4" y2="19.4" />
          <line x1="4.6" y1="19.4" x2="6" y2="18" />
          <line x1="18" y1="6" x2="19.4" y2="4.6" />
        </g>
      </svg>
    </button>
  );
}
