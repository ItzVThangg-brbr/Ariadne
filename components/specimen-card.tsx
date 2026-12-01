import Link from "next/link";
import { Heart, MapPin, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SmartImage } from "@/components/smart-image";
import { StatusBadge } from "@/components/status-badge";
import type { Specimen } from "@/lib/data/types";

const dateFormat = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

interface SpecimenCardProps {
  specimen: Specimen;
  /** Hiện nhãn trạng thái (dùng ở kho riêng / đóng góp của tôi). */
  showStatus?: boolean;
}

export function SpecimenCard({ specimen, showStatus = false }: SpecimenCardProps) {
  const image = specimen.images.find((i) => i.isPrimary) ?? specimen.images[0];
  const dateIso = specimen.publishedAt ?? specimen.createdAt;

  return (
    <Link
      href={`/community/${specimen.id}`}
      className="group block h-full rounded-2xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <article className="glass glass-lift flex h-full flex-col overflow-hidden">
        <div className="relative">
          {image ? (
            <SmartImage
              src={image.url}
              alt={image.alt || specimen.name}
              compact
              className="aspect-[4/3] w-full"
            />
          ) : (
            <div className="flex aspect-[4/3] w-full items-center justify-center bg-secondary/60 text-xs text-muted-foreground">
              Chưa có ảnh
            </div>
          )}
          {showStatus && (
            <div className="absolute top-2 left-2 rounded-full bg-background/85">
              <StatusBadge status={specimen.status} />
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-1.5 p-3.5">
          <h3 className="font-heading text-base leading-snug font-semibold">{specimen.name}</h3>
          <p className="flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{specimen.siteName ?? "Chưa rõ vị trí"}</span>
          </p>
          {(specimen.period || specimen.category) && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {specimen.period && <Badge variant="secondary">{specimen.period}</Badge>}
              {specimen.category && <Badge variant="secondary">{specimen.category}</Badge>}
            </div>
          )}
          <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-xs text-muted-foreground">
            <time dateTime={dateIso}>{dateFormat.format(new Date(dateIso))}</time>
            <span className="flex items-center gap-3">
              <span className="flex items-center gap-1" aria-label={`${specimen.likeCount} lượt thích`}>
                <Heart className="size-3.5" aria-hidden /> {specimen.likeCount}
              </span>
              <span className="flex items-center gap-1" aria-label={`${specimen.commentCount} bình luận`}>
                <MessageCircle className="size-3.5" aria-hidden /> {specimen.commentCount}
              </span>
            </span>
          </div>
        </div>
      </article>
    </Link>
  );
}
