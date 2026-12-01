"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { useSetLabChatSample } from "@/components/chat/lab-chat-bridge";
import { FilterSelect } from "@/components/filter-select";
import { FormField } from "@/components/form-field";
import { ImageUploader, type ImageItem } from "@/components/specimen/image-uploader";
import { CATEGORIES, CONDITIONS, MATERIALS, PERIODS } from "@/lib/taxonomy";
import { resizeImage } from "@/lib/image-resize";
import { uploadImages, type UploadedImage } from "@/lib/image-upload";
import { MAX_IMAGES, type SpecimenFormPayload } from "@/lib/specimen-form-data";
import type { ActionResult } from "@/lib/actions/guard";
import type { AiSuggestion, Dimensions, Site, Specimen, SpecimenAi } from "@/lib/data/types";

// ---------- Kiểm tra dữ liệu phía form (mọi ô đều là chuỗi, đổi sang số khi gửi) ----------

const optionalNumber = z.string().refine((v) => {
  const t = v.trim();
  if (t === "") return true;
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) && n >= 0;
}, "Nhập số không âm");

const optionalTemperature = z.string().refine((v) => {
  const t = v.trim();
  if (t === "") return true;
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) && n >= -50 && n <= 100;
}, "Nhiệt độ từ -50 đến 100");

const optionalHumidity = z.string().refine((v) => {
  const t = v.trim();
  if (t === "") return true;
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= 100;
}, "Độ ẩm từ 0 đến 100");

const formSchema = z.object({
  name: z.string().trim().min(1, "Hãy nhập tên hiện vật").max(200, "Tên tối đa 200 ký tự"),
  otherNames: z.string().max(300, "Tối đa 300 ký tự"),
  category: z.string(),
  material: z.string(),
  period: z.string(),
  ageEstimate: z.string().max(200, "Tối đa 200 ký tự"),
  siteId: z.string(),
  locationNote: z.string().max(500, "Tối đa 500 ký tự"),
  length: optionalNumber,
  width: optionalNumber,
  height: optionalNumber,
  diameter: optionalNumber,
  weight: optionalNumber,
  condition: z.string(),
  decoration: z.string().max(500, "Tối đa 500 ký tự"),
  function: z.string().max(500, "Tối đa 500 ký tự"),
  provenance: z.string().max(1000, "Tối đa 1000 ký tự"),
  description: z.string().max(3000, "Tối đa 3000 ký tự"),
  temperature: optionalTemperature,
  humidity: optionalHumidity,
  aiVerified: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

const FIELD_LABELS: [keyof FormValues, string][] = [
  ["name", "Tên"],
  ["otherNames", "Tên khác"],
  ["category", "Loại"],
  ["material", "Chất liệu"],
  ["period", "Thời kỳ"],
  ["ageEstimate", "Niên đại ước tính"],
  ["locationNote", "Ghi chú vị trí"],
  ["length", "Dài (mm)"],
  ["width", "Rộng (mm)"],
  ["height", "Cao (mm)"],
  ["diameter", "Đường kính (mm)"],
  ["weight", "Khối lượng (g)"],
  ["condition", "Tình trạng"],
  ["decoration", "Hoa văn, trang trí"],
  ["function", "Công dụng"],
  ["provenance", "Hoàn cảnh phát hiện"],
  ["description", "Mô tả"],
  ["temperature", "Nhiệt độ lúc chụp (°C)"],
  ["humidity", "Độ ẩm lúc chụp (%)"],
];

/** Tóm tắt nội dung đang điền trong biểu mẫu thành chữ để trợ lý AI đọc. */
function describeForm(values: Partial<FormValues>): string | null {
  const lines = FIELD_LABELS.map(([key, label]) => {
    const v = values[key];
    return typeof v === "string" && v.trim() ? `- ${label}: ${v.trim()}` : null;
  }).filter(Boolean);
  return lines.length > 0 ? lines.join("\n") : null;
}

const numToStr = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));
const strToNum = (s: string): number | undefined => {
  const t = s.trim();
  return t === "" ? undefined : Number(t.replace(",", "."));
};
const strToNull = (s: string): string | null => (s.trim() === "" ? null : s.trim());

// ---------- Thành phần phụ ----------

const NONE = "__none__";

function OptionSelect({
  label,
  value,
  onChange,
  options,
  noneLabel = "Chưa chọn",
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
  noneLabel?: string;
  disabled?: boolean;
}) {
  // Giữ lại giá trị đang có (ví dụ do AI gợi ý) dù không nằm trong danh mục chuẩn.
  const extra = value && !options.includes(value) ? [value] : [];
  const items = [
    { value: NONE, label: noneLabel },
    ...[...options, ...extra].map((o) => ({ value: o, label: o })),
  ];
  return (
    <div className={disabled ? "pointer-events-none opacity-60" : undefined}>
      <FilterSelect label={label} value={value || NONE} onChange={(v) => onChange(v === NONE ? "" : v)} items={items} />
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="glass space-y-4 rounded-2xl p-4 sm:p-5">
      <div>
        <h2 className="font-heading text-base font-semibold">{title}</h2>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

// ---------- Form chính ----------

export interface SpecimenFormProps {
  initial?: Specimen | null;
  aiSuggestion?: AiSuggestion | null;
  initialImages?: UploadedImage[];
  sites: Site[];
  userId: string;
  mockMode: boolean;
  environment?: { temperature: number | null; humidity: number | null };
  /** Điền sẵn "Hoàn cảnh phát hiện" (ví dụ ghi chú ở bước chụp mẫu); hiện vật sẵn có thì ưu tiên giá trị của nó. */
  initialProvenance?: string;
  submitLabel: string;
  onSubmit: (payload: SpecimenFormPayload) => Promise<ActionResult<unknown> | void>;
  extraActions?: React.ReactNode;
  showAiVerified?: boolean;
  disabled?: boolean;
}

export function SpecimenForm({
  initial,
  aiSuggestion,
  initialImages,
  sites,
  userId,
  mockMode,
  environment,
  initialProvenance,
  submitLabel,
  onSubmit,
  extraActions,
  showAiVerified,
  disabled,
}: SpecimenFormProps) {
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;

  // Nguồn gợi ý AI: gợi ý mới truyền vào, hoặc kết quả AI đã lưu cùng hiện vật.
  const aiSource: { suggestion: AiSuggestion; confidence: number; model: string } | null = useMemo(() => {
    if (aiSuggestion) {
      return { suggestion: aiSuggestion, confidence: aiSuggestion.confidence, model: initial?.ai?.model ?? "gemini" };
    }
    if (initial?.ai) return { suggestion: initial.ai.suggestion, confidence: initial.ai.confidence, model: initial.ai.model };
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ tính một lần theo giá trị ban đầu
  }, []);

  const defaultValues = useMemo<FormValues>(() => {
    // Hiện vật sẵn có thắng; nếu không có thì điền sẵn theo gợi ý AI.
    const ai = aiSuggestion ?? null;
    const d = initial?.dimensions ?? {};
    return {
      name: initial?.name ?? ai?.name ?? "",
      otherNames: initial?.otherNames ?? ai?.otherNames ?? "",
      category: initial?.category ?? ai?.category ?? "",
      material: initial?.material ?? ai?.material ?? "",
      period: initial?.period ?? ai?.period ?? "",
      ageEstimate: initial?.ageEstimate ?? ai?.ageEstimate ?? "",
      siteId: initial?.siteId ?? "",
      locationNote: initial?.locationNote ?? "",
      length: numToStr(d.length),
      width: numToStr(d.width),
      height: numToStr(d.height),
      diameter: numToStr(d.diameter),
      weight: numToStr(d.weight),
      condition: initial?.condition ?? ai?.condition ?? "",
      decoration: initial?.decoration ?? ai?.decoration ?? "",
      function: initial?.function ?? ai?.function ?? "",
      provenance: initial?.provenance ?? initialProvenance ?? "",
      description: initial?.description ?? ai?.description ?? "",
      temperature: numToStr(initial?.temperature ?? environment?.temperature),
      humidity: numToStr(initial?.humidity ?? environment?.humidity),
      aiVerified: initial?.ai?.verified ?? false,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- giá trị ban đầu chỉ tính một lần
  }, []);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues });

  // Chia sẻ nội dung đang điền cho trợ lý AI (nếu trang có trợ lý). Chờ ngừng gõ một chút rồi mới gửi.
  const setChatSample = useSetLabChatSample();
  const liveValues = useWatch({ control });
  useEffect(() => {
    const timer = setTimeout(() => setChatSample(describeForm(liveValues as Partial<FormValues>)), 500);
    return () => clearTimeout(timer);
  }, [liveValues, setChatSample]);
  useEffect(() => () => setChatSample(null), [setChatSample]);

  // ---------- Ảnh ----------
  const [items, setItems] = useState<ImageItem[]>(() => {
    const existing: ImageItem[] = [...(initial?.images ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((im) => ({ key: `e:${im.id}`, kind: "existing", id: im.id, url: im.url, alt: im.alt ?? "" }));
    const uploaded: ImageItem[] = (initialImages ?? []).map((u) => ({
      key: `u:${u.path}`,
      kind: "uploaded",
      path: u.path,
      url: u.url,
      alt: u.alt ?? "",
    }));
    return [...existing, ...uploaded].slice(0, MAX_IMAGES);
  });
  const [primaryKey, setPrimaryKey] = useState<string | null>(() => {
    const primary = initial?.images.find((im) => im.isPrimary);
    if (primary) return `e:${primary.id}`;
    if (initial?.images[0]) return `e:${initial.images[0].id}`;
    return initialImages?.[0] ? `u:${initialImages[0].path}` : null;
  });
  const [imagesDirty, setImagesDirty] = useState(false);

  // Ảnh đã tải lên của lần gửi trước (nếu gửi lỗi giữa chừng thì không tải lại, tránh ảnh mồ côi).
  const uploadCache = useRef(new Map<string, UploadedImage>());
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  // Giải phóng URL xem trước của ảnh mới khi rời form.
  useEffect(() => {
    return () => {
      for (const it of itemsRef.current) if (it.kind === "new") URL.revokeObjectURL(it.url);
    };
  }, []);

  function handleAdd(files: File[]) {
    const added: ImageItem[] = files.map((file) => ({
      key: `n:${crypto.randomUUID()}`,
      kind: "new",
      file,
      url: URL.createObjectURL(file),
      alt: file.name,
    }));
    setItems((prev) => [...prev, ...added].slice(0, MAX_IMAGES));
    setPrimaryKey((p) => p ?? added[0]?.key ?? null);
    setImagesDirty(true);
  }

  function handleRemove(key: string) {
    const target = items.find((i) => i.key === key);
    if (target?.kind === "new") URL.revokeObjectURL(target.url);
    const rest = items.filter((i) => i.key !== key);
    setItems(rest);
    if (key === primaryKey) setPrimaryKey(rest[0]?.key ?? null);
    uploadCache.current.delete(key);
    setImagesDirty(true);
  }

  // ---------- Gửi ----------
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState<{ label: string; value: number } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Cảnh báo khi rời trang với thay đổi chưa lưu.
  useEffect(() => {
    if ((!isDirty && !imagesDirty) || saved) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty, imagesDirty, saved]);

  async function submit(values: FormValues) {
    setFormError(null);
    setSubmitting(true);
    try {
      // 1. Thu nhỏ + tải lên các ảnh mới chưa có trong bộ nhớ đệm.
      const pending = items.filter((i) => i.kind === "new" && !uploadCache.current.has(i.key));
      if (pending.length > 0) {
        const resized: File[] = [];
        for (let i = 0; i < pending.length; i++) {
          setProgress({ label: `Đang xử lý ảnh ${i + 1}/${pending.length}`, value: (i / pending.length) * 50 });
          const it = pending[i];
          if (it.kind === "new") resized.push(await resizeImage(it.file));
        }
        setProgress({ label: "Đang tải ảnh lên...", value: 60 });
        const up = await uploadImages(resized, { userId, mockMode });
        pending.forEach((it, i) => uploadCache.current.set(it.key, up[i]));
      }

      // 2. Ghép dữ liệu gửi đi.
      const uploaded: UploadedImage[] = [];
      for (const it of items) {
        if (it.kind === "uploaded") uploaded.push({ path: it.path, url: it.url, alt: it.alt || null });
        else if (it.kind === "new") {
          const u = uploadCache.current.get(it.key);
          if (u) uploaded.push(u);
        }
      }
      const keptExisting = new Set(items.filter((i) => i.kind === "existing").map((i) => (i.kind === "existing" ? i.id : "")));
      const removedImageIds = (initial?.images ?? []).filter((im) => !keptExisting.has(im.id)).map((im) => im.id);

      const primaryItem = items.find((i) => i.key === primaryKey);
      let primaryImageId: string | null = null;
      if (primaryItem?.kind === "existing") primaryImageId = primaryItem.id;
      else if (primaryItem?.kind === "uploaded") primaryImageId = primaryItem.path;
      else if (primaryItem?.kind === "new") primaryImageId = uploadCache.current.get(primaryItem.key)?.path ?? null;

      const dimensions: Dimensions = {};
      for (const k of ["length", "width", "height", "diameter", "weight"] as const) {
        const n = strToNum(values[k]);
        if (n !== undefined) dimensions[k] = n;
      }

      let ai: SpecimenAi | null = null;
      if (aiSource) {
        ai = {
          model: aiSource.model,
          confidence: aiSource.confidence,
          suggestion: aiSource.suggestion,
          verified: showAiVerified ? values.aiVerified : (initial?.ai?.verified ?? false),
        };
      }

      const payload: SpecimenFormPayload = {
        input: {
          name: values.name.trim(),
          otherNames: strToNull(values.otherNames),
          category: strToNull(values.category),
          material: strToNull(values.material),
          period: strToNull(values.period),
          ageEstimate: strToNull(values.ageEstimate),
          siteId: strToNull(values.siteId),
          locationNote: strToNull(values.locationNote),
          dimensions,
          condition: strToNull(values.condition),
          decoration: strToNull(values.decoration),
          function: strToNull(values.function),
          provenance: strToNull(values.provenance),
          description: strToNull(values.description),
          temperature: strToNum(values.temperature) ?? null,
          humidity: strToNum(values.humidity) ?? null,
          ai,
        },
        uploaded,
        removedImageIds,
        primaryImageId,
      };

      setProgress({ label: "Đang lưu...", value: 90 });
      const result = await onSubmit(payload);
      if (result && !result.ok) {
        setFormError(result.error);
        toast.error(result.error);
        return;
      }
      setSaved(true);
    } catch (e) {
      const msg = e instanceof Error && e.message ? e.message : "Có lỗi xảy ra, vui lòng thử lại.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
      setProgress(null);
    }
  }

  const locked = Boolean(disabled) || submitting;
  const err = (k: keyof FormValues) => errors[k]?.message;

  return (
    <form onSubmit={(e) => void handleSubmit(submit)(e)} noValidate className="space-y-5">
      <fieldset disabled={locked} className="m-0 min-w-0 space-y-5 border-0 p-0">
        {aiSource && (
          <div className="glass-strong flex gap-3 rounded-2xl border border-primary/30 p-4">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 space-y-2 text-sm">
              <p className="font-medium">Gợi ý từ AI (độ tin cậy {Math.round(aiSource.confidence * 100)}%)</p>
              <p className="text-muted-foreground">
                Các ô bên dưới đã được điền sẵn theo gợi ý. AI có thể sai, hãy kiểm tra và sửa lại trước khi lưu.
              </p>
              {aiSource.suggestion.notes && (
                <p className="text-xs text-muted-foreground">Ghi chú của AI: {aiSource.suggestion.notes}</p>
              )}
              {showAiVerified && (
                <label className="flex cursor-pointer items-center gap-2 pt-1">
                  <Controller
                    control={control}
                    name="aiVerified"
                    render={({ field }) => (
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(c) => field.onChange(c === true)}
                        aria-label="Tôi đã kiểm tra và xác nhận kết quả AI"
                      />
                    )}
                  />
                  <span>Tôi đã kiểm tra và xác nhận kết quả AI</span>
                </label>
              )}
            </div>
          </div>
        )}

        <Section title="Nhận diện">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Tên hiện vật (bắt buộc)" htmlFor={id("name")} error={err("name")}>
              <Input id={id("name")} aria-invalid={errors.name ? true : undefined} autoComplete="off" {...register("name")} />
            </FormField>
            <FormField label="Tên gọi khác" htmlFor={id("otherNames")} error={err("otherNames")}>
              <Input id={id("otherNames")} aria-invalid={errors.otherNames ? true : undefined} {...register("otherNames")} />
            </FormField>
          </div>
        </Section>

        <Section title="Phân loại và niên đại">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Loại hiện vật" htmlFor={id("category")}>
              <Controller
                control={control}
                name="category"
                render={({ field }) => (
                  <OptionSelect label="Loại hiện vật" value={field.value} onChange={field.onChange} options={CATEGORIES} />
                )}
              />
            </FormField>
            <FormField label="Chất liệu" htmlFor={id("material")}>
              <Controller
                control={control}
                name="material"
                render={({ field }) => (
                  <OptionSelect label="Chất liệu" value={field.value} onChange={field.onChange} options={MATERIALS} />
                )}
              />
            </FormField>
            <FormField label="Thời kỳ" htmlFor={id("period")}>
              <Controller
                control={control}
                name="period"
                render={({ field }) => (
                  <OptionSelect label="Thời kỳ" value={field.value} onChange={field.onChange} options={PERIODS} />
                )}
              />
            </FormField>
            <FormField label="Niên đại ước tính" htmlFor={id("ageEstimate")} error={err("ageEstimate")}>
              <Input
                id={id("ageEstimate")}
                placeholder="Ví dụ: khoảng 2.500 năm"
                aria-invalid={errors.ageEstimate ? true : undefined}
                {...register("ageEstimate")}
              />
            </FormField>
          </div>
        </Section>

        <Section title="Địa điểm" hint="Chọn di chỉ nếu biết. Nếu chưa rõ, để trống và ghi chú vị trí bên dưới.">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Di chỉ / hang động" htmlFor={id("siteId")}>
              <Controller
                control={control}
                name="siteId"
                render={({ field }) => (
                  <FilterSelect
                    label="Di chỉ / hang động"
                    value={field.value || NONE}
                    onChange={(v) => field.onChange(v === NONE ? "" : v)}
                    items={[
                      { value: NONE, label: "Chưa rõ vị trí" },
                      ...sites.map((s) => ({ value: s.id, label: s.province ? `${s.name} (${s.province})` : s.name })),
                    ]}
                  />
                )}
              />
            </FormField>
            <FormField label="Ghi chú vị trí" htmlFor={id("locationNote")} error={err("locationNote")}>
              <Input
                id={id("locationNote")}
                placeholder="Ví dụ: gần cửa hang, tầng đất thứ hai"
                aria-invalid={errors.locationNote ? true : undefined}
                {...register("locationNote")}
              />
            </FormField>
          </div>
        </Section>

        <Section title="Kích thước" hint="Đơn vị: milimet (mm); khối lượng tính bằng gam (g). Có thể bỏ trống.">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {(
              [
                ["length", "Dài (mm)"],
                ["width", "Rộng (mm)"],
                ["height", "Cao (mm)"],
                ["diameter", "Đường kính (mm)"],
                ["weight", "Khối lượng (g)"],
              ] as const
            ).map(([k, label]) => (
              <FormField key={k} label={label} htmlFor={id(k)} error={err(k)}>
                <Input id={id(k)} inputMode="decimal" aria-invalid={errors[k] ? true : undefined} {...register(k)} />
              </FormField>
            ))}
          </div>
        </Section>

        <Section title="Tình trạng và đặc điểm">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Tình trạng" htmlFor={id("condition")}>
              <Controller
                control={control}
                name="condition"
                render={({ field }) => (
                  <OptionSelect label="Tình trạng" value={field.value} onChange={field.onChange} options={CONDITIONS} />
                )}
              />
            </FormField>
            <FormField label="Công dụng" htmlFor={id("function")} error={err("function")}>
              <Input id={id("function")} aria-invalid={errors.function ? true : undefined} {...register("function")} />
            </FormField>
            <FormField label="Hoa văn, trang trí" htmlFor={id("decoration")} error={err("decoration")}>
              <Input id={id("decoration")} aria-invalid={errors.decoration ? true : undefined} {...register("decoration")} />
            </FormField>
            <FormField label="Hoàn cảnh phát hiện" htmlFor={id("provenance")} error={err("provenance")}>
              <Input id={id("provenance")} aria-invalid={errors.provenance ? true : undefined} {...register("provenance")} />
            </FormField>
          </div>
        </Section>

        <Section title="Mô tả">
          <FormField label="Mô tả chi tiết" htmlFor={id("description")} error={err("description")}>
            <Textarea
              id={id("description")}
              rows={5}
              aria-invalid={errors.description ? true : undefined}
              {...register("description")}
            />
          </FormField>
        </Section>

        <Section title="Ảnh" hint={`Tối đa ${MAX_IMAGES} ảnh. Ảnh được thu nhỏ tự động trước khi tải lên.`}>
          <ImageUploader
            items={items}
            primaryKey={primaryKey}
            max={MAX_IMAGES}
            disabled={locked}
            onAdd={handleAdd}
            onRemove={handleRemove}
            onSetPrimary={(k) => {
              setPrimaryKey(k);
              setImagesDirty(true);
            }}
          />
        </Section>

        <Section title="Môi trường lúc chụp" hint="Lấy từ cảm biến nếu có, có thể sửa tay.">
          <div className="grid grid-cols-2 gap-4 sm:max-w-md">
            <FormField label="Nhiệt độ (°C)" htmlFor={id("temperature")} error={err("temperature")}>
              <Input
                id={id("temperature")}
                inputMode="decimal"
                aria-invalid={errors.temperature ? true : undefined}
                {...register("temperature")}
              />
            </FormField>
            <FormField label="Độ ẩm (%)" htmlFor={id("humidity")} error={err("humidity")}>
              <Input
                id={id("humidity")}
                inputMode="decimal"
                aria-invalid={errors.humidity ? true : undefined}
                {...register("humidity")}
              />
            </FormField>
          </div>
        </Section>
      </fieldset>

      {formError && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {formError}
        </p>
      )}

      {progress && (
        <div role="status" aria-live="polite" className="space-y-1.5">
          <p className="text-xs text-muted-foreground">{progress.label}</p>
          <Progress value={progress.value} aria-label={progress.label} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="lg" disabled={locked} aria-busy={submitting}>
          {submitting && <Loader2 className="animate-spin" aria-hidden />}
          {submitting ? "Đang xử lý..." : submitLabel}
        </Button>
        {extraActions}
      </div>
    </form>
  );
}
