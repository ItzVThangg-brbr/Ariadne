"use client";

import { ArrowRight, ImageOff, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FilterSelect } from "@/components/filter-select";
import { CameraSource } from "@/components/lab/capture/camera-source";
import { UploadSource } from "@/components/lab/capture/upload-source";
import { MAX_SHOTS, NOTE_MAX, type PromptOption, type Shot } from "@/components/lab/capture/types";

interface CaptureStepProps {
  shots: Shot[];
  prompts: PromptOption[];
  promptKey: string;
  onPromptChange: (key: string) => void;
  note: string;
  onNoteChange: (note: string) => void;
  onAddFiles: (files: File[], source: Shot["source"]) => void;
  onRemove: (id: string) => void;
  onMakeFirst: (id: string) => void;
  onAnalyze: () => void;
  onSkipAi: () => void;
}

/** Bước 1: chụp bằng camera robot hoặc tải ảnh lên, chọn mẫu prompt. */
export function CaptureStep({
  shots,
  prompts,
  promptKey,
  onPromptChange,
  note,
  onNoteChange,
  onAddFiles,
  onRemove,
  onMakeFirst,
  onAnalyze,
  onSkipAi,
}: CaptureStepProps) {
  const remaining = MAX_SHOTS - shots.length;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section className="glass space-y-4 rounded-2xl p-4 sm:p-5" aria-labelledby="capture-source-title">
        <h2 id="capture-source-title" className="font-heading text-base font-semibold">
          Nguồn ảnh
        </h2>
        <Tabs defaultValue="camera">
          <TabsList aria-label="Chọn nguồn ảnh">
            <TabsTrigger value="camera" className="px-3">
              Camera robot
            </TabsTrigger>
            <TabsTrigger value="upload" className="px-3">
              Tải ảnh lên
            </TabsTrigger>
          </TabsList>
          <TabsContent value="camera" className="pt-3">
            <CameraSource full={remaining <= 0} onCapture={(file) => onAddFiles([file], "camera")} />
          </TabsContent>
          <TabsContent value="upload" className="pt-3">
            <UploadSource remaining={remaining} onAdd={(files) => onAddFiles(files, "upload")} />
          </TabsContent>
        </Tabs>
      </section>

      <section className="glass space-y-4 rounded-2xl p-4 sm:p-5" aria-labelledby="capture-shots-title">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="capture-shots-title" className="font-heading text-base font-semibold">
            Ảnh đã chọn
          </h2>
          <span className="text-xs text-muted-foreground" aria-live="polite">
            {shots.length}/{MAX_SHOTS}
          </span>
        </div>

        {shots.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            <ImageOff className="size-6 opacity-60" aria-hidden />
            Chưa có ảnh nào. Chụp bằng camera hoặc tải ảnh lên ở bên trái.
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
            {shots.map((shot, index) => (
              <li key={shot.id} className="space-y-1.5">
                <div className="relative aspect-square overflow-hidden rounded-xl border border-border bg-secondary/50">
                  {/* eslint-disable-next-line @next/next/no-img-element -- ảnh xem trước từ object URL */}
                  <img src={shot.url} alt={`Ảnh ${index + 1} đã chọn`} className="size-full object-cover" />
                  {index === 0 && (
                    <span className="absolute top-1.5 left-1.5 rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">
                      AI phân tích
                    </span>
                  )}
                </div>
                <div className="flex gap-1">
                  {index !== 0 && (
                    <Button type="button" variant="outline" size="xs" onClick={() => onMakeFirst(shot.id)} aria-label={`Dùng ảnh ${index + 1} để AI phân tích`}>
                      <Star aria-hidden />
                      Ảnh chính
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="ml-auto"
                    onClick={() => onRemove(shot.id)}
                    aria-label={`Bỏ ảnh ${index + 1}`}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <Label htmlFor="capture-note" className="text-sm font-medium">
              Ghi chú về mẫu
              <span className="ml-1 font-normal text-muted-foreground">(không bắt buộc)</span>
            </Label>
            <span className="text-xs text-muted-foreground" aria-live="off">
              {note.length}/{NOTE_MAX}
            </span>
          </div>
          <Textarea
            id="capture-note"
            value={note}
            maxLength={NOTE_MAX}
            rows={3}
            placeholder="Ví dụ: Tìm thấy cách cửa hang khoảng 5 m, trong lớp đất thứ hai, còn dính đất."
            onChange={(e) => onNoteChange(e.target.value)}
            className="resize-none bg-white/60"
          />
          <p className="text-xs text-muted-foreground">
            Ghi chú được gửi kèm cho AI phân tích và điền sẵn vào mục “Hoàn cảnh phát hiện” ở bước sau.
          </p>
        </div>

        <div className="space-y-1.5">
          <p className="text-sm font-medium" id="prompt-label">
            Mẫu prompt cho AI
          </p>
          <FilterSelect
            label="Mẫu prompt cho AI"
            value={promptKey}
            onChange={onPromptChange}
            items={prompts.map((p) => ({ value: p.key, label: p.label }))}
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button type="button" size="lg" disabled={shots.length === 0} onClick={onAnalyze}>
            Tiếp tục: AI phân tích
            <ArrowRight aria-hidden />
          </Button>
          <Button type="button" size="lg" variant="outline" disabled={shots.length === 0} onClick={onSkipAi}>
            Bỏ qua AI, nhập tay
          </Button>
        </div>
      </section>
    </div>
  );
}
