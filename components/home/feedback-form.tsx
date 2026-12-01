"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { submitFeedback } from "@/lib/actions/feedback";
import { feedbackSchema, type FeedbackValues } from "@/lib/validators";

export function FeedbackForm() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FeedbackValues>({
    resolver: zodResolver(feedbackSchema),
    defaultValues: { name: "", email: "", message: "", website: "" },
  });

  async function onSubmit(values: FeedbackValues) {
    try {
      const result = await submitFeedback(values);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Cảm ơn bạn đã góp ý");
      reset();
    } catch {
      toast.error("Không gửi được góp ý, vui lòng thử lại.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="glass space-y-4 p-5 sm:p-6" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Tên (không bắt buộc)" htmlFor="fb-name" error={errors.name?.message}>
          <Input id="fb-name" autoComplete="name" {...register("name")} />
        </FormField>
        <FormField label="Email (không bắt buộc)" htmlFor="fb-email" error={errors.email?.message}>
          <Input id="fb-email" type="email" autoComplete="email" spellCheck={false} {...register("email")} />
        </FormField>
      </div>
      <FormField label="Câu hỏi hoặc góp ý" htmlFor="fb-message" error={errors.message?.message}>
        <Textarea id="fb-message" rows={4} autoComplete="off" {...register("message")} />
      </FormField>
      {/* Ô bẫy chống spam: ẩn với người thật. */}
      <div aria-hidden className="sr-only">
        <label htmlFor="fb-website">Website</label>
        <input id="fb-website" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>
      <Button type="submit" className="rounded-full px-5" disabled={isSubmitting} aria-busy={isSubmitting}>
        <Send aria-hidden /> {isSubmitting ? "Đang gửi..." : "Gửi"}
      </Button>
    </form>
  );
}
