"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/form-field";
import { saveSiteAction } from "@/lib/actions/lab-env";
import type { Site } from "@/lib/data/types";
import { siteFormSchema, siteFormToInput, type SiteFormValues } from "@/components/lab/settings/schemas";

const EMPTY: SiteFormValues = { name: "", province: "", description: "", lat: "", lng: "", locationKnown: true };

function toForm(site: Site): SiteFormValues {
  return {
    name: site.name,
    province: site.province ?? "",
    description: site.description ?? "",
    lat: site.lat === null ? "" : String(site.lat),
    lng: site.lng === null ? "" : String(site.lng),
    locationKnown: site.locationKnown,
  };
}

function SiteForm({ site, onDone, onCancel }: { site: Site | null; onDone: () => void; onCancel: () => void }) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SiteFormValues>({ resolver: zodResolver(siteFormSchema), defaultValues: site ? toForm(site) : EMPTY });
  const known = useWatch({ control, name: "locationKnown" });

  async function onSubmit(values: SiteFormValues) {
    setServerError(null);
    const res = await saveSiteAction(siteFormToInput(values, site?.id));
    if (!res.ok) return setServerError(res.error);
    toast.success(site ? "Đã cập nhật di chỉ" : "Đã thêm di chỉ");
    onDone();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="glass-strong space-y-4 rounded-2xl p-5" noValidate>
      <h3 className="text-base font-semibold">{site ? `Sửa di chỉ: ${site.name}` : "Thêm di chỉ mới"}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Tên di chỉ / hang" htmlFor="site-name" error={errors.name?.message}>
          <Input id="site-name" {...register("name")} />
        </FormField>
        <FormField label="Tỉnh / thành" htmlFor="site-province" error={errors.province?.message}>
          <Input id="site-province" {...register("province")} />
        </FormField>
      </div>
      <FormField label="Mô tả" htmlFor="site-description" error={errors.description?.message}>
        <Textarea id="site-description" rows={3} {...register("description")} />
      </FormField>

      <div className="flex items-center gap-2">
        <Controller
          control={control}
          name="locationKnown"
          render={({ field }) => (
            <Switch
              id="site-unknown"
              // Công tắc "chưa rõ vị trí" là nghịch đảo của locationKnown.
              checked={!field.value}
              onCheckedChange={(v) => field.onChange(!v)}
              aria-label="Chưa rõ vị trí"
            />
          )}
        />
        <Label htmlFor="site-unknown" className="cursor-pointer">
          Chưa rõ vị trí (không hiện lên bản đồ)
        </Label>
      </div>

      {known && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Vĩ độ (-90 đến 90)" htmlFor="site-lat" error={errors.lat?.message}>
            <Input id="site-lat" inputMode="decimal" placeholder="ví dụ 21.0285" {...register("lat")} />
          </FormField>
          <FormField label="Kinh độ (-180 đến 180)" htmlFor="site-lng" error={errors.lng?.message}>
            <Input id="site-lng" inputMode="decimal" placeholder="ví dụ 105.8542" {...register("lng")} />
          </FormField>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Tọa độ chính xác chỉ nhà khảo cổ thấy. Thành viên và khách chỉ thấy vị trí đã làm tròn (sai lệch khoảng 11 km)
        để bảo vệ di chỉ.
      </p>

      {serverError && (
        <p role="alert" className="text-sm text-destructive">
          {serverError}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Đang lưu..." : site ? "Lưu thay đổi" : "Thêm di chỉ"}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Hủy
        </Button>
      </div>
    </form>
  );
}

export function SitesManager({ sites }: { sites: Site[] }) {
  const router = useRouter();
  // "new" = đang thêm; id = đang sửa; null = chỉ xem danh sách
  const [editing, setEditing] = useState<"new" | string | null>(null);
  const editingSite = editing && editing !== "new" ? (sites.find((s) => s.id === editing) ?? null) : null;

  function done() {
    setEditing(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{sites.length} di chỉ. Đây là tọa độ chính xác (chỉ bạn thấy).</p>
        {editing === null && (
          <Button onClick={() => setEditing("new")}>
            <Plus /> Thêm di chỉ
          </Button>
        )}
      </div>

      {editing !== null && (
        <SiteForm
          key={editing}
          site={editingSite}
          onDone={done}
          onCancel={() => setEditing(null)}
        />
      )}

      {sites.length === 0 ? (
        <div className="glass p-6 text-center text-sm text-muted-foreground">
          Chưa có di chỉ nào. Bấm &quot;Thêm di chỉ&quot; để tạo di chỉ đầu tiên.
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {sites.map((s) => (
            <li key={s.id} className="glass space-y-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{s.name}</p>
                  <p className="text-xs text-muted-foreground">{s.province || "Chưa ghi tỉnh"}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Sửa di chỉ ${s.name}`}
                  onClick={() => setEditing(s.id)}
                >
                  <Pencil />
                </Button>
              </div>
              {s.description && <p className="line-clamp-2 text-sm text-muted-foreground">{s.description}</p>}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {s.locationKnown && s.lat !== null && s.lng !== null ? (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <MapPin className="size-3.5" aria-hidden /> {s.lat}, {s.lng}
                  </span>
                ) : (
                  <Badge variant="secondary">Chưa rõ vị trí</Badge>
                )}
                <span className="text-muted-foreground">{s.specimenCount} hiện vật đã đăng</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
