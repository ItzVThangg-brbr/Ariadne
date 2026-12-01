"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { FilterSelect } from "@/components/filter-select";
import { FormField } from "@/components/form-field";

interface ReasonDialogProps {
  trigger: React.ReactElement;
  title: string;
  description?: string;
  reasons: readonly string[];
  requireNote?: boolean;
  submitLabel: string;
  onSubmit: (v: { reason: string; note: string }) => Promise<void>;
}

/** Hộp thoại chọn lý do + ghi chú (báo cáo, từ chối...). */
export function ReasonDialog({ trigger, title, description, reasons, requireNote, submitLabel, onSubmit }: ReasonDialogProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleOpenChange(next: boolean) {
    if (busy) return;
    if (next) {
      setReason("");
      setNote("");
      setError(null);
    }
    setOpen(next);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason) {
      setError("Hãy chọn một lý do.");
      return;
    }
    if (requireNote && note.trim().length < 3) {
      setError("Hãy ghi rõ thêm chi tiết (ít nhất 3 ký tự).");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await onSubmit({ reason, note: note.trim() });
      setOpen(false);
    } catch {
      // Hành động gọi tới tự báo lỗi (toast); giữ hộp mở để thử lại.
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={trigger} />
      <DialogContent showCloseButton={false}>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>

          <FormField label="Lý do" htmlFor="reason-select">
            <FilterSelect
              label="Lý do"
              value={reason}
              onChange={(v) => {
                setReason(v);
                setError(null);
              }}
              placeholder="Chọn lý do"
              items={reasons.map((r) => ({ value: r, label: r }))}
            />
          </FormField>

          <FormField label={requireNote ? "Ghi chú (bắt buộc)" : "Ghi chú (không bắt buộc)"} htmlFor="reason-note" error={error ?? undefined}>
            <Textarea
              id="reason-note"
              value={note}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
              aria-invalid={error ? true : undefined}
              disabled={busy}
              placeholder="Mô tả thêm nếu cần"
            />
          </FormField>

          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={busy} />}>Hủy</DialogClose>
            <Button type="submit" disabled={busy} aria-busy={busy}>
              {busy && <Loader2 className="animate-spin" aria-hidden />}
              {busy ? "Đang xử lý..." : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
