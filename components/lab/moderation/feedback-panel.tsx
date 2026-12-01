"use client";

import { useState } from "react";
import { Loader2, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { formatDateTime } from "@/components/lab/moderation/format";
import { EmptyState } from "@/components/lab/moderation/section-state";
import { Button } from "@/components/ui/button";
import { loadMoreFeedbackAction } from "@/lib/actions/moderation";
import type { FeedbackEntry, Page } from "@/lib/data/types";

interface FeedbackPanelProps {
  items: FeedbackEntry[];
  nextCursor: string | null;
  /** Nhận trang kế tiếp để nối vào danh sách ở component cha. */
  onLoaded: (page: Page<FeedbackEntry>) => void;
}

export function FeedbackPanel({ items, nextCursor, onLoaded }: FeedbackPanelProps) {
  const [loading, setLoading] = useState(false);

  async function loadMore() {
    if (!nextCursor) return;
    setLoading(true);
    try {
      const result = await loadMoreFeedbackAction(nextCursor);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      onLoaded(result.data);
    } catch {
      toast.error("Không tải thêm được, vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<MessageSquare />}
        title="Chưa có góp ý nào"
        hint="Câu hỏi và góp ý gửi từ trang chủ sẽ hiện ở đây."
      />
    );
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-3" aria-label="Góp ý từ trang chủ">
        {items.map((f) => (
          <li key={f.id} className="glass space-y-2 p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-sm font-medium">{f.name || "Ẩn danh"}</p>
              <p className="text-xs text-muted-foreground">{formatDateTime(f.createdAt)}</p>
            </div>
            {f.email && <p className="text-xs break-all text-muted-foreground">{f.email}</p>}
            <p className="text-sm break-words whitespace-pre-wrap">{f.message}</p>
          </li>
        ))}
      </ul>
      {nextCursor && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={loadMore} disabled={loading} aria-busy={loading}>
            {loading && <Loader2 className="animate-spin" aria-hidden />}
            {loading ? "Đang tải..." : "Tải thêm"}
          </Button>
        </div>
      )}
    </div>
  );
}
