"use server";

// Server Action cho khu /lab: chụp mẫu (tạo nháp), kho riêng (sửa, đăng, gỡ, xóa, lịch sử).
// Mọi hành động xác thực ở server bằng requireActor("expert") và chỉ làm việc trên hiện vật của CHÍNH người gọi.
// Không nhận id người dùng, vai trò hay trạng thái từ client.

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActor, runAction, type ActionResult } from "@/lib/actions/guard";
import {
  addLog,
  addSpecimenImages,
  createSpecimen,
  deleteSpecimen,
  getSpecimen,
  listRevisions,
  removeSpecimenImage,
  setPrimaryImage,
  setSpecimenStatus,
  updateSpecimen,
} from "@/lib/data";
import { DataError } from "@/lib/data/errors";
import type { Actor, Specimen, SpecimenRevision } from "@/lib/data/types";
import { parseSpecimenPayload, type SpecimenFormPayload } from "@/lib/specimen-form-data";

const idSchema = z.string().trim().min(1).max(100);

function parseId(raw: unknown): string {
  const result = idSchema.safeParse(raw);
  if (!result.success) throw new DataError("Mã hiện vật không hợp lệ.");
  return result.data;
}

/** Lấy hiện vật và bảo đảm là của chính người gọi (kho riêng: mỗi nhà khảo cổ một kho). */
async function requireOwn(id: string, actor: Actor): Promise<Specimen> {
  const spec = await getSpecimen(id, actor);
  if (!spec || spec.authorId !== actor.id) {
    throw new DataError("Không tìm thấy hiện vật trong kho riêng của bạn.");
  }
  return spec;
}

function refreshPages(id?: string) {
  revalidatePath("/lab/vault");
  revalidatePath("/community");
  if (id) {
    revalidatePath(`/lab/vault/${id}`);
    revalidatePath(`/community/${id}`);
  }
}

/** Xóa ảnh cũ, thêm ảnh mới, đặt ảnh chính theo payload của SpecimenForm. */
async function applyImages(spec: Specimen, payload: SpecimenFormPayload, actor: Actor): Promise<void> {
  const existingIds = new Set(spec.images.map((i) => i.id));
  // Chỉ xóa ảnh thật sự thuộc hiện vật này (không tin id từ client).
  const toRemove = payload.removedImageIds.filter((id) => existingIds.has(id));
  for (const imageId of toRemove) await removeSpecimenImage(imageId, actor);

  const uploaded = payload.uploaded;
  const added =
    uploaded.length > 0
      ? await addSpecimenImages(
          spec.id,
          uploaded.map((u) => ({ path: u.path, url: u.url, alt: u.alt ?? null })),
          actor,
        )
      : [];
  // Lớp dữ liệu trả ảnh mới theo đúng thứ tự gửi lên.
  const pathToId = new Map<string, string>();
  uploaded.forEach((u, i) => {
    const created = added[i];
    if (created) pathToId.set(u.path, created.id);
  });

  // primaryImageId: id ảnh cũ, hoặc path của ảnh vừa tải lên (quy ước của SpecimenForm).
  const wanted = payload.primaryImageId;
  if (!wanted) return;
  if (existingIds.has(wanted)) {
    if (toRemove.includes(wanted)) return;
    if (spec.images.find((i) => i.id === wanted)?.isPrimary) return;
    await setPrimaryImage(spec.id, wanted, actor);
    return;
  }
  const newId = pathToId.get(wanted);
  if (newId) await setPrimaryImage(spec.id, newId, actor);
}

/** Bước 3 của /lab/capture: lưu nháp kèm ảnh vào kho riêng. */
export async function createDraftFromCaptureAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const payload = parseSpecimenPayload(raw);
    const created = await createSpecimen(payload.input, actor, { status: "draft" });
    try {
      await applyImages(created, payload, actor);
    } catch (error) {
      // Không để lại nháp dở dang (bấm gửi lại sẽ tạo trùng).
      try {
        await deleteSpecimen(created.id, actor);
      } catch (cleanupError) {
        console.error("[specimens] Dọn nháp lỗi sau khi thêm ảnh thất bại:", cleanupError);
      }
      throw error;
    }
    await addLog(
      { action: "specimen.create", targetType: "specimen", targetId: created.id, meta: { source: "capture", code: created.code } },
      actor,
    );
    refreshPages(created.id);
    return { id: created.id };
  });
}

/** Lưu chỉnh sửa một hiện vật trong kho riêng (nội dung và ảnh). */
export async function updateSpecimenAction(id: unknown, raw: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const specimenId = parseId(id);
    const payload = parseSpecimenPayload(raw);
    const spec = await requireOwn(specimenId, actor);
    await updateSpecimen(specimenId, payload.input, actor);
    await applyImages(spec, payload, actor);
    await addLog({ action: "specimen.update", targetType: "specimen", targetId: specimenId }, actor);
    refreshPages(specimenId);
    return { id: specimenId };
  });
}

/** Đăng thẳng lên cộng đồng (nháp hoặc bị từ chối thành đã duyệt); nhà khảo cổ không cần ai duyệt. */
export async function publishAction(id: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const specimenId = parseId(id);
    await requireOwn(specimenId, actor);
    await setSpecimenStatus(specimenId, "approved", actor);
    await addLog({ action: "specimen.publish", targetType: "specimen", targetId: specimenId }, actor);
    refreshPages(specimenId);
    return { id: specimenId };
  });
}

/** Gỡ bài đã đăng về nháp. */
export async function unpublishAction(id: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const specimenId = parseId(id);
    await requireOwn(specimenId, actor);
    await setSpecimenStatus(specimenId, "draft", actor);
    await addLog({ action: "specimen.unpublish", targetType: "specimen", targetId: specimenId }, actor);
    refreshPages(specimenId);
    return { id: specimenId };
  });
}

/** Xóa hiện vật khỏi kho riêng (luật chi tiết do lớp dữ liệu kiểm tra). */
export async function deleteAction(id: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const specimenId = parseId(id);
    const spec = await requireOwn(specimenId, actor);
    await deleteSpecimen(specimenId, actor);
    await addLog(
      { action: "specimen.delete", targetType: "specimen", targetId: specimenId, meta: { code: spec.code, name: spec.name } },
      actor,
    );
    refreshPages(specimenId);
    return { id: specimenId };
  });
}

/** Lịch sử chỉnh sửa của một hiện vật trong kho riêng. */
export async function listRevisionsAction(id: unknown): Promise<ActionResult<SpecimenRevision[]>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const specimenId = parseId(id);
    await requireOwn(specimenId, actor);
    return listRevisions(specimenId, actor);
  });
}
