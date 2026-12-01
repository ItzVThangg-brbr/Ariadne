"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImageIcon, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SmartImage } from "@/components/smart-image";
import type { SpecimenImage } from "@/lib/data/types";
import { cn } from "@/lib/utils";

/** Thư viện ảnh: ảnh chính lớn, dải ảnh nhỏ, bấm để phóng to (lightbox). */
export function SpecimenGallery({ images, name }: { images: SpecimenImage[]; name: string }) {
  // Ảnh chính đứng đầu, còn lại theo thứ tự position.
  const sorted = [...images].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.position - b.position);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const touchX = useRef<number | null>(null);

  const count = sorted.length;
  const current = Math.min(index, Math.max(count - 1, 0));

  const go = useCallback(
    (step: number) => {
      if (count > 0) setIndex((i) => (Math.min(i, count - 1) + step + count) % count);
    },
    [count],
  );

  // Phím mũi tên trái/phải khi lightbox mở (Esc do Dialog tự xử lý).
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  if (count === 0) {
    return (
      <div className="glass flex aspect-[4/3] flex-col items-center justify-center gap-2 text-muted-foreground">
        <ImageIcon className="size-8 opacity-60" aria-hidden />
        <p className="text-sm">Hiện vật này chưa có ảnh.</p>
      </div>
    );
  }

  const active = sorted[current];
  const altOf = (img: SpecimenImage, i: number) => img.alt || `${name}, ảnh ${i + 1}`;

  function onTouchEnd(e: React.TouchEvent) {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Phóng to ảnh ${current + 1} trên ${count}`}
        className="glass group relative block aspect-[4/3] w-full overflow-hidden p-0 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <SmartImage src={active.url} alt={altOf(active, current)} className="size-full" priority />
        <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-xs text-[#fff] backdrop-blur-sm transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
          <Maximize2 className="size-3.5" aria-hidden /> Phóng to
        </span>
      </button>

      {count > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Ảnh thu nhỏ">
          {sorted.map((img, i) => (
            <li key={img.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Xem ảnh ${i + 1}`}
                aria-current={i === current}
                className={cn(
                  "block size-16 overflow-hidden rounded-lg ring-2 ring-transparent transition focus-visible:ring-ring/60 focus-visible:outline-none sm:size-20",
                  i === current ? "ring-primary" : "opacity-75 hover:opacity-100",
                )}
              >
                <SmartImage src={img.url} alt="" compact className="size-full" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-1rem)] gap-2 bg-black/90 p-2 text-[#fff] ring-white/10 sm:max-w-4xl">
          <DialogTitle className="sr-only">{`Ảnh hiện vật: ${name}`}</DialogTitle>
          <DialogDescription className="sr-only">Dùng phím mũi tên trái phải để chuyển ảnh, Esc để đóng.</DialogDescription>
          <div
            className="relative h-[70vh] w-full"
            onTouchStart={(e) => {
              touchX.current = e.touches[0].clientX;
            }}
            onTouchEnd={onTouchEnd}
          >
            <SmartImage src={active.url} alt={altOf(active, current)} fit="contain" className="size-full bg-transparent" />
            {count > 1 && (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-lg"
                  aria-label="Ảnh trước"
                  onClick={() => go(-1)}
                  className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full opacity-90"
                >
                  <ChevronLeft />
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-lg"
                  aria-label="Ảnh sau"
                  onClick={() => go(1)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full opacity-90"
                >
                  <ChevronRight />
                </Button>
              </>
            )}
          </div>
          <p className="text-center text-sm text-[rgba(255,255,255,0.8)]" aria-live="polite">
            {current + 1}/{count}
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
