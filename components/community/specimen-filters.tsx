"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { FilterSelect } from "@/components/filter-select";
import { communityHref, type CommunityParams } from "@/components/community/urls";
import { CATEGORIES, PERIODS } from "@/lib/taxonomy";

const ALL = "all";

const categoryItems = [{ value: ALL, label: "Mọi loại hình" }, ...CATEGORIES.map((c) => ({ value: c, label: c }))];
const periodItems = [{ value: ALL, label: "Mọi thời kỳ" }, ...PERIODS.map((p) => ({ value: p, label: p }))];

/** Tìm kiếm (debounce) và lọc; trạng thái nằm trên URL, đổi bằng router.replace. */
export function SpecimenFilters({ site, q, category, period }: CommunityParams & { site: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(q ?? "");
  // Đồng bộ ô tìm khi URL đổi từ bên ngoài (nút Back), nhưng không ghi đè lúc đang gõ.
  const [seenUrlQ, setSeenUrlQ] = useState(q ?? "");
  const [pushedQ, setPushedQ] = useState(q ?? "");
  if ((q ?? "") !== seenUrlQ) {
    setSeenUrlQ(q ?? "");
    if ((q ?? "") !== pushedQ) {
      setQuery(q ?? "");
      setPushedQ(q ?? "");
    }
  }

  const go = (next: CommunityParams) => {
    startTransition(() => router.replace(communityHref({ site, q, category, period, ...next }), { scroll: false }));
  };

  useEffect(() => {
    const value = query.trim();
    if (value === (q ?? "")) return;
    const timer = setTimeout(() => {
      setPushedQ(value);
      startTransition(() =>
        router.replace(communityHref({ site, q: value, category, period }), { scroll: false }),
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [query, q, site, category, period, router]);

  return (
    <div className="glass grid gap-3 p-3.5 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
      <div className="relative sm:col-span-2 lg:col-span-1">
        <Search className="pointer-events-none absolute top-3 left-2.5 size-4 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          aria-label="Tìm hiện vật"
          placeholder="Tìm: trong dong, thanh hoa... (không cần dấu)"
          className="h-10 pl-8"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {pending && (
          <Loader2 className="absolute top-3 right-2.5 size-4 animate-spin text-muted-foreground" aria-hidden />
        )}
      </div>
      <FilterSelect
        label="Lọc theo loại hình"
        value={category ?? ALL}
        onChange={(v) => go({ category: v === ALL ? undefined : v })}
        items={categoryItems}
      />
      <FilterSelect
        label="Lọc theo thời kỳ"
        value={period ?? ALL}
        onChange={(v) => go({ period: v === ALL ? undefined : v })}
        items={periodItems}
      />
      <p className="sr-only" role="status" aria-live="polite">
        {pending ? "Đang tìm hiện vật" : ""}
      </p>
    </div>
  );
}
