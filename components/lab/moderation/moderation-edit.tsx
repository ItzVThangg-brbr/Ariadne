"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { DecisionButtons } from "@/components/lab/moderation/decision-buttons";
import { SpecimenForm } from "@/components/specimen/specimen-form";
import { buttonVariants } from "@/components/ui/button";
import { updateForModerationAction } from "@/lib/actions/moderation";
import type { Site, Specimen } from "@/lib/data/types";
import type { SpecimenFormPayload } from "@/lib/specimen-form-data";
import { cn } from "@/lib/utils";

interface ModerationEditProps {
  specimen: Specimen;
  sites: Site[];
  userId: string;
  mockMode: boolean;
}

/** Trang sửa một đóng góp: lưu chỉnh sửa (không đổi trạng thái) và nút Duyệt/Từ chối riêng. */
export function ModerationEdit({ specimen, sites, userId, mockMode }: ModerationEditProps) {
  const router = useRouter();

  async function save(payload: SpecimenFormPayload) {
    const result = await updateForModerationAction(specimen.id, payload);
    if (result.ok) {
      toast.success("Đã lưu chỉnh sửa. Trạng thái bài không thay đổi.");
      router.refresh();
    }
    return result;
  }

  // Đổi key để dựng lại form với dữ liệu mới sau khi lưu (tránh gửi lại ảnh đã tải lên).
  const formKey = `${specimen.updatedAt}|${specimen.images.map((i) => `${i.id}${i.isPrimary ? "*" : ""}`).join(",")}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/lab/moderation" className={cn(buttonVariants({ variant: "ghost" }))}>
          <ArrowLeft aria-hidden /> Về danh sách
        </Link>
        <Link href={`/community/${specimen.id}`} className={cn(buttonVariants({ variant: "ghost" }))}>
          <ExternalLink aria-hidden /> Xem như người dùng
        </Link>
      </div>

      {specimen.status === "pending" && (
        <section className="glass-strong space-y-3 rounded-2xl p-4 sm:p-5" aria-label="Quyết định kiểm duyệt">
          <p className="text-sm text-muted-foreground">
            Duyệt hoặc từ chối áp dụng cho bản <strong className="text-foreground">đã lưu</strong>. Nếu vừa sửa, hãy lưu
            chỉnh sửa trước.
          </p>
          <div className="flex flex-wrap gap-2">
            <DecisionButtons
              specimenId={specimen.id}
              specimenName={specimen.name}
              onDone={() => {
                router.push("/lab/moderation");
                router.refresh();
              }}
            />
          </div>
        </section>
      )}

      <SpecimenForm
        key={formKey}
        initial={specimen}
        sites={sites}
        userId={userId}
        mockMode={mockMode}
        submitLabel="Lưu chỉnh sửa"
        showAiVerified
        onSubmit={save}
      />
    </div>
  );
}
