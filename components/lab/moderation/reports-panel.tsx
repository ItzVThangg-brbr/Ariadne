"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCheck, EyeOff, Flag, Loader2, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { formatDateTime } from "@/components/lab/moderation/format";
import { EmptyState } from "@/components/lab/moderation/section-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  hideCommentAndResolveAction,
  resolveReportAction,
  unpublishFromReportAction,
} from "@/lib/actions/moderation";
import type { ActionResult } from "@/lib/actions/guard";
import type { Report } from "@/lib/data/types";
import { cn } from "@/lib/utils";

interface ReportsPanelProps {
  reports: Report[];
  /** Cập nhật trạng thái báo cáo ở danh sách cha sau khi xử lý thành công. */
  onResolved: (id: string, status: "resolved" | "dismissed") => void;
}

const STATUS_TEXT = { open: "Đang mở", resolved: "Đã xử lý", dismissed: "Đã bỏ qua" } as const;

export function ReportsPanel({ reports, onResolved }: ReportsPanelProps) {
  const [view, setView] = useState<"open" | "closed">("open");
  const [busyId, setBusyId] = useState<string | null>(null);

  const open = reports.filter((r) => r.status === "open");
  const closed = reports.filter((r) => r.status !== "open");
  const shown = view === "open" ? open : closed;

  /** Chạy một hành động server; thành công thì báo và cập nhật danh sách, lỗi thì ném để hộp thoại giữ mở. */
  async function run(
    id: string,
    action: () => Promise<ActionResult<void>>,
    done: "resolved" | "dismissed",
    message: string,
  ) {
    setBusyId(id);
    try {
      let result: ActionResult<void>;
      try {
        result = await action();
      } catch {
        toast.error("Không xử lý được, vui lòng thử lại.");
        throw new Error("network");
      }
      if (!result.ok) {
        toast.error(result.error);
        throw new Error(result.error);
      }
      toast.success(message);
      onResolved(id, done);
    } finally {
      setBusyId(null);
    }
  }

  // Dùng cho nút không nằm trong hộp thoại: nuốt lỗi vì đã báo bằng toast.
  const runQuiet = (...args: Parameters<typeof run>) => run(...args).catch(() => undefined);

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Lọc báo cáo" className="flex flex-wrap gap-2">
        <Button
          variant={view === "open" ? "default" : "outline"}
          aria-pressed={view === "open"}
          onClick={() => setView("open")}
        >
          Đang mở ({open.length})
        </Button>
        <Button
          variant={view === "closed" ? "default" : "outline"}
          aria-pressed={view === "closed"}
          onClick={() => setView("closed")}
        >
          Đã xử lý ({closed.length})
        </Button>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={<Flag />}
          title={view === "open" ? "Không có báo cáo nào đang mở" : "Chưa có báo cáo nào được xử lý"}
          hint={view === "open" ? "Báo cáo của thành viên về hiện vật hoặc bình luận sẽ hiện ở đây." : undefined}
        />
      ) : (
        <ul className="space-y-3" aria-label={view === "open" ? "Báo cáo đang mở" : "Báo cáo đã xử lý"}>
          {shown.map((r) => {
            const busy = busyId === r.id;
            const isComment = r.targetType === "comment";
            return (
              <li key={r.id} className="glass space-y-3 p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{isComment ? "Bình luận" : "Hiện vật"}</Badge>
                  {r.status !== "open" && (
                    <Badge
                      variant="outline"
                      className={cn(
                        "bg-transparent",
                        r.status === "resolved" ? "border-success text-success" : "text-muted-foreground",
                      )}
                    >
                      {STATUS_TEXT[r.status]}
                    </Badge>
                  )}
                  <span className="text-xs text-muted-foreground">{formatDateTime(r.createdAt)}</span>
                </div>

                <div className="space-y-1">
                  <p className="text-sm font-medium break-words">{r.targetSummary}</p>
                  {!isComment && (
                    <Link href={`/community/${r.targetId}`} className="text-sm text-primary underline-offset-4 hover:underline">
                      Xem hiện vật
                    </Link>
                  )}
                </div>

                <div className="space-y-1 text-sm">
                  <p>
                    <span className="text-muted-foreground">Lý do:</span> {r.reason}
                  </p>
                  {r.note && (
                    <p className="break-words">
                      <span className="text-muted-foreground">Ghi chú:</span> {r.note}
                    </p>
                  )}
                  <p className="text-muted-foreground">Báo cáo bởi {r.reporterName || "người dùng đã xóa"}</p>
                </div>

                {r.status === "open" && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => runQuiet(r.id, () => resolveReportAction(r.id, "dismissed"), "dismissed", "Đã bỏ qua báo cáo.")}
                    >
                      <X aria-hidden /> Bỏ qua
                    </Button>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => runQuiet(r.id, () => resolveReportAction(r.id, "resolved"), "resolved", "Đã đánh dấu đã xử lý.")}
                    >
                      <CheckCheck aria-hidden /> Đã xử lý
                    </Button>
                    {isComment ? (
                      <Button
                        variant="destructive"
                        disabled={busy}
                        onClick={() => runQuiet(r.id, () => hideCommentAndResolveAction(r.id), "resolved", "Đã ẩn bình luận và đóng báo cáo.")}
                      >
                        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <EyeOff aria-hidden />} Ẩn bình luận
                      </Button>
                    ) : (
                      <ConfirmDialog
                        trigger={
                          <Button variant="destructive" disabled={busy}>
                            <Undo2 aria-hidden /> Gỡ bài
                          </Button>
                        }
                        title="Gỡ bài khỏi cộng đồng?"
                        description="Hiện vật sẽ về trạng thái bản nháp và không còn hiện công khai. Báo cáo được đóng lại."
                        confirmLabel="Gỡ bài"
                        destructive
                        onConfirm={() => run(r.id, () => unpublishFromReportAction(r.id), "resolved", "Đã gỡ bài và đóng báo cáo.")}
                      />
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
