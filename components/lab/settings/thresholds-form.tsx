"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/form-field";
import { saveSettingsAction } from "@/lib/actions/lab-env";
import { thresholdsSchema, type ThresholdsValues } from "@/components/lab/settings/schemas";

export function ThresholdsForm({ defaults }: { defaults: ThresholdsValues }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ThresholdsValues>({ resolver: zodResolver(thresholdsSchema), defaultValues: defaults });

  async function onSubmit(values: ThresholdsValues) {
    setServerError(null);
    const res = await saveSettingsAction({ section: "thresholds", values });
    if (!res.ok) return setServerError(res.error);
    reset(values);
    toast.success("Đã lưu ngưỡng cảnh báo");
  }

  const num = { valueAsNumber: true } as const;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="glass space-y-5 p-5" noValidate>
      <p className="text-sm text-muted-foreground">
        Khi số đo vượt ngưỡng, trang Giám sát hiện cảnh báo và ghi vào nhật ký.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Độ ẩm tối thiểu (%)" htmlFor="humidityMin" error={errors.humidityMin?.message}>
          <Input id="humidityMin" type="number" inputMode="decimal" step="any" {...register("humidityMin", num)} />
        </FormField>
        <FormField label="Độ ẩm tối đa (%)" htmlFor="humidityMax" error={errors.humidityMax?.message}>
          <Input id="humidityMax" type="number" inputMode="decimal" step="any" {...register("humidityMax", num)} />
        </FormField>
        <FormField label="Nhiệt độ tối thiểu (°C)" htmlFor="tempMin" error={errors.tempMin?.message}>
          <Input id="tempMin" type="number" inputMode="decimal" step="any" {...register("tempMin", num)} />
        </FormField>
        <FormField label="Nhiệt độ tối đa (°C)" htmlFor="tempMax" error={errors.tempMax?.message}>
          <Input id="tempMax" type="number" inputMode="decimal" step="any" {...register("tempMax", num)} />
        </FormField>
        <FormField label="Coi là mất kết nối sau (giây)" htmlFor="staleSeconds" error={errors.staleSeconds?.message}>
          <Input id="staleSeconds" type="number" inputMode="numeric" step="1" {...register("staleSeconds", num)} />
        </FormField>
      </div>
      {serverError && (
        <p role="alert" className="text-sm text-destructive">
          {serverError}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Đang lưu..." : "Lưu ngưỡng"}
      </Button>
    </form>
  );
}
