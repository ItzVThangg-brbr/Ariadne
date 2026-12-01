"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, RefreshCw, RotateCcw, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useSetLabChatSample } from "@/components/chat/lab-chat-bridge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { CaptureStep } from "@/components/lab/capture/capture-step";
import { StepBar } from "@/components/lab/capture/step-bar";
import { MAX_SHOTS, type PromptOption, type Shot } from "@/components/lab/capture/types";
import { SpecimenForm } from "@/components/specimen/specimen-form";
import { createDraftFromCaptureAction } from "@/lib/actions/specimens";
import type { Capture } from "@/lib/data/captures";
import type { AiSuggestion, Site } from "@/lib/data/types";
import { readSensorsOnce } from "@/lib/firebase";
import { resizeImage } from "@/lib/image-resize";
import { uploadImages, type UploadedImage } from "@/lib/image-upload";
import type { SpecimenFormPayload } from "@/lib/specimen-form-data";

interface CaptureWizardProps {
  userId: string;
  mockMode: boolean;
  sites: Site[];
  prompts: PromptOption[];
  /** Ảnh chọn từ Thư viện ảnh robot, nạp sẵn vào bước 1. */
  library?: Capture[];
}

type Phase =
  | { kind: "running"; label: string; value: number }
  | { kind: "error"; message: string; stage: "upload" | "analyze" };

type Environment = { temperature: number | null; humidity: number | null };

const NO_ENV: Environment = { temperature: null, humidity: null };

/** Đọc cảm biến, tối đa vài giây; không có dữ liệu thì để trống (nhập tay sau). */
async function readEnvironment(): Promise<Environment> {
  try {
    return await Promise.race([
      readSensorsOnce(),
      new Promise<Environment>((resolve) => setTimeout(() => resolve(NO_ENV), 4000)),
    ]);
  } catch {
    return NO_ENV;
  }
}

/** Ba bước: chụp, AI phân tích, xem lại và lưu nháp. */
export function CaptureWizard({ userId, mockMode, sites, prompts, library = [] }: CaptureWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [shots, setShots] = useState<Shot[]>([]);
  const [promptKey, setPromptKey] = useState(() => prompts.find((p) => p.key === "general")?.key ?? prompts[0]?.key ?? "general");
  const [phase, setPhase] = useState<Phase | null>(null);
  const [suggestion, setSuggestion] = useState<AiSuggestion | null>(null);
  const [aiInfo, setAiInfo] = useState<{ mock: boolean; model: string } | null>(null);
  const [uploaded, setUploaded] = useState<UploadedImage[]>([]);
  const [environment, setEnvironment] = useState<Environment>(NO_ENV);
  const [formKey, setFormKey] = useState(0);
  const [note, setNote] = useState(() => library.map((c) => c.note).filter(Boolean).join("; ").slice(0, 500));
  // Ảnh từ thư viện giữ nhiệt ẩm lúc robot chụp, không lấy số hiện tại.
  const libraryEnvRef = useRef<Environment | null>(
    library[0] ? { temperature: library[0].temperature, humidity: library[0].humidity } : null,
  );
  const noteRef = useRef("");
  useEffect(() => {
    noteRef.current = note;
  }, [note]);

  // Ở bước 1 và 2 chưa có biểu mẫu, nên cho trợ lý AI đọc ghi chú; sang bước 3 biểu mẫu tự chia sẻ (gồm cả ghi chú).
  const setChatSample = useSetLabChatSample();
  useEffect(() => {
    if (step !== 3) setChatSample(note.trim() ? `- Ghi chú về mẫu: ${note.trim()}` : null);
  }, [step, note, setChatSample]);

  // Bộ nhớ đệm để thử lại không phải thu nhỏ và tải ảnh lần hai.
  const preparedRef = useRef(new Map<string, File>());
  const uploadedRef = useRef(new Map<string, UploadedImage>());
  const runRef = useRef(0);
  const shotsRef = useRef<Shot[]>([]);
  useEffect(() => {
    shotsRef.current = shots;
  }, [shots]);
  // Giải phóng URL xem trước và hủy tiến trình đang chạy khi rời trang.
  useEffect(() => {
    return () => {
      runRef.current += 1;
      for (const s of shotsRef.current) URL.revokeObjectURL(s.url);
    };
  }, []);

  // Tải ảnh thư viện về thành tệp để dùng như ảnh vừa chụp.
  const libraryKey = library.map((c) => c.id).join(",");
  const libraryRef = useRef(library);
  useEffect(() => {
    if (!libraryKey) return;
    let cancelled = false;
    void (async () => {
      try {
        const files = await Promise.all(
          libraryRef.current.map(async (c) => {
            const res = await fetch(c.url);
            if (!res.ok) throw new Error("fetch");
            return new File([await res.blob()], `thu-vien-${c.id}.jpg`, { type: "image/jpeg" });
          }),
        );
        if (cancelled) return;
        setShots(files.slice(0, MAX_SHOTS).map((file) => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file), source: "upload" })));
      } catch {
        if (!cancelled) toast.error("Không tải được ảnh từ thư viện, hãy thử chọn lại.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [libraryKey]);

  function addFiles(files: File[], source: Shot["source"]) {
    setShots((prev) => {
      const room = MAX_SHOTS - prev.length;
      const added: Shot[] = files.slice(0, Math.max(room, 0)).map((file) => ({
        id: crypto.randomUUID(),
        file,
        url: URL.createObjectURL(file),
        source,
      }));
      return [...prev, ...added];
    });
  }

  function removeShot(id: string) {
    const target = shots.find((s) => s.id === id);
    if (target) URL.revokeObjectURL(target.url);
    preparedRef.current.delete(id);
    uploadedRef.current.delete(id);
    setShots((prev) => prev.filter((s) => s.id !== id));
  }

  function makeFirst(id: string) {
    setShots((prev) => {
      const target = prev.find((s) => s.id === id);
      return target ? [target, ...prev.filter((s) => s.id !== id)] : prev;
    });
  }

  function goReview(next: { suggestion: AiSuggestion | null; info: { mock: boolean; model: string } | null; images: UploadedImage[]; env: Environment }) {
    setSuggestion(next.suggestion);
    setAiInfo(next.info);
    setUploaded(next.images);
    setEnvironment(next.env);
    setFormKey((k) => k + 1);
    setPhase(null);
    setStep(3);
  }

  /** Bước 2: thu nhỏ + tải ảnh lên, rồi (nếu không bỏ qua) gọi AI phân tích ảnh đầu tiên. */
  async function process(skipAi: boolean) {
    const current = shotsRef.current;
    if (current.length === 0) return;
    const run = ++runRef.current;
    const alive = () => runRef.current === run;
    let stage: "upload" | "analyze" = "upload";

    setStep(2);
    setPhase({ kind: "running", label: "Đang đọc cảm biến môi trường...", value: 5 });
    try {
      const env = libraryEnvRef.current ?? (await readEnvironment());
      if (!alive()) return;

      const todo = current.filter((s) => !uploadedRef.current.has(s.id));
      for (let i = 0; i < todo.length; i++) {
        setPhase({ kind: "running", label: `Đang thu nhỏ ảnh ${i + 1}/${todo.length}...`, value: 10 + (i / todo.length) * 30 });
        const shot = todo[i];
        if (!preparedRef.current.has(shot.id)) preparedRef.current.set(shot.id, await resizeImage(shot.file));
        if (!alive()) return;
      }
      if (todo.length > 0) {
        setPhase({ kind: "running", label: "Đang tải ảnh lên...", value: 50 });
        const ups = await uploadImages(
          todo.map((s) => preparedRef.current.get(s.id)!),
          { userId, mockMode },
        );
        if (!alive()) return;
        todo.forEach((s, i) => uploadedRef.current.set(s.id, ups[i]));
      }
      const images = current.map((s) => uploadedRef.current.get(s.id)).filter((u): u is UploadedImage => Boolean(u));
      // Lưu sớm để nút "Bỏ qua, nhập tay" ở màn lỗi vẫn dùng được ảnh đã tải.
      setUploaded(images);
      setEnvironment(env);

      if (skipAi) {
        goReview({ suggestion: null, info: null, images, env });
        return;
      }

      stage = "analyze";
      setPhase({ kind: "running", label: "AI đang phân tích ảnh, có thể mất vài chục giây...", value: 75 });
      const first = preparedRef.current.get(current[0].id);
      if (!first) throw new Error("Không tìm thấy ảnh để phân tích.");
      const form = new FormData();
      form.append("image", first, "mau.jpg");
      form.append("promptKey", promptKey);
      if (noteRef.current.trim()) form.append("note", noteRef.current.trim());
      let response: Response;
      try {
        response = await fetch("/api/analyze", { method: "POST", body: form });
      } catch {
        throw new Error("Mất kết nối khi gọi AI. Hãy kiểm tra mạng rồi thử lại.");
      }
      const json = (await response.json().catch(() => null)) as
        | { ok: true; suggestion: AiSuggestion; model: string; mock: boolean }
        | { ok: false; error: string }
        | null;
      if (!alive()) return;
      if (!json || !json.ok) throw new Error(json && !json.ok ? json.error : "AI không phản hồi, vui lòng thử lại.");
      goReview({ suggestion: json.suggestion, info: { mock: json.mock, model: json.model }, images, env });
    } catch (error) {
      if (!alive()) return;
      const message = error instanceof Error && error.message ? error.message : "Có lỗi xảy ra, vui lòng thử lại.";
      setPhase({ kind: "error", message, stage });
    }
  }

  function backToCapture() {
    runRef.current += 1; // hủy tiến trình đang chạy
    setPhase(null);
    setStep(1);
  }

  async function handleSave(payload: SpecimenFormPayload) {
    const result = await createDraftFromCaptureAction(payload);
    if (result.ok) {
      toast.success("Đã lưu nháp vào kho riêng.");
      router.push("/lab/vault");
    }
    return result;
  }

  return (
    <div>
      <StepBar current={step} />

      {step === 1 && (
        <CaptureStep
          shots={shots}
          prompts={prompts}
          promptKey={promptKey}
          onPromptChange={setPromptKey}
          note={note}
          onNoteChange={setNote}
          onAddFiles={addFiles}
          onRemove={removeShot}
          onMakeFirst={makeFirst}
          onAnalyze={() => void process(false)}
          onSkipAi={() => void process(true)}
        />
      )}

      {step === 2 && phase && (
        <section className="glass mx-auto max-w-xl space-y-4 rounded-2xl p-5 sm:p-6" aria-live="polite">
          {phase.kind === "running" ? (
            <>
              <div className="flex items-center gap-2">
                <Loader2 className="size-5 animate-spin text-primary" aria-hidden />
                <h2 className="font-heading text-base font-semibold">Đang xử lý</h2>
              </div>
              <p className="text-sm text-muted-foreground" role="status">
                {phase.label}
              </p>
              <Progress value={phase.value} aria-label="Tiến trình xử lý" />
              <Button type="button" variant="ghost" onClick={backToCapture}>
                <ArrowLeft aria-hidden />
                Hủy và quay lại
              </Button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <TriangleAlert className="size-5 text-destructive" aria-hidden />
                <h2 className="font-heading text-base font-semibold">
                  {phase.stage === "upload" ? "Chưa tải được ảnh" : "AI chưa phân tích được"}
                </h2>
              </div>
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                {phase.message}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <Button type="button" onClick={() => void process(false)}>
                  <RefreshCw aria-hidden />
                  Thử lại
                </Button>
                {phase.stage === "analyze" && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => goReview({ suggestion: null, info: null, images: uploaded, env: environment })}
                  >
                    Bỏ qua, nhập tay
                  </Button>
                )}
                <Button type="button" variant="ghost" onClick={backToCapture}>
                  <ArrowLeft aria-hidden />
                  Quay lại bước chụp
                </Button>
              </div>
            </>
          )}
        </section>
      )}

      {step === 3 && (
        <div className="space-y-4">
          {aiInfo?.mock && (
            <p className="glass flex flex-wrap items-center gap-2 rounded-xl p-3 text-sm">
              <Badge variant="secondary">Chế độ thử</Badge>
              <span className="text-muted-foreground">Gợi ý này là dữ liệu giả lập vì chưa nối AI thật, không phải kết quả phân tích ảnh.</span>
            </p>
          )}
          {!suggestion && (
            <p className="glass rounded-xl p-3 text-sm text-muted-foreground">Bạn đang nhập tay, không có gợi ý từ AI.</p>
          )}
          <SpecimenForm
            key={formKey}
            aiSuggestion={suggestion}
            initialImages={uploaded}
            sites={sites}
            userId={userId}
            mockMode={mockMode}
            environment={environment}
            initialProvenance={note.trim() || undefined}
            showAiVerified
            submitLabel="Lưu nháp vào kho riêng"
            onSubmit={handleSave}
            extraActions={
              <ConfirmDialog
                trigger={
                  <Button type="button" variant="outline" size="lg">
                    <RotateCcw aria-hidden />
                    Chụp lại
                  </Button>
                }
                title="Quay lại bước chụp?"
                description="Thông tin bạn đã nhập ở bước này sẽ mất. Các ảnh đã chọn vẫn được giữ lại, bạn có thể chụp thêm hoặc bỏ bớt."
                confirmLabel="Chụp lại"
                onConfirm={backToCapture}
              />
            }
          />
        </div>
      )}
    </div>
  );
}
