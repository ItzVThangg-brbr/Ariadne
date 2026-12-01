"use client";

import { useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { ReasonDialog } from "@/components/reason-dialog";
import { Button } from "@/components/ui/button";
import { approveAction, rejectAction } from "@/lib/actions/moderation";
import { REJECT_REASONS } from "@/lib/taxonomy";

interface DecisionButtonsProps {
  specimenId: string;
  specimenName: string;
  /** updatedAt của bài lúc hiển thị; có thì chỉ duyệt đúng bản đã xem (chặn duyệt bản vừa bị sửa). */
  expectedUpdatedAt?: string;
  /** Gọi sau khi duyệt hoặc từ chối thành công. */
  onDone: (outcome: "approved" | "rejected") => void;
}

/** Hai nút Duyệt và Từ chối dùng chung cho danh sách chờ duyệt và trang sửa. */
export function DecisionButtons({ specimenId, specimenName, expectedUpdatedAt, onDone }: DecisionButtonsProps) {
  const [busy, setBusy] = useState(false);

  async function approve() {
    setBusy(true);
    try {
      const result = await approveAction(specimenId, expectedUpdatedAt);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Đã duyệt và đăng lên cộng đồng.");
      onDone("approved");
    } catch {
      toast.error("Không duyệt được, vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  async function reject(v: { reason: string; note: string }) {
    // Báo lỗi rồi ném ra để hộp thoại giữ mở cho người dùng thử lại.
    let result;
    try {
      result = await rejectAction(specimenId, v);
    } catch {
      toast.error("Không từ chối được, vui lòng thử lại.");
      throw new Error("network");
    }
    if (!result.ok) {
      toast.error(result.error);
      throw new Error(result.error);
    }
    toast.success("Đã từ chối đóng góp.");
    onDone("rejected");
  }

  return (
    <>
      <Button className="bg-success text-[#fff] hover:bg-success/80" disabled={busy} onClick={approve}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />} Duyệt
      </Button>
      <ReasonDialog
        trigger={
          <Button variant="destructive" disabled={busy}>
            <X aria-hidden /> Từ chối
          </Button>
        }
        title={`Từ chối "${specimenName}"`}
        description="Lý do sẽ được gửi tới người đóng góp để họ chỉnh sửa và gửi lại."
        reasons={REJECT_REASONS}
        requireNote={false}
        submitLabel="Từ chối"
        onSubmit={reject}
      />
    </>
  );
}
