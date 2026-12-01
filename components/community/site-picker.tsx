import Link from "next/link";
import { Globe2, MapPin, MapPinOff } from "lucide-react";
import { communityHref } from "@/components/community/urls";
import type { Site } from "@/lib/data/types";
import { cn } from "@/lib/utils";

interface SitePickerProps {
  sites: Site[];
  /** slug di chỉ, "unknown", "all" hoặc null. */
  selected: string | null;
}

const chipBase =
  "glass glass-lift flex min-h-11 shrink-0 snap-start items-center gap-2 rounded-xl px-3.5 py-2 text-left text-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

function chipState(active: boolean) {
  return cn(chipBase, active && "border-primary/60 bg-primary/10 ring-2 ring-primary/40");
}

/** Danh sách chọn di chỉ (không cần bản đồ): dùng được bằng bàn phím và trên điện thoại. */
export function SitePicker({ sites, selected }: SitePickerProps) {
  const known = sites.filter((s) => s.locationKnown);
  const unknownSites = sites.filter((s) => !s.locationKnown);

  return (
    <div className="space-y-3">
      <nav aria-label="Chọn di chỉ" className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        <ul className="flex snap-x gap-2.5">
          <li className="flex shrink-0">
            <Link
              href={communityHref({ site: "all" })}
              className={chipState(selected === "all")}
              aria-current={selected === "all" ? "page" : undefined}
            >
              <Globe2 className="size-4 shrink-0 text-primary" aria-hidden />
              <span className="font-medium">Mới nhất từ mọi di chỉ</span>
            </Link>
          </li>
          {known.map((s) => (
            <li key={s.id} className="flex shrink-0">
              <Link
                href={communityHref({ site: s.slug })}
                className={chipState(selected === s.slug)}
                aria-current={selected === s.slug ? "page" : undefined}
              >
                <MapPin className="size-4 shrink-0 text-primary" aria-hidden />
                <span>
                  <span className="block font-medium whitespace-nowrap">{s.name}</span>
                  <span className="block text-xs whitespace-nowrap text-muted-foreground">
                    {s.province ? `${s.province} · ` : ""}
                    {s.specimenCount} hiện vật
                  </span>
                </span>
              </Link>
            </li>
          ))}
          <li className="flex shrink-0">
            <Link
              href={communityHref({ site: "unknown" })}
              className={chipState(selected === "unknown")}
              aria-current={selected === "unknown" ? "page" : undefined}
            >
              <MapPinOff className="size-4 shrink-0 text-primary" aria-hidden />
              <span className="font-medium whitespace-nowrap">Chưa rõ vị trí</span>
            </Link>
          </li>
        </ul>
      </nav>

      {selected === "unknown" && unknownSites.length > 0 && (
        <div className="glass p-3.5">
          <p className="mb-2 text-sm font-medium">Các di chỉ chưa rõ vị trí</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {unknownSites.map((s) => (
              <li key={s.id}>
                <Link
                  href={communityHref({ site: s.slug })}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-background/60 px-3 py-2 text-sm hover:bg-background focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <span>
                    <span className="block font-medium">{s.name}</span>
                    {s.province && <span className="block text-xs text-muted-foreground">{s.province}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{s.specimenCount} hiện vật</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
