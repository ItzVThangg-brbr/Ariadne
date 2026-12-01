"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/form-field";
import { saveSettingsAction } from "@/lib/actions/lab-env";
import { AI_PROMPT_LABELS, DEFAULT_AI_PROMPTS } from "@/lib/ai-prompts";
import { aiSettingsSchema, type AiSettingsValues } from "@/components/lab/settings/schemas";

export function AiForm({ defaults }: { defaults: AiSettingsValues }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<AiSettingsValues>({ resolver: zodResolver(aiSettingsSchema), defaultValues: defaults });

  async function onSubmit(values: AiSettingsValues) {
    setServerError(null);
    const res = await saveSettingsAction({ section: "ai", values });
    if (!res.ok) return setServerError(res.error);
    reset({ chatDailyLimit: res.data.chatDailyLimit, prompts: res.data.aiPrompts });
    toast.success("Đã lưu cài đặt AI và chatbot");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="glass space-y-6 p-5" noValidate>
      <section className="space-y-3">
        <h3 className="text-base font-semibold">Chatbot</h3>
        <div className="max-w-xs">
          <FormField label="Số tin nhắn tối đa mỗi người mỗi ngày" htmlFor="chatDailyLimit" error={errors.chatDailyLimit?.message}>
            <Input
              id="chatDailyLimit"
              type="number"
              inputMode="numeric"
              step="1"
              {...register("chatDailyLimit", { valueAsNumber: true })}
            />
          </FormField>
        </div>
      </section>

      <section className="space-y-4">
        <div className="space-y-1">
          <h3 className="text-base font-semibold">Mẫu prompt phân tích ảnh</h3>
          <p className="text-sm text-muted-foreground">
            Mỗi loại mẫu có một prompt riêng. Để trống rồi lưu sẽ quay về mặc định. AI chỉ gợi ý, nhà khảo cổ vẫn phải
            xác nhận.
          </p>
        </div>
        {Object.keys(AI_PROMPT_LABELS).map((key) => (
          <div key={key} className="space-y-1.5">
            <FormField label={AI_PROMPT_LABELS[key]} htmlFor={`prompt-${key}`} error={errors.prompts?.[key]?.message}>
              <Textarea id={`prompt-${key}`} rows={5} className="min-h-28" {...register(`prompts.${key}`)} />
            </FormField>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setValue(`prompts.${key}`, DEFAULT_AI_PROMPTS[key], { shouldDirty: true })}
            >
              <RotateCcw /> Khôi phục mặc định
            </Button>
          </div>
        ))}
      </section>

      {serverError && (
        <p role="alert" className="text-sm text-destructive">
          {serverError}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Đang lưu..." : "Lưu cài đặt AI"}
      </Button>
    </form>
  );
}
