// Dữ liệu gửi từ SpecimenForm lên Server Action, kèm bộ kiểm tra bằng zod.
// File này dùng được cả ở client lẫn server (không import mã server).

import { z } from "zod";
import { DataError } from "@/lib/data/errors";
import type { SpecimenInput } from "@/lib/data/types";
import type { UploadedImage } from "@/lib/image-upload";

export type SpecimenFormPayload = {
  input: SpecimenInput;
  uploaded: UploadedImage[];
  removedImageIds: string[];
  primaryImageId: string | null;
};

export const MAX_IMAGES = 8;

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Tối đa ${max} ký tự`)
    .nullable()
    .optional()
    .transform((v) => (v ? v : null));

const measure = (max: number) =>
  z.number().finite().min(0, "Phải là số không âm").max(max, "Giá trị quá lớn").optional();

const dimensionsSchema = z
  .object({
    length: measure(100000),
    width: measure(100000),
    height: measure(100000),
    diameter: measure(100000),
    weight: measure(10000000),
  })
  .default({});

const aiSchema = z
  .object({
    model: z.string().trim().max(100),
    confidence: z.number().min(0).max(1),
    suggestion: z.object({
      name: z.string().max(200),
      otherNames: z.string().max(300).nullable(),
      category: z.string().max(100),
      material: z.string().max(100),
      period: z.string().max(100),
      ageEstimate: z.string().max(200),
      condition: z.string().max(100),
      decoration: z.string().max(500),
      function: z.string().max(500),
      description: z.string().max(3000),
      confidence: z.number().min(0).max(1),
      notes: z.string().max(1000),
    }),
    verified: z.boolean(),
  })
  .nullable()
  .optional();

// Đường dẫn an toàn: chỉ chữ, số, gạch, chấm, gạch chéo; không "..", không bắt đầu bằng "/".
const safePath = z
  .string()
  .min(1)
  .max(300)
  .regex(/^[A-Za-z0-9_\-./]+$/, "Đường dẫn ảnh không hợp lệ")
  .refine((p) => !p.includes("..") && !p.startsWith("/"), "Đường dẫn ảnh không hợp lệ");

const uploadedSchema = z.object({
  path: safePath,
  url: z
    .string()
    .max(2_000_000)
    .refine((u) => /^(https:\/\/|http:\/\/localhost|data:image\/)/.test(u), "Địa chỉ ảnh không hợp lệ"),
  alt: z.string().trim().max(200).nullable().optional(),
});

const inputSchema = z.object({
  name: z.string().trim().min(1, "Hãy nhập tên hiện vật").max(200, "Tên tối đa 200 ký tự"),
  otherNames: text(300),
  category: text(100),
  material: text(100),
  period: text(100),
  ageEstimate: text(200),
  siteId: z
    .string()
    .max(100)
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  locationNote: text(500),
  dimensions: dimensionsSchema,
  condition: text(100),
  decoration: text(500),
  function: text(500),
  provenance: text(1000),
  description: text(3000),
  temperature: z.number().finite().min(-50).max(100).nullable().optional(),
  humidity: z.number().finite().min(0).max(100).nullable().optional(),
  ai: aiSchema,
});

export const specimenPayloadSchema = z.object({
  input: inputSchema,
  uploaded: z.array(uploadedSchema).max(MAX_IMAGES, `Tối đa ${MAX_IMAGES} ảnh mới`),
  removedImageIds: z.array(z.string().max(100)).max(100),
  primaryImageId: z.string().max(300).nullable(),
});

/** Kiểm tra dữ liệu thô từ client trong Server Action. Ném DataError (tiếng Việt) nếu sai. */
export function parseSpecimenPayload(raw: unknown): SpecimenFormPayload {
  const result = specimenPayloadSchema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path.length ? ` (${issue.path.join(".")})` : "";
    throw new DataError(`${issue?.message ?? "Dữ liệu không hợp lệ"}${where}`);
  }
  return result.data as SpecimenFormPayload;
}
