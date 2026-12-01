"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { Check, Download, ImagePlus, Images, Loader2, Maximize2, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { LabChat } from "@/components/chat/lab-chat";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { AutoCapture } from "@/components/lab/library/auto-capture";
import { MAX_SHOTS } from "@/components/lab/capture/types";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { addCaptureAction, deleteCapturesAction, loadMoreCapturesAction, setCaptureNoteAction } from "@/lib/actions/captures";
import type { Capture, CaptureSource } from "@/lib/data/captures";
import { isFirebaseConfigured, readSensorsOnce } from "@/lib/firebase";
import { resizeImage } from "@/lib/image-resize";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/** Số ảnh tối đa gửi cho trợ lý trong một câu hỏi (khớp giới hạn ở /api/library-chat). */
const MAX_CHAT_IMAGES = 4;
const PAGE = 60;

const SOURCE_LABEL: Record<CaptureSource, string> = {
  "auto-stop": "Tự chụp khi dừng",
  interval: "Tự chụp theo giờ",
  manual: "Chụp tay",
  upload: "Tải lên",
};

const timeFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "medium" });

/** Nhiệt ẩm lúc chụp; chỉ lấy số thật, không có thì để trống. */
async function readEnvironment() {
  const none = { temperature: null, humidity: null };
  if (!isFirebaseConfigured) return none;
  try {
    return await Promise.race([
      readSensorsOnce(),
      new Promise<typeof none>((resolve) => setTimeout(() => resolve(none), 3000)),
    ]);
  } catch {
    return none;
  }
}

/** Tải tệp ảnh lên (chế độ thật: kho riêng tư; chế độ thử: data URL nhỏ). */
async function storeImage(file: File, userId: string, mockMode: boolean): Promise<string> {
  if (mockMode) {
    const small = await resizeImage(file, { maxSize: 800, quality: 0.7 });
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Không đọc được ảnh."));
      reader.readAsDataURL(small);
    });
  }
  const resized = await resizeImage(file, { maxSize: 1920, quality: 0.85 });
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await createClient().storage.from("robot-captures").upload(path, resized, { contentType: "image/jpeg" });
  if (error) {
    throw new Error(
      /bucket not found/i.test(error.message)
        ? "Chưa tạo kho ảnh. Hãy chạy supabase/sql/50-history-library.sql."
        : "Không tải được ảnh lên (kiểm tra mạng; thư viện giới hạn 500 ảnh).",
    );
  }
  return path;
}

interface LibraryViewProps {
  initial: Capture[];
  userId: string;
  mockMode: boolean;
  /** Lỗi khi tải danh sách (ví dụ chưa chạy file SQL). */
  loadError: string | null;
}

export function LibraryView({ initial, userId, mockMode, loadError }: LibraryViewProps) {
  const [items, setItems] = useState(initial);
  const [hasMore, setHasMore] = useState(initial.length === PAGE);
  const [selected, setSelected] = useState<string[]>([]);
  const [viewing, setViewing] = useState<Capture | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [uploading, setUploading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const save = useCallback(
    async (file: File, source: CaptureSource) => {
      const env = await readEnvironment();
      const path = await storeImage(file, userId, mockMode);
      const result = await addCaptureAction({ path, source, temperature: env.temperature, humidity: env.humidity });
      if (!result.ok) throw new Error(result.error);
      setItems((prev) => [result.data, ...prev]);
    },
    [userId, mockMode],
  );

  async function upload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files).slice(0, 20)) await save(file, "upload");
      toast.success("Đã thêm ảnh vào thư viện.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thêm được ảnh.");
    } finally {
      setUploading(false);
    }
  }

  async function loadMore() {
    const last = items[items.length - 1];
    if (!last) return;
    setLoadingMore(true);
    const result = await loadMoreCapturesAction(last.takenAt);
    setLoadingMore(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setItems((prev) => [...prev, ...result.data.filter((c) => !prev.some((p) => p.id === c.id))]);
    setHasMore(result.data.length === PAGE);
  }

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function removeSelected() {
    const ids = selected.slice(0, 60);
    const result = await deleteCapturesAction(ids);
    if (!result.ok) {
      toast.error(result.error);
      throw new Error(result.error);
    }
    setItems((prev) => prev.filter((c) => !ids.includes(c.id)));
    setSelected((prev) => prev.filter((id) => !ids.includes(id)));
    toast.success("Đã xóa ảnh.");
  }

  function open(capture: Capture) {
    setViewing(capture);
    setNoteDraft(capture.note ?? "");
  }

  async function saveNote() {
    if (!viewing) return;
    const result = await setCaptureNoteAction(viewing.id, noteDraft);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    const note = noteDraft.trim() || null;
    setItems((prev) => prev.map((c) => (c.id === viewing.id ? { ...c, note } : c)));
    setViewing({ ...viewing, note });
    toast.success("Đã lưu ghi chú.");
  }

  const chatIds = selected.slice(0, MAX_CHAT_IMAGES);
  const useIds = selected.slice(0, MAX_SHOTS);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-4">
        <AutoCapture onShot={save} />

        <section className="glass space-y-4 p-4" aria-labelledby="library-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="library-title" className="flex items-center gap-2 text-base font-semibold">
              <Images className="size-4 text-primary" aria-hidden />
              Ảnh đã chụp ({items.length}
              {hasMore ? "+" : ""})
            </h2>
            <label className={cn(buttonVariants({ variant: "outline", size: "sm" }), "cursor-pointer")}>
              {uploading ? <Loader2 className="animate-spin" aria-hidden /> : <ImagePlus aria-hidden />}
              Thêm ảnh từ máy
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                disabled={uploading}
                onChange={(e) => {
                  void upload(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          {selected.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-secondary/60 p-2.5 text-sm">
              <span className="mr-auto font-medium">Đã chọn {selected.length} ảnh</span>
              <Link href={`/lab/capture?from=${useIds.join(",")}`} className={buttonVariants({ size: "sm" })}>
                <Sparkles aria-hidden />
                Phân tích, tạo hiện vật ({useIds.length})
              </Link>
              <ConfirmDialog
                trigger={
                  <Button type="button" variant="outline" size="sm">
                    <Trash2 aria-hidden />
                    Xóa
                  </Button>
                }
                title={`Xóa ${Math.min(selected.length, 60)} ảnh?`}
                description="Ảnh sẽ bị xóa vĩnh viễn khỏi thư viện. Hiện vật đã tạo từ ảnh này vẫn giữ bản ảnh riêng."
                confirmLabel="Xóa vĩnh viễn"
                destructive
                onConfirm={removeSelected}
              />
              <Button type="button" variant="ghost" size="sm" onClick={() => setSelected([])}>
                Bỏ chọn
              </Button>
            </div>
          )}

          {loadError ? (
            <p role="alert" className="rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning">
              {loadError}
            </p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có ảnh nào. Bật tự chụp ở trên hoặc thêm ảnh từ máy.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {items.map((c) => {
                const checked = selected.includes(c.id);
                const when = timeFormat.format(new Date(c.takenAt));
                return (
                  <li key={c.id} className="space-y-1">
                    <div className={cn("relative overflow-hidden rounded-xl ring-2", checked ? "ring-primary" : "ring-transparent")}>
                      <button
                        type="button"
                        aria-pressed={checked}
                        aria-label={`Chọn ảnh chụp lúc ${when}`}
                        onClick={() => toggle(c.id)}
                        className="block aspect-video w-full bg-secondary/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- đường dẫn ký tạm, không dùng next/image */}
                        <img src={c.url} alt="" loading="lazy" className="size-full object-cover" />
                      </button>
                      <span
                        aria-hidden
                        className={cn(
                          "pointer-events-none absolute top-2 left-2 flex size-6 items-center justify-center rounded-full border-2 border-[#fff]",
                          checked ? "bg-primary text-primary-foreground" : "bg-black/35",
                        )}
                      >
                        {checked && <Check className="size-3.5" />}
                      </span>
                      <button
                        type="button"
                        aria-label={`Xem lớn ảnh chụp lúc ${when}`}
                        onClick={() => open(c)}
                        className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-black/50 text-[#fff] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        <Maximize2 className="size-3.5" aria-hidden />
                      </button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {when} · {SOURCE_LABEL[c.source]}
                      {c.temperature !== null && ` · ${c.temperature}°C`}
                      {c.humidity !== null && ` · ẩm ${c.humidity}%`}
                    </p>
                    {c.note && <p className="line-clamp-2 text-xs">{c.note}</p>}
                  </li>
                );
              })}
            </ul>
          )}

          {hasMore && (
            <div className="flex justify-center">
              <Button type="button" variant="outline" onClick={() => void loadMore()} disabled={loadingMore}>
                {loadingMore ? "Đang tải..." : "Tải thêm"}
              </Button>
            </div>
          )}
        </section>
      </div>

      <LabChat context="library" captureIds={chatIds} dock />

      <Dialog open={viewing !== null} onOpenChange={(next) => !next && setViewing(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
          <DialogTitle>Ảnh chụp lúc {viewing ? timeFormat.format(new Date(viewing.takenAt)) : ""}</DialogTitle>
          <DialogDescription>{viewing ? SOURCE_LABEL[viewing.source] : ""}</DialogDescription>
          {viewing && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- đường dẫn ký tạm */}
              <img src={viewing.url} alt="Ảnh robot chụp" className="max-h-[60dvh] w-full rounded-lg bg-black object-contain" />
              <label className="space-y-1.5 text-sm font-medium">
                Ghi chú
                <Textarea value={noteDraft} maxLength={500} rows={3} onChange={(e) => setNoteDraft(e.target.value)} />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={() => void saveNote()}>
                  Lưu ghi chú
                </Button>
                <Link href={`/lab/capture?from=${viewing.id}`} className={buttonVariants({ variant: "outline" })}>
                  <Sparkles aria-hidden />
                  Phân tích, tạo hiện vật
                </Link>
                <a href={viewing.url} download={`ariadne-${viewing.id}.jpg`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline" })}>
                  <Download aria-hidden />
                  Mở ảnh gốc
                </a>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
