"use server";

import { z } from "zod";
import { requireActor, runAction, type ActionResult } from "@/lib/actions/guard";
import { DataError } from "@/lib/data/errors";
import { listHistory, recordReadings, type HistoryPoint } from "@/lib/data/history";

const samplesSchema = z
  .array(
    z.object({
      sensorId: z.union([z.literal(1), z.literal(2)]),
      temperature: z.number().min(-40).max(80),
      humidity: z.number().min(0).max(100),
    }),
  )
  .min(1)
  .max(2);

export async function recordReadingsAction(raw: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireActor("expert");
    const parsed = samplesSchema.safeParse(raw);
    if (!parsed.success) throw new DataError("Số đo không hợp lệ.");
    await recordReadings(parsed.data);
  });
}

export async function loadHistoryAction(raw: unknown): Promise<ActionResult<HistoryPoint[]>> {
  return runAction(async () => {
    await requireActor("expert");
    const parsed = z.enum(["1h", "24h", "7d"]).safeParse(raw);
    if (!parsed.success) throw new DataError("Khoảng thời gian không hợp lệ.");
    return listHistory(parsed.data);
  });
}
