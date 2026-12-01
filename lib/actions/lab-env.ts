"use server";

// Server Action cho khu /lab: cảnh báo cảm biến, cài đặt, di chỉ, nhật ký. Mọi hàm đều xác thực ở server.

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActor, runAction, type ActionResult } from "@/lib/actions/guard";
import { DataError } from "@/lib/data/errors";
import { addLog, listLogs } from "@/lib/data/logs";
import { saveSettings } from "@/lib/data/settings";
import { saveSite } from "@/lib/data/sites";
import type { AppSettings, LogEntry, Page, Site } from "@/lib/data/types";
import { saveSettingsInputSchema, saveSiteInputSchema } from "@/components/lab/settings/schemas";

/** Đọc input bằng zod, sai thì báo lỗi tiếng Việt (thông điệp đầu tiên). */
function parse<T extends z.ZodType>(schema: T, raw: unknown): z.infer<T> {
  const result = schema.safeParse(raw);
  if (!result.success) throw new DataError(result.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.");
  return result.data;
}

// ---------- Cảnh báo cảm biến ----------

const sensorAlertSchema = z.object({
  sensorId: z.union([z.literal(1), z.literal(2)]),
  metric: z.enum(["humidity", "temperature", "connection"]),
  kind: z.enum(["low", "high", "offline"]),
  phase: z.enum(["start", "end"]),
});

/** Ghi nhật ký khi trạng thái cảnh báo cảm biến đổi (bắt đầu hoặc hết). */
export async function logSensorAlertAction(raw: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const input = parse(sensorAlertSchema, raw);
    await addLog(
      {
        action: "sensor.alert",
        targetType: "sensor",
        targetId: `dht${input.sensorId}`,
        meta: { metric: input.metric, kind: input.kind, phase: input.phase },
      },
      actor,
    );
  });
}

// ---------- Cài đặt ----------

export async function saveSettingsAction(raw: unknown): Promise<ActionResult<AppSettings>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const input = parse(saveSettingsInputSchema, raw);

    const patch: Partial<AppSettings> =
      input.section === "thresholds"
        ? { ...input.values }
        : { chatDailyLimit: input.values.chatDailyLimit, aiPrompts: input.values.prompts };
    const saved = await saveSettings(patch, actor);

    await addLog(
      { action: "settings.update", targetType: "settings", meta: { section: input.section, fields: Object.keys(patch) } },
      actor,
    );
    revalidatePath("/lab/settings");
    revalidatePath("/lab/monitor");
    return saved;
  });
}

// ---------- Di chỉ ----------

export async function saveSiteAction(raw: unknown): Promise<ActionResult<Site>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const input = parse(saveSiteInputSchema, raw);
    const site = await saveSite(
      {
        id: input.id,
        name: input.name,
        province: input.province ?? null,
        description: input.description ?? null,
        lat: input.locationKnown ? (input.lat ?? null) : null,
        lng: input.locationKnown ? (input.lng ?? null) : null,
        locationKnown: input.locationKnown,
      },
      actor,
    );
    await addLog(
      { action: "site.save", targetType: "site", targetId: site.id, meta: { name: site.name, created: !input.id } },
      actor,
    );
    revalidatePath("/lab/settings");
    revalidatePath("/community");
    return site;
  });
}

// ---------- Nhật ký ----------

const logQuerySchema = z.object({
  action: z.string().max(100).optional(),
  actorQuery: z.string().max(80).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  cursor: z.string().max(400).optional(),
});

/** Tải thêm nhật ký theo con trỏ (cùng bộ lọc với lần tải đầu). */
export async function loadMoreLogsAction(raw: unknown): Promise<ActionResult<Page<LogEntry>>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const input = parse(logQuerySchema, raw);
    return listLogs(actor, { ...input, limit: 30 });
  });
}
