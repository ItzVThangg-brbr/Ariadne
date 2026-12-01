"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Send } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SpecimenForm } from "@/components/specimen/specimen-form";
import { StatusBadge } from "@/components/status-badge";
import { publishAction, updateSpecimenAction } from "@/lib/actions/specimens";
import type { Site, Specimen } from "@/lib/data/types";
import type { SpecimenFormPayload } from "@/lib/specimen-form-data";

interface SpecimenEditorProps {
  specimen: Specimen;
  sites: Site[];
  userId: string;
  mockMode: boolean;
}

/** Trang sửa một hiện vật trong kho riêng: form, Đăng ngay, Quay lại kho. */
export function SpecimenEditor({ specimen, sites, userId, mockMode }: SpecimenEditorProps) {
  const router = useRouter();

  async function handleSave(payload: SpecimenFormPayload) {
    const result = await updateSpecimenAction(specimen.id, payload);
    if (result.ok) {
      toast.success("Đã lưu thay đổi.");
      // Tải lại dữ liệu; form được dựng lại (đổi key) để khớp ảnh và nội dung mới nhất.
      router.refresh();
    }
    return result;
  }

  async function publishNow() {
    const result = await publishAction(specimen.id);
    if (!result.ok) {
      toast.error(result.error);
      throw new Error(result.error);
    }
    toast.success("Đã đăng lên cộng đồng.");
    router.refresh();
  }

  // Đổi key khi dữ liệu server đổi (nội dung, ảnh, trạng thái) để form nhận giá trị ban đầu mới.
  const formKey = `${specimen.updatedAt}|${specimen.status}|${specimen.images.map((i) => `${i.id}${i.isPrimary ? "*" : ""}`).join(",")}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={specimen.status} />
        {specimen.status === "rejected" && specimen.rejectedReason && (
          <p className="text-sm text-destructive">Lý do từ chối: {specimen.rejectedReason}</p>
        )}
      </div>

      <SpecimenForm
        key={formKey}
        initial={specimen}
        sites={sites}
        userId={userId}
        mockMode={mockMode}
        showAiVerified
        submitLabel="Lưu thay đổi"
        onSubmit={handleSave}
        extraActions={
          <>
            {specimen.status !== "approved" && (
              <ConfirmDialog
                trigger={
                  <Button type="button" variant="outline" size="lg">
                    <Send aria-hidden />
                    Đăng ngay
                  </Button>
                }
                title="Đăng hiện vật này lên cộng đồng?"
                description="Hệ thống sẽ đăng bản đã lưu gần nhất. Nếu bạn vừa sửa mà chưa bấm Lưu thay đổi, hãy hủy và lưu trước."
                confirmLabel="Đăng ngay"
                onConfirm={publishNow}
              />
            )}
            <Link href="/lab/vault" className={buttonVariants({ variant: "ghost", size: "lg" })}>
              <ArrowLeft aria-hidden />
              Quay lại kho
            </Link>
          </>
        }
      />
    </div>
  );
}
