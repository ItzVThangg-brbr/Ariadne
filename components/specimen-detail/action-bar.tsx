"use client";

import { useState } from "react";
import { Flag, Heart, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ReasonDialog } from "@/components/reason-dialog";
import { toggleLikeAction } from "@/lib/actions/engagement";
import { REPORT_REASONS } from "@/lib/taxonomy";
import { submitReport } from "./report";

interface ActionBarProps {
  specimenId: string;
  specimenName: string;
  initialLiked: boolean;
  initialLikeCount: number;
  /** Chỉ hiện vật đã đăng mới thích được. */
  canLike: boolean;
  /** Không báo cáo bài của chính mình. */
  canReport: boolean;
}

/** Thích (cập nhật lạc quan), chia sẻ, báo cáo. */
export function ActionBar({ specimenId, specimenName, initialLiked, initialLikeCount, canLike, canReport }: ActionBarProps) {
  const [liked, setLiked] = useState(initialLiked);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [busy, setBusy] = useState(false);

  async function handleLike() {
    if (busy) return;
    setBusy(true);
    const prev = { liked, likeCount };
    // Cập nhật lạc quan: hiện ngay, sai thì hoàn lại.
    setLiked(!prev.liked);
    setLikeCount(Math.max(0, prev.likeCount + (prev.liked ? -1 : 1)));
    try {
      const res = await toggleLikeAction(specimenId);
      if (res.ok) {
        setLiked(res.data.liked);
        setLikeCount(res.data.likeCount);
      } else {
        setLiked(prev.liked);
        setLikeCount(prev.likeCount);
        toast.error(res.error);
      }
    } catch {
      setLiked(prev.liked);
      setLikeCount(prev.likeCount);
      toast.error("Không kết nối được máy chủ, vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: specimenName, url });
      } catch {
        // Người dùng đóng hộp chia sẻ: không cần báo gì.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Đã sao chép liên kết.");
    } catch {
      toast.error("Không sao chép được liên kết, hãy sao chép từ thanh địa chỉ.");
    }
  }

  async function handleReport({ reason, note }: { reason: string; note: string }) {
    await submitReport({ targetType: "specimen", targetId: specimenId, reason, note });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        variant={liked ? "default" : "outline"}
        size="lg"
        aria-pressed={liked}
        disabled={!canLike}
        title={canLike ? undefined : "Chỉ thích được hiện vật đã đăng"}
        onClick={handleLike}
      >
        <Heart className={liked ? "fill-current" : ""} aria-hidden />
        {liked ? "Đã thích" : "Thích"}
        <span className="tabular-nums">
          · {likeCount}
          <span className="sr-only"> lượt thích</span>
        </span>
      </Button>
      <Button type="button" variant="outline" size="lg" onClick={handleShare}>
        <Share2 aria-hidden /> Chia sẻ
      </Button>
      {canReport && (
        <ReasonDialog
          trigger={
            <Button type="button" variant="ghost" size="lg">
              <Flag aria-hidden /> Báo cáo
            </Button>
          }
          title="Báo cáo hiện vật"
          description="Cho chúng tôi biết nội dung này có vấn đề gì. Nhà khảo cổ sẽ xem xét."
          reasons={REPORT_REASONS}
          requireNote={false}
          submitLabel="Gửi báo cáo"
          onSubmit={handleReport}
        />
      )}
    </div>
  );
}
