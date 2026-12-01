"use server";

import { z } from "zod";
import { requireActor, runAction, type ActionResult } from "@/lib/actions/guard";
import { addCapture, deleteCaptures, listCaptures, setCaptureNote, type Capture } from "@/lib/data/captures";
import { DataError } from "@/lib/data/errors";

const idSchema = z.string().min(1).max(100);

function parse<T extends z.ZodType>(schema: T, raw: unknown): z.infer<T> {
  const result = schema.safeParse(raw);
  if (!result.success) throw new DataError("Dữ liệu không hợp lệ.");
  return result.data;
}

const newCaptureSchema = z.object({
  // chế độ thử gửi data URL nên cho phép dài; chế độ thật kiểm tiền tố uid ở lớp dữ liệu
  path: z.string().min(3).max(900_000),
  source: z.enum(["auto-stop", "interval", "manual", "upload"]),
  temperature: z.number().min(-40).max(80).nullable(),
  humidity: z.number().min(0).max(100).nullable(),
});

export async function addCaptureAction(raw: unknown): Promise<ActionResult<Capture>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    return addCapture(actor, parse(newCaptureSchema, raw));
  });
}

export async function loadMoreCapturesAction(raw: unknown): Promise<ActionResult<Capture[]>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    return listCaptures(actor, parse(z.string().datetime({ offset: true }), raw));
  });
}

export async function setCaptureNoteAction(id: unknown, note: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    await setCaptureNote(actor, parse(idSchema, id), parse(z.string().max(500), note));
  });
}

export async function deleteCapturesAction(ids: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    await deleteCaptures(actor, parse(z.array(idSchema).min(1).max(60), ids));
  });
}
