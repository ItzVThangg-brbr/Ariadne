import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ErrorPanel } from "@/components/community/error-panel";
import { GridSkeleton } from "@/components/community/grid-skeleton";
import { SiteMapLoader, type MapSite } from "@/components/community/site-map-loader";
import { SitePicker } from "@/components/community/site-picker";
import { SpecimenFilters } from "@/components/community/specimen-filters";
import { SpecimenGrid } from "@/components/community/specimen-grid";
import { communityHref } from "@/components/community/urls";
import { PageHeader } from "@/components/page-header";
import { Reveal } from "@/components/reveal";
import { buttonVariants } from "@/components/ui/button";
import { getActor } from "@/lib/data/actor";
import { listSites } from "@/lib/data/sites";
import { listPublished } from "@/lib/data/specimens";
import type { Actor, Site } from "@/lib/data/types";

export const metadata: Metadata = { title: "Cộng đồng" };

type SearchParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  const t = s?.trim();
  return t ? t.slice(0, 100) : undefined;
}

export default async function CommunityPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const siteParam = first(sp.site);
  const q = first(sp.q);
  const category = first(sp.category);
  const period = first(sp.period);

  // Kiểm tra lại ở server, không chỉ tin vào middleware.
  const actor = await getActor().catch(() => null);

  let sites: Site[] | null = null;
  try {
    sites = await listSites(actor);
  } catch (error) {
    console.error("[community] listSites", error);
  }

  const header = (
    <PageHeader
      title="Bảo tàng cộng đồng"
      description="Chọn một di chỉ trên bản đồ để xem các hiện vật đã được đăng, mới nhất trước."
    />
  );

  if (!actor) {
    return (
      <>
        {header}
        <div className="glass flex flex-col items-center gap-3 p-10 text-center">
          <p className="font-heading text-lg font-semibold">Đăng nhập để xem bảo tàng cộng đồng</p>
          <Link href="/auth" className={buttonVariants({ size: "lg" })}>
            Đăng nhập
          </Link>
        </div>
      </>
    );
  }

  if (!sites) {
    return (
      <>
        {header}
        <ErrorPanel message="Không tải được danh sách di chỉ. Vui lòng thử lại sau ít phút." />
      </>
    );
  }

  // Có từ khóa/bộ lọc mà chưa chọn di chỉ thì mặc định tìm trong mọi di chỉ (để liên kết chia sẻ không trông như hỏng).
  const effectiveSite = siteParam ?? (q || category || period ? "all" : undefined);
  const selectedSite =
    effectiveSite && effectiveSite !== "all" && effectiveSite !== "unknown"
      ? (sites.find((s) => s.slug === effectiveSite || s.id === effectiveSite) ?? null)
      : null;
  const group: string | null =
    effectiveSite === "all" || effectiveSite === "unknown" ? effectiveSite : selectedSite ? selectedSite.slug : null;
  const siteNotFound = Boolean(effectiveSite) && group === null;

  const mapSites: MapSite[] = sites
    .filter((s) => s.locationKnown && s.lat !== null && s.lng !== null)
    .map((s) => ({ slug: s.slug, name: s.name, lat: s.lat as number, lng: s.lng as number, specimenCount: s.specimenCount }));
  const exact = sites.some((s) => s.coordsExact);
  const note = exact
    ? "Bạn là nhà khảo cổ nên đang thấy tọa độ thật của di chỉ. Người khác chỉ thấy vị trí đã làm tròn."
    : "Vị trí trên bản đồ được làm tròn để bảo vệ di chỉ.";

  // siteId truyền cho lớp dữ liệu: id di chỉ, "unknown" hoặc bỏ trống (mọi di chỉ)
  const siteId = group === "unknown" ? "unknown" : selectedSite?.id;
  const heading =
    group === "all"
      ? "Mới nhất từ mọi di chỉ"
      : group === "unknown"
        ? "Hiện vật chưa rõ vị trí"
        : selectedSite
          ? selectedSite.name
          : null;

  return (
    <>
      {header}
      <div className="space-y-6">
        <Reveal>
          <SiteMapLoader sites={mapSites} selectedSlug={selectedSite?.slug ?? null} note={note} />
        </Reveal>

        <SitePicker sites={sites} selected={group} />

        {siteNotFound && (
          <p role="status" className="glass p-4 text-sm text-muted-foreground">
            Không tìm thấy di chỉ này. Hãy chọn một di chỉ trong danh sách.
          </p>
        )}

        {group === null ? (
          !siteNotFound && (
            <p className="py-6 text-center text-muted-foreground">
              Bấm vào một điểm trên bản đồ hoặc chọn di chỉ trong danh sách để xem hiện vật.
            </p>
          )
        ) : (
          <section aria-labelledby="group-title" className="space-y-4">
            <div>
              <h2 id="group-title" className="font-heading text-xl font-semibold">
                {heading}
              </h2>
              {selectedSite?.description && (
                <p className="mt-1 text-sm text-muted-foreground">{selectedSite.description}</p>
              )}
            </div>
            <SpecimenFilters site={group} q={q} category={category} period={period} />
            <Suspense key={`${group}|${q}|${category}|${period}`} fallback={<GridSkeleton />}>
              <SpecimenSection
                actor={actor}
                group={group}
                siteId={siteId}
                q={q}
                category={category}
                period={period}
              />
            </Suspense>
          </section>
        )}

        <Reveal>
          <div className="glass flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-heading text-lg font-semibold">Cùng đóng góp</h2>
              <p className="text-sm text-muted-foreground">
                Bạn có hình ảnh, tư liệu hoặc câu chuyện về di sản? Gửi lên để nhà khảo cổ kiểm duyệt và công khai.
              </p>
            </div>
            <Link href="/community/contribute" className={buttonVariants({ size: "lg", className: "min-h-11 shrink-0" })}>
              <Plus /> Đóng góp
            </Link>
          </div>
        </Reveal>
      </div>
    </>
  );
}

interface SectionProps {
  actor: Actor;
  group: string;
  siteId: string | undefined;
  q?: string;
  category?: string;
  period?: string;
}

/** Lấy trang đầu của lưới hiện vật; lỗi thì hiện thông báo thân thiện chứ không làm sập trang. */
async function SpecimenSection({ actor, group, siteId, q, category, period }: SectionProps) {
  let page;
  try {
    page = await listPublished({ siteId, q, category, period }, actor);
  } catch (error) {
    console.error("[community] listPublished", error);
    return <ErrorPanel message="Không tải được danh sách hiện vật. Vui lòng thử lại." />;
  }
  return (
    <SpecimenGrid
      initial={page}
      siteId={siteId}
      q={q}
      category={category}
      period={period}
      clearHref={communityHref({ site: group })}
      hasFilters={Boolean(q || category || period)}
    />
  );
}
