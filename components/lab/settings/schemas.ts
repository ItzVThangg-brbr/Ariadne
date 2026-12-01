// Schema zod dùng chung cho form cài đặt (client) và Server Action (server). Không chứa mã chỉ chạy ở một phía.

import { z } from "zod";

export const thresholdsSchema = z
  .object({
    humidityMin: z.number({ error: "Nhập một số" }).min(0, "Từ 0 trở lên").max(100, "Tối đa 100"),
    humidityMax: z.number({ error: "Nhập một số" }).min(0, "Từ 0 trở lên").max(100, "Tối đa 100"),
    tempMin: z.number({ error: "Nhập một số" }).min(-50, "Từ -50 trở lên").max(100, "Tối đa 100"),
    tempMax: z.number({ error: "Nhập một số" }).min(-50, "Từ -50 trở lên").max(100, "Tối đa 100"),
    staleSeconds: z
      .number({ error: "Nhập một số" })
      .int("Phải là số nguyên")
      .min(1, "Tối thiểu 1 giây")
      .max(3600, "Tối đa 3600 giây"),
  })
  .refine((v) => v.humidityMin < v.humidityMax, {
    path: ["humidityMax"],
    message: "Độ ẩm tối đa phải lớn hơn tối thiểu",
  })
  .refine((v) => v.tempMin < v.tempMax, {
    path: ["tempMax"],
    message: "Nhiệt độ tối đa phải lớn hơn tối thiểu",
  });
export type ThresholdsValues = z.infer<typeof thresholdsSchema>;

export const aiSettingsSchema = z.object({
  chatDailyLimit: z
    .number({ error: "Nhập một số" })
    .int("Phải là số nguyên")
    .min(0, "Từ 0 trở lên")
    .max(1000, "Tối đa 1000"),
  prompts: z.record(z.string(), z.string().max(4000, "Mỗi mẫu tối đa 4000 ký tự")),
});
export type AiSettingsValues = z.infer<typeof aiSettingsSchema>;

/** Dữ liệu gửi lên Server Action lưu cài đặt: mỗi lần chỉ lưu một nhóm. */
export const saveSettingsInputSchema = z.discriminatedUnion("section", [
  z.object({ section: z.literal("thresholds"), values: thresholdsSchema }),
  z.object({ section: z.literal("ai"), values: aiSettingsSchema }),
]);

// ---------- Di chỉ ----------

const text = (max: number) => z.string().trim().max(max, `Tối đa ${max} ký tự`);

/** Form di chỉ giữ tọa độ dạng chuỗi (ô nhập số có thể để trống). */
export const siteFormSchema = z
  .object({
    name: z.string().trim().min(2, "Nhập tên di chỉ (ít nhất 2 ký tự)").max(120, "Tối đa 120 ký tự"),
    province: text(80),
    description: text(1000),
    lat: z.string().trim(),
    lng: z.string().trim(),
    locationKnown: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (!v.locationKnown) return;
    const check = (field: "lat" | "lng", min: number, max: number, label: string) => {
      const raw = v[field].replace(",", ".");
      const n = Number(raw);
      if (raw === "" || !Number.isFinite(n)) {
        ctx.addIssue({ code: "custom", path: [field], message: `Nhập ${label}` });
      } else if (n < min || n > max) {
        ctx.addIssue({ code: "custom", path: [field], message: `${label} phải từ ${min} đến ${max}` });
      }
    };
    check("lat", -90, 90, "vĩ độ");
    check("lng", -180, 180, "kinh độ");
  });
export type SiteFormValues = z.infer<typeof siteFormSchema>;

/** Dữ liệu gửi lên Server Action lưu di chỉ. */
export const saveSiteInputSchema = z
  .object({
    id: z.string().min(1).max(100).optional(),
    name: z.string().trim().min(2, "Nhập tên di chỉ (ít nhất 2 ký tự)").max(120, "Tên tối đa 120 ký tự"),
    province: z.string().trim().max(80).nullable().optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    lat: z.number().min(-90, "Vĩ độ từ -90 đến 90").max(90, "Vĩ độ từ -90 đến 90").nullable().optional(),
    lng: z.number().min(-180, "Kinh độ từ -180 đến 180").max(180, "Kinh độ từ -180 đến 180").nullable().optional(),
    locationKnown: z.boolean(),
  })
  .refine((v) => !v.locationKnown || (typeof v.lat === "number" && typeof v.lng === "number"), {
    message: "Di chỉ đã rõ vị trí cần có vĩ độ và kinh độ.",
  });
export type SaveSiteInput = z.infer<typeof saveSiteInputSchema>;

/** Chuyển giá trị form thành dữ liệu gửi lên server. */
export function siteFormToInput(values: SiteFormValues, id?: string): SaveSiteInput {
  const known = values.locationKnown;
  return {
    id,
    name: values.name,
    province: values.province || null,
    description: values.description || null,
    lat: known ? Number(values.lat.replace(",", ".")) : null,
    lng: known ? Number(values.lng.replace(",", ".")) : null,
    locationKnown: known,
  };
}
