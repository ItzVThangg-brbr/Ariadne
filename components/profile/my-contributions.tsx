"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, PackageOpen, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SmartImage } from "@/components/smart-image";
import { StatusBadge } from "@/components/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { deleteContributionAction, submitDraftAction } from "@/lib/actions/contribute";
import type { Specimen } from "@/lib/data/types";
import { cn } from "@/lib/utils";

// Cố định múi giờ để server và trình duyệt cho cùng một kết quả (tránh lệch khi hydrate).
const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" });

function formatDate(iso: string) {
  const time = Date.parse(iso);
  return Number.isNaN(time) ? "" : dateFormat.format(time);
}

/** Danh sách "Đóng góp của tôi": mọi hiện vật của chính người dùng, kèm thao tác theo trạng thái. */
export function MyContributions({ items, role }: { items: Specimen[]; role: "member" | "expert" }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const expert = role === "expert";

  async function submit(item: Specimen) {
    setBusyId(item.id);
    try {
      const result = await submitDraftAction(item.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.data.status === "approved" ? "Đã đăng hiện vật" : "Đã gửi duyệt");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function remove(item: Specimen) {
    const result = await deleteContributionAction(item.id);
    if (!result.ok) {
      toast.error(result.error);
      // Ném lỗi để hộp xác nhận giữ nguyên, người dùng có thể thử lại.
      throw new Error(result.error);
    }
    toast.success("Đã xóa bài");
    router.refresh();
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-white/40 p-8 text-center">
        <PackageOpen className="size-8 text-muted-foreground" aria-hidden />
        <div className="space-y-1">
          <p className="font-medium">Bạn chưa có đóng góp nào</p>
          <p className="text-sm text-muted-foreground">Chia sẻ hiện vật đầu tiên để mọi người cùng khám phá.</p>
        </div>
        <Link href="/community/contribute" className={cn(buttonVariants())}>
          <Plus aria-hidden /> Đóng góp hiện vật
        </Link>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {items.map((item) => {
        const cover = item.images.find((img) => img.isPrimary) ?? item.images[0];
        const busy = busyId === item.id;
        const editable = item.status === "draft" || item.status === "rejected";
        return (
          <li key={item.id} className="glass-strong rounded-xl p-3 sm:p-4">
            <div className="flex gap-3">
              {cover ? (
                <SmartImage
                  src={cover.url}
                  alt={cover.alt || `Ảnh của ${item.name}`}
                  compact
                  className="size-16 shrink-0 rounded-lg sm:size-20"
                />
              ) : (
                <div
                  className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-secondary/60 text-xs text-muted-foreground sm:size-20"
                  aria-label="Chưa có ảnh"
                >
                  Chưa có ảnh
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Link
                    href={`/community/${item.id}`}
                    className="rounded-sm font-heading font-semibold break-words hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    {item.name}
                  </Link>
                  <StatusBadge status={item.status} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {item.code} · Cập nhật {formatDate(item.updatedAt)}
                  {item.status === "approved" && ` · ${item.likeCount} lượt thích · ${item.commentCount} bình luận`}
                </p>
                {item.status === "pending" && (
                  <p className="text-sm text-muted-foreground">Đang chờ nhà khảo cổ xem xét.</p>
                )}
              </div>
            </div>

            {item.status === "rejected" && (
              <div className="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm">
                <p className="font-medium text-destructive">Lý do từ chối</p>
                <p className="mt-0.5 break-words">{item.rejectedReason || "Nhà khảo cổ chưa ghi rõ lý do."}</p>
              </div>
            )}

            {editable && (
              <div className="mt-3 flex flex-wrap gap-2">
                {item.status === "draft" ? (
                  <>
                    <Button size="sm" onClick={() => void submit(item)} disabled={busy} aria-busy={busy}>
                      {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
                      {expert ? "Đăng ngay" : "Gửi duyệt"}
                    </Button>
                    <Link
                      href={`/community/contribute?edit=${item.id}`}
                      className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
                    >
                      <Pencil aria-hidden /> Sửa
                    </Link>
                  </>
                ) : (
                  <Link href={`/community/contribute?edit=${item.id}`} className={cn(buttonVariants({ size: "sm" }))}>
                    <Pencil aria-hidden /> Sửa và gửi lại
                  </Link>
                )}
                <ConfirmDialog
                  trigger={
                    <Button size="sm" variant="ghost" disabled={busy}>
                      <Trash2 aria-hidden /> Xóa
                    </Button>
                  }
                  title={`Xóa “${item.name}”?`}
                  description="Bài và các ảnh kèm theo sẽ bị xóa vĩnh viễn, không khôi phục được."
                  confirmLabel="Xóa bài"
                  destructive
                  onConfirm={() => remove(item)}
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
