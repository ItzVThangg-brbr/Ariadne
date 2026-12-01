"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, Info } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GUIDE } from "@/lib/site-content";
import { cn } from "@/lib/utils";

// Nút tab tự có nền và bóng khi được chọn (từ component gốc); tắt hết để chỉ còn viên cam trượt phía sau.
const triggerClass =
  "relative z-10 h-9 rounded-full px-4 font-bold transition-colors duration-300 data-active:bg-transparent data-active:text-primary-foreground data-active:hover:text-primary-foreground data-active:shadow-none group-data-[variant=default]/tabs-list:data-active:shadow-none dark:data-active:border-transparent dark:data-active:bg-transparent dark:data-active:text-primary-foreground";

/**
 * Hướng dẫn theo vai trò. Khi đổi vai trò:
 * - viên cam trượt (đổi cả độ rộng) sang tab mới;
 * - nội dung trượt vào từ phía tab mới nằm (sang phải thì vào từ phải, sang trái thì vào từ trái);
 * - khung nội dung co giãn mượt theo chiều cao mới, các bước hiện lần lượt.
 */
export function GuideTabs() {
  const [value, setValue] = useState<string>(GUIDE[0].id);
  // Hướng trượt của nội dung: true = vào từ phải (sang tab đứng sau), false = vào từ trái.
  const [fromRight, setFromRight] = useState(true);
  const index = GUIDE.findIndex((g) => g.id === value);

  // Viên cam: đo vị trí và độ rộng của tab đang chọn.
  const listRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const el = listRef.current?.querySelector<HTMLElement>("[data-active]");
      setPill(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [value]);

  // Chiều cao khung nội dung: đo để co giãn mượt.
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelHeight, setPanelHeight] = useState<number>();
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setPanelHeight(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const current = GUIDE[index];

  return (
    <Tabs
      value={value}
      onValueChange={(v) => {
        const next = String(v);
        setFromRight(GUIDE.findIndex((g) => g.id === next) > index);
        setValue(next);
      }}
      className="gap-4"
    >
      <TabsList
        ref={listRef}
        // Component gốc ép cao h-8 theo biến thể, nên phải ghi đè đúng biến thể đó.
        className="glass relative w-full flex-wrap justify-start gap-1 rounded-full p-1.5 group-data-horizontal/tabs:h-auto sm:w-fit"
      >
        <span
          aria-hidden
          className="absolute top-1.5 bottom-1.5 left-0 rounded-full bg-primary shadow-[0_6px_16px_rgba(180,83,42,0.35)] transition-[transform,width,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{ width: pill?.w ?? 0, opacity: pill ? 1 : 0, transform: `translateX(${pill?.x ?? 0}px)` }}
        />
        {GUIDE.map((g) => (
          <TabsTrigger key={g.id} value={g.id} className={triggerClass}>
            {g.label}
          </TabsTrigger>
        ))}
      </TabsList>

      <div
        style={{ height: panelHeight }}
        className="-mx-1 -my-1 overflow-hidden px-1 py-1 transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
      >
        <div ref={panelRef}>
          <TabsContent
            key={value}
            value={value}
            className={cn(
              "animate-in fade-in duration-500 motion-reduce:animate-none",
              fromRight ? "slide-in-from-right-10" : "slide-in-from-left-10",
            )}
          >
            <div className="glass space-y-4 p-5 sm:p-6">
              <ol className="space-y-3">
                {current.steps.map((s, i) => (
                  <li
                    key={s}
                    style={{ animationDelay: `${120 + i * 80}ms` }}
                    className="animate-in fade-in slide-in-from-bottom-2 flex gap-3 fill-mode-both duration-500 motion-reduce:animate-none"
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                      {i + 1}
                    </span>
                    <span className="pt-0.5 leading-relaxed">{s}</span>
                  </li>
                ))}
              </ol>
              {"note" in current && current.note && (
                <p className="flex gap-2 rounded-xl bg-secondary/70 p-3 text-sm leading-relaxed">
                  <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> {current.note}
                </p>
              )}
              <Link href={current.cta.href} className={cn(buttonVariants(), "rounded-full px-5")}>
                {current.cta.label} <ArrowRight />
              </Link>
            </div>
          </TabsContent>
        </div>
      </div>
    </Tabs>
  );
}
