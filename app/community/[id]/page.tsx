import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck, FileText, Info, MapPin, Pencil } from "lucide-react";
import { LearnDialog } from "@/components/community/learn-dialog";
import { SpecimenChat } from "@/components/chat/specimen-chat";
import { ActionBar } from "@/components/specimen-detail/action-bar";
import { Comments } from "@/components/specimen-detail/comments";
import { SpecimenGallery } from "@/components/specimen-detail/gallery";
import { InfoTable } from "@/components/specimen-detail/info-table";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { getActor, getSite, getSpecimen, listComments } from "@/lib/data";
import { cn } from "@/lib/utils";

// Dùng cache để generateMetadata và trang chỉ đọc dữ liệu một lần trong cùng một yêu cầu.
const loadSpecimen = cache(async (id: string) => {
  const actor = await getActor();
  const specimen = await getSpecimen(id, actor);
  return { actor, specimen };
});

export async function generateMetadata({ params }: PageProps<"/community/[id]">): Promise<Metadata> {
  const { id } = await params;
  const { specimen } = await loadSpecimen(id);
  return { title: specimen?.name ?? "Hiện vật" };
}

export default async function SpecimenPage({ params }: PageProps<"/community/[id]">) {
  const { id } = await params;
  const { actor, specimen } = await loadSpecimen(id);

  // Không có hoặc không đủ quyền xem thì coi như không tồn tại (getSpecimen đã kiểm tra quyền).
  if (!actor || !specimen) notFound();

  const [comments, site] = await Promise.all([
    listComments(specimen.id, actor),
    specimen.siteId ? getSite(specimen.siteId, actor) : Promise.resolve(null),
  ]);

  const isExpert = actor.role === "expert";
  const isAuthor = specimen.authorId === actor.id;
  const approved = specimen.status === "approved";

  return (
    <div className="space-y-4">
      <Link href="/community" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Quay lại cộng đồng
      </Link>

      {!approved && (
        <div role="status" className="glass flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 text-sm">
          <Info className="size-4 shrink-0 text-primary" aria-hidden />
          <StatusBadge status={specimen.status} />
          <span className="min-w-0 flex-1 basis-60">
            {specimen.status === "rejected"
              ? `Bài này bị từ chối${specimen.rejectedReason ? `. Lý do: ${specimen.rejectedReason}` : "."}`
              : specimen.status === "pending"
                ? "Bài này đang chờ nhà khảo cổ duyệt, chỉ tác giả và nhà khảo cổ xem được."
                : "Đây là bản nháp, chỉ tác giả và nhà khảo cổ xem được."}
          </span>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        <div className="lg:col-start-1 lg:row-start-1">
          <SpecimenGallery images={specimen.images} name={specimen.name} />
        </div>

        <aside className="glass-strong space-y-4 rounded-2xl p-4 sm:p-5 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold sm:text-3xl">{specimen.name}</h1>
            <div className="flex flex-wrap gap-1">
              {specimen.category && <Badge variant="secondary">{specimen.category}</Badge>}
              {specimen.period && <Badge variant="secondary">{specimen.period}</Badge>}
              {specimen.siteName && (
                <Badge variant="outline">
                  <MapPin aria-hidden /> {specimen.siteName}
                </Badge>
              )}
            </div>
          </div>

          <ActionBar
            specimenId={specimen.id}
            specimenName={specimen.name}
            initialLiked={specimen.likedByMe}
            initialLikeCount={specimen.likeCount}
            canLike={approved}
            canReport={!isAuthor}
          />

          <div className="flex flex-wrap gap-2">
            <LearnDialog specimen={specimen} className="w-auto" />
            <Link href={`/community/${specimen.id}/phieu`} className={cn(buttonVariants({ variant: "outline" }))}>
              <FileText aria-hidden /> Phiếu PDF / CSV
            </Link>
          </div>

          {isExpert && (
            <div className="flex flex-wrap gap-2">
              {isAuthor && (
                <Link href={`/lab/vault/${specimen.id}`} className={cn(buttonVariants({ variant: "outline" }))}>
                  <Pencil aria-hidden /> Sửa trong kho
                </Link>
              )}
              {specimen.status === "pending" && (
                <Link href="/lab/moderation" className={cn(buttonVariants({ variant: "outline" }))}>
                  <ClipboardCheck aria-hidden /> Đến kiểm duyệt
                </Link>
              )}
            </div>
          )}

          <InfoTable specimen={specimen} siteSlug={site?.slug ?? null} />
        </aside>

        <div className="lg:col-start-1 lg:row-start-2">
          <Comments specimenId={specimen.id} initial={comments} viewerId={actor.id} isExpert={isExpert} />
        </div>

        <div className="lg:col-start-1 lg:row-start-3">
          <SpecimenChat specimenId={specimen.id} specimenName={specimen.name} />
        </div>
      </div>
    </div>
  );
}
