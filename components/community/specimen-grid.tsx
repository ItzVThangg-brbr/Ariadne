"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Reveal } from "@/components/reveal";
import { SpecimenCard } from "@/components/specimen-card";
import { LearnDialog } from "@/components/community/learn-dialog";
import { loadMoreSpecimens } from "@/lib/actions/community";
import type { Page, Specimen } from "@/lib/data/types";

interface SpecimenGridProps {
  initial: Page<Specimen>;
  /** Tham số lọc để tải trang tiếp theo (siteId là id di chỉ, "unknown" hoặc bỏ trống). */
  siteId?: string;
  q?: string;
  category?: string;
  period?: string;
  /** Đường dẫn "xóa bộ lọc" giữ nguyên di chỉ. */
  clearHref: string;
  hasFilters: boolean;
}

/** Lưới thẻ hiện vật + nút Tải thêm. Component được đặt key theo URL nên state tự đặt lại khi đổi nhóm/bộ lọc. */
export function SpecimenGrid({ initial, siteId, q, category, period, clearHref, hasFilters }: SpecimenGridProps) {
  const [items, setItems] = useState(initial.items);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const loadMore = () => {
    if (!cursor) return;
    setError(null);
    startTransition(async () => {
      const res = await loadMoreSpecimens({ siteId, q, category, period, cursor });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setItems((prev) => {
        const seen = new Set(prev.map((s) => s.id));
        return [...prev, ...res.data.items.filter((s) => !seen.has(s.id))];
      });
      setCursor(res.data.nextCursor);
    });
  };

  if (items.length === 0) {
    return (
      <div className="glass flex flex-col items-center gap-3 p-10 text-center">
        <p className="font-heading text-lg font-semibold">
          {hasFilters ? "Không tìm thấy hiện vật phù hợp" : "Chưa có hiện vật ở đây"}
        </p>
        <p className="max-w-md text-sm text-muted-foreground">
          {hasFilters
            ? "Thử đổi từ khóa hoặc bỏ bớt bộ lọc."
            : "Hãy là người đầu tiên đóng góp hiện vật cho nhóm này."}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {hasFilters && (
            <Link href={clearHref} className={buttonVariants({ variant: "outline", size: "lg" })}>
              Xóa bộ lọc
            </Link>
          )}
          <Link href="/community/contribute" className={buttonVariants({ size: "lg" })}>
            <Plus /> Đóng góp
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((s, i) => (
          <li key={s.id}>
            <Reveal delay={Math.min(i % 12, 5) * 60} className="flex h-full flex-col gap-2">
              <div className="flex-1">
                <SpecimenCard specimen={s} />
              </div>
              <LearnDialog specimen={s} />
            </Reveal>
          </li>
        ))}
      </ul>

      {error && (
        <p role="alert" className="text-center text-sm text-destructive">
          {error}
        </p>
      )}
      {cursor && (
        <div className="flex justify-center">
          <Button variant="outline" size="lg" className="min-h-11 px-6" disabled={pending} onClick={loadMore}>
            {pending ? "Đang tải..." : error ? "Thử lại" : "Tải thêm"}
          </Button>
        </div>
      )}
    </div>
  );
}
