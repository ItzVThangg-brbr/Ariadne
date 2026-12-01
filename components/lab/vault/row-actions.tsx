"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArchiveX, FileText, Loader2, Pencil, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { RevisionDialog } from "@/components/lab/vault/revision-dialog";
import { deleteAction, publishAction, unpublishAction } from "@/lib/actions/specimens";
import type { ActionResult } from "@/lib/actions/guard";
import type { Specimen } from "@/lib/data/types";

/** Các nút hành động của một dòng trong kho riêng. */
export function RowActions({ specimen }: { specimen: Specimen }) {
  const router = useRouter();
  const [publishing, setPublishing] = useState(false);
  const { id, name, status } = specimen;

  /** Chạy một Server Action; lỗi thì báo và ném lại để ConfirmDialog giữ hộp mở. */
  async function run(action: () => Promise<ActionResult<unknown>>, success: string) {
    const result = await action();
    if (!result.ok) {
      toast.error(result.error);
      throw new Error(result.error);
    }
    toast.success(success);
    router.refresh();
  }

  async function publish() {
    setPublishing(true);
    try {
      await run(() => publishAction(id), "Đã đăng lên cộng đồng.");
    } catch {
      // đã báo lỗi bằng toast
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="flex items-center justify-end gap-0.5">
      <Link
        href={`/lab/vault/${id}`}
        className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
        aria-label={`Sửa: ${name}`}
        title="Sửa"
      >
        <Pencil aria-hidden />
      </Link>

      <Link
        href={`/community/${id}/phieu`}
        className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
        aria-label={`Phiếu hiện vật: ${name}`}
        title="Phiếu hiện vật (PDF, CSV)"
      >
        <FileText aria-hidden />
      </Link>

      {status !== "approved" && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => void publish()}
          disabled={publishing}
          aria-label={`Đăng: ${name}`}
          title="Đăng lên cộng đồng"
        >
          {publishing ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
        </Button>
      )}

      {status === "approved" && (
        <ConfirmDialog
          trigger={
            <Button type="button" variant="ghost" size="icon-sm" aria-label={`Gỡ bài: ${name}`} title="Gỡ bài về nháp">
              <ArchiveX aria-hidden />
            </Button>
          }
          title="Gỡ bài này khỏi cộng đồng?"
          description={`"${name}" sẽ quay về trạng thái nháp và không còn hiện trong Cộng đồng. Bạn có thể đăng lại bất cứ lúc nào.`}
          confirmLabel="Gỡ bài"
          onConfirm={() => run(() => unpublishAction(id), "Đã gỡ bài về nháp.")}
        />
      )}

      <RevisionDialog specimenId={id} name={name} />

      <ConfirmDialog
        trigger={
          <Button type="button" variant="ghost" size="icon-sm" aria-label={`Xóa: ${name}`} title="Xóa">
            <Trash2 aria-hidden />
          </Button>
        }
        title="Xóa hiện vật này?"
        description={
          status === "approved"
            ? `"${name}" đang được đăng trên cộng đồng. Xóa sẽ gỡ bài cùng toàn bộ ảnh, lượt thích và bình luận, không thể khôi phục.`
            : `"${name}" cùng toàn bộ ảnh sẽ bị xóa vĩnh viễn, không thể khôi phục.`
        }
        confirmLabel="Xóa vĩnh viễn"
        destructive
        onConfirm={() => run(() => deleteAction(id), "Đã xóa hiện vật.")}
      />
    </div>
  );
}
