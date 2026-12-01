import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = ["Chụp ảnh", "AI phân tích", "Xem lại và lưu"] as const;

/** Thanh bước của /lab/capture (chỉ hiển thị tiến trình, không bấm nhảy bước). */
export function StepBar({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="glass mb-5 flex items-center gap-2 rounded-2xl p-3 sm:gap-3 sm:p-4" aria-label="Các bước chụp mẫu">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li
            key={label}
            aria-current={active ? "step" : undefined}
            className={cn("flex min-w-0 flex-1 items-center gap-2", i < STEPS.length - 1 && "after:ml-1 after:h-px after:flex-1 after:bg-border")}
          >
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors",
                done && "border-primary bg-primary text-primary-foreground",
                active && "border-primary bg-primary/10 text-primary",
                !done && !active && "border-border text-muted-foreground",
              )}
            >
              {done ? <Check className="size-4" aria-hidden /> : n}
              {done && <span className="sr-only">Đã xong</span>}
            </span>
            <span
              className={cn(
                "truncate text-sm font-medium",
                // Điện thoại chỉ hiện nhãn của bước hiện tại để không bị chật.
                !active && "hidden sm:inline",
                active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
