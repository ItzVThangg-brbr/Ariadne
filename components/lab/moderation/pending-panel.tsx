"use client";

import Link from "next/link";
import { ExternalLink, Inbox, Pencil } from "lucide-react";
import { SmartImage } from "@/components/smart-image";
import { buttonVariants } from "@/components/ui/button";
import { DecisionButtons } from "@/components/lab/moderation/decision-buttons";
import { formatDateTime } from "@/components/lab/moderation/format";
import { EmptyState } from "@/components/lab/moderation/section-state";
import type { Specimen } from "@/lib/data/types";
import { cn } from "@/lib/utils";

interface PendingPanelProps {
  items: Specimen[];
  /** Gọi khi một bài đã được duyệt hoặc từ chối để bỏ khỏi danh sách. */
  onResolved: (id: string) => void;
}

export function PendingPanel({ items, onResolved }: PendingPanelProps) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Inbox />}
        title="Không còn bài chờ duyệt"
        hint="Khi thành viên gửi đóng góp mới, bài sẽ hiện ở đây."
      />
    );
  }

  return (
    <ul className="space-y-3" aria-label="Đóng góp đang chờ duyệt">
      {items.map((s) => {
        const image = s.images.find((i) => i.isPrimary) ?? s.images[0];
        const facts = [s.category, s.material, s.period, s.siteName ?? "Chưa rõ di chỉ"].filter(Boolean);
        return (
          <li key={s.id} className="glass flex flex-col gap-4 p-4 sm:flex-row sm:p-5">
            {image ? (
              <SmartImage
                src={image.url}
                alt={image.alt || `Ảnh hiện vật ${s.name}`}
                className="h-40 w-full shrink-0 rounded-xl sm:size-28"
              />
            ) : (
              <div className="flex h-40 w-full shrink-0 items-center justify-center rounded-xl bg-secondary/60 text-xs text-muted-foreground sm:size-28">
                Chưa có ảnh
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-xs text-muted-foreground">{s.code}</p>
              <h3 className="font-heading text-base font-semibold break-words">{s.name}</h3>
              <p className="text-sm text-muted-foreground">
                Đóng góp bởi <span className="font-medium text-foreground">{s.authorName}</span> · gửi lúc{" "}
                {formatDateTime(s.updatedAt)}
              </p>
              {facts.length > 0 && <p className="text-sm">{facts.join(" · ")}</p>}
              {s.description && <p className="line-clamp-2 text-sm text-muted-foreground">{s.description}</p>}
            </div>

            <div className="flex flex-wrap content-start items-start gap-2 sm:w-44 sm:flex-col sm:items-stretch">
              <DecisionButtons specimenId={s.id} specimenName={s.name} expectedUpdatedAt={s.updatedAt} onDone={() => onResolved(s.id)} />
              <Link
                href={`/lab/moderation/${s.id}`}
                className={cn(buttonVariants({ variant: "outline" }), "sm:justify-center")}
              >
                <Pencil aria-hidden /> Sửa
              </Link>
              <Link
                href={`/community/${s.id}`}
                className={cn(buttonVariants({ variant: "ghost" }), "sm:justify-center")}
              >
                <ExternalLink aria-hidden /> Xem đầy đủ
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
