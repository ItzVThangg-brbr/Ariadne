"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { SpecimenForm } from "@/components/specimen/specimen-form";
import { Button } from "@/components/ui/button";
import {
  saveDraftAction,
  submitContributionAction,
  updateContributionAction,
} from "@/lib/actions/contribute";
import type { ActionResult } from "@/lib/actions/guard";
import type { Site, Specimen } from "@/lib/data/types";
import type { SpecimenFormPayload } from "@/lib/specimen-form-data";

type Intent = "submit" | "draft";

interface ContributeFormProps {
  /** Có giá trị khi đang sửa bài của mình (?edit=<id>). */
  initial: Specimen | null;
  sites: Site[];
  userId: string;
  mockMode: boolean;
  role: "member" | "expert";
}

/**
 * Form đóng góp: bọc SpecimenForm, thêm nút "Lưu nháp" và quyết định gọi Server Action nào.
 * Trạng thái cuối cùng của bài do server quyết định (thành viên luôn là nháp hoặc chờ duyệt).
 */
export function ContributeForm({ initial, sites, userId, mockMode, role }: ContributeFormProps) {
  const router = useRouter();
  const intentRef = useRef<Intent>("submit");
  const [busy, setBusy] = useState(false);

  const editing = Boolean(initial);
  const status = initial?.status ?? "draft";
  const expert = role === "expert";

  // Nhãn nút theo ngữ cảnh.
  let submitLabel = expert ? "Đăng hiện vật" : "Gửi duyệt";
  let draftLabel: string | null = "Lưu nháp";
  if (editing && status === "rejected") {
    submitLabel = "Sửa và gửi lại";
    draftLabel = "Lưu thay đổi";
  } else if (editing && status === "pending") {
    // Bài đang chờ duyệt: chỉ lưu chỉnh sửa, không đưa ngược về nháp.
    submitLabel = expert ? "Lưu và đăng" : "Lưu thay đổi";
    draftLabel = null;
  }

  async function handleSubmit(payload: SpecimenFormPayload): Promise<ActionResult<unknown>> {
    const intent = intentRef.current;
    setBusy(true);
    try {
      // Ít nhất 1 ảnh (server kiểm tra lại); báo sớm để người dùng khỏi chờ.
      const kept = (initial?.images ?? []).filter((img) => !payload.removedImageIds.includes(img.id)).length;
      if (kept + payload.uploaded.length < 1) {
        return { ok: false, error: "Hãy thêm ít nhất 1 ảnh cho hiện vật." };
      }

      const result = initial
        ? await updateContributionAction(initial.id, intent, payload)
        : intent === "submit"
          ? await submitContributionAction(payload)
          : await saveDraftAction(payload);

      if (result.ok) {
        const submitted = result.data.status === "pending" || result.data.status === "approved";
        toast.success(
          result.data.status === "approved"
            ? "Đã đăng hiện vật"
            : submitted
              ? "Đã gửi duyệt, nhà khảo cổ sẽ xem xét sớm"
              : editing
                ? "Đã lưu thay đổi"
                : "Đã lưu bản nháp",
        );
        router.push("/profile#dong-gop");
        router.refresh();
      }
      return result;
    } finally {
      intentRef.current = "submit";
      setBusy(false);
    }
  }

  return (
    // Bắt nút nào được bấm (trước khi form gửi đi) để biết ý định: gửi duyệt hay lưu nháp.
    <div
      onClickCapture={(e) => {
        const button = (e.target as HTMLElement).closest("button");
        if (button && button.type === "submit") {
          intentRef.current = button.dataset.intent === "draft" ? "draft" : "submit";
        }
      }}
    >
      <SpecimenForm
        key={initial?.id ?? "new"}
        initial={initial}
        sites={sites}
        userId={userId}
        mockMode={mockMode}
        submitLabel={submitLabel}
        onSubmit={handleSubmit}
        extraActions={
          draftLabel ? (
            <Button type="submit" size="lg" variant="outline" data-intent="draft" disabled={busy}>
              {draftLabel}
            </Button>
          ) : undefined
        }
      />
    </div>
  );
}
