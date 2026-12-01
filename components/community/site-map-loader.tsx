"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { communityHref } from "@/components/community/urls";

export interface MapSite {
  slug: string;
  name: string;
  lat: number;
  lng: number;
  specimenCount: number;
}

// Leaflet cần window nên chỉ tải ở trình duyệt.
const SiteMap = dynamic(() => import("@/components/community/site-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-2xl" />,
});

interface SiteMapLoaderProps {
  sites: MapSite[];
  selectedSlug: string | null;
  /** Ghi chú dưới bản đồ (làm tròn hay tọa độ thật). */
  note: string;
}

export function SiteMapLoader({ sites, selectedSlug, note }: SiteMapLoaderProps) {
  const router = useRouter();

  return (
    <div className="glass overflow-hidden p-2">
      <div className="h-[52vh] min-h-72 sm:h-[420px]">
        {sites.length > 0 ? (
          <SiteMap sites={sites} selectedSlug={selectedSlug} onSelect={(slug) => router.push(communityHref({ site: slug }))} />
        ) : (
          <div className="flex h-full items-center justify-center rounded-2xl bg-secondary/50 p-4 text-center text-sm text-muted-foreground">
            Chưa có di chỉ nào có vị trí để hiện trên bản đồ. Hãy chọn trong danh sách bên dưới.
          </div>
        )}
      </div>
      <p className="px-2 pt-2 pb-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}
