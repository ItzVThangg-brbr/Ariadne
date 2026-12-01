"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteAccountAction } from "@/lib/actions/profile";
import { createClient } from "@/lib/supabase/client";

const CONFIRM_WORD = "XOA";

/** Vùng nguy hiểm: xóa tài khoản. Phải gõ đúng "XOA" mới bật nút; server kiểm tra lại. */
export function DangerZone({ mockMode }: { mockMode: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matches = text.trim() === CONFIRM_WORD;

  function handleOpenChange(next: boolean) {
    if (busy) return;
    setOpen(next);
    if (!next) {
      setText("");
      setError(null);
    }
  }

  async function handleDelete() {
    if (!matches) return;
    setBusy(true);
    setError(null);
    try {
      const result = await deleteAccountAction(text.trim());
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.data.mock) {
        // Chế độ xem thử: chỉ xóa dữ liệu giả, tài khoản xem thử vẫn còn.
        toast.success("Chế độ xem thử: đã xóa dữ liệu giả của tài khoản này.");
        setOpen(false);
        setText("");
        router.refresh();
        return;
      }
      // Xóa luôn phiên đăng nhập còn lại ở trình duyệt rồi về trang chủ.
      try {
        await createClient().auth.signOut();
      } catch {
        // Tài khoản đã bị xóa nên phiên cũng vô hiệu; bỏ qua lỗi.
      }
      toast.success("Đã xóa tài khoản của bạn. Hẹn gặp lại!");
      router.replace("/");
      router.refresh();
    } catch {
      setError("Có lỗi xảy ra, vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2 text-sm">
        <p>Xóa tài khoản là hành động không thể hoàn tác.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-destructive/25 bg-destructive/5 p-3">
            <p className="font-medium text-destructive">Sẽ mất</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
              <li>Tài khoản và hồ sơ cá nhân</li>
              <li>Bản nháp, bài chờ duyệt và bài bị từ chối (cùng ảnh)</li>
              <li>Lượt thích của bạn</li>
            </ul>
          </div>
          <div className="rounded-lg border border-border bg-white/50 p-3">
            <p className="font-medium">Vẫn được giữ</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
              <li>Hiện vật đã đăng: giữ lại ở dạng ẩn danh để không mất tư liệu chung</li>
              <li>Bình luận đã đăng: giữ lại ở dạng ẩn danh</li>
            </ul>
          </div>
        </div>
        {mockMode && (
          <p className="text-xs text-muted-foreground">
            Chế độ xem thử: thao tác này chỉ xóa dữ liệu giả trong bộ nhớ, không có tài khoản thật nào bị xóa.
          </p>
        )}
      </div>

      <AlertDialog open={open} onOpenChange={handleOpenChange}>
        <AlertDialogTrigger render={<Button variant="destructive" />}>
          <TriangleAlert aria-hidden /> Xóa tài khoản
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa tài khoản vĩnh viễn?</AlertDialogTitle>
            <AlertDialogDescription>
              Để xác nhận, hãy gõ <strong className="font-semibold text-foreground">{CONFIRM_WORD}</strong> vào ô bên dưới.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-delete">Gõ {CONFIRM_WORD} để xác nhận</Label>
            <Input
              id="confirm-delete"
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              disabled={busy}
              aria-invalid={error ? true : undefined}
              onKeyDown={(e) => {
                if (e.key === "Enter" && matches && !busy) {
                  e.preventDefault();
                  void handleDelete();
                }
              }}
            />
            {error && (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Hủy</AlertDialogCancel>
            <Button variant="destructive" disabled={!matches || busy} aria-busy={busy} onClick={() => void handleDelete()}>
              {busy && <Loader2 className="animate-spin" aria-hidden />}
              {busy ? "Đang xóa..." : "Xóa tài khoản"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
