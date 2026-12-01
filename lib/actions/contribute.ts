"use server";

// Server Actions của luồng đóng góp hiện vật. Mọi hành động đều xác thực ở server:
// id người dùng và vai trò lấy từ phiên, trạng thái bài do server quyết định (client chỉ nói "ý định").

import { revalidatePath } from "next/cache";
import { requireActor, runAction, type ActionResult } from "@/lib/actions/guard";
import {
  addLog,
  addSpecimenImages,
  createSpecimen,
  deleteSpecimen,
  getSpecimen,
  removeSpecimenImage,
  setPrimaryImage,
  setSpecimenStatus,
  updateSpecimen,
} from "@/lib/data";
import { DataError } from "@/lib/data/errors";
import type { Actor, Specimen, SpecimenImage, SpecimenInput, SpecimenStatus } from "@/lib/data/types";
import { MAX_IMAGES, parseSpecimenPayload, type SpecimenFormPayload } from "@/lib/specimen-form-data";

type Intent = "submit" | "draft";
type Saved = { id: string; status: SpecimenStatus };

function parseIntent(value: unknown): Intent {
  return value === "submit" ? "submit" : "draft";
}

function parseId(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > 100) {
    throw new DataError("Mã hiện vật không hợp lệ.");
  }
  return value.trim();
}

/** Trạng thái khi "gửi": thành viên luôn là chờ duyệt, nhà khảo cổ được đăng thẳng. Không bao giờ lấy từ client. */
function submitTarget(actor: Actor): "pending" | "approved" {
  return actor.role === "expert" ? "approved" : "pending";
}

/** Bỏ kết quả AI khỏi dữ liệu client gửi lên: luồng đóng góp không cho tự đặt (hoặc tự "xác nhận") kết quả AI. */
function sanitizeInput(input: SpecimenInput): SpecimenInput {
  return { ...input, ai: undefined };
}

function refresh(id?: string) {
  revalidatePath("/profile");
  revalidatePath("/community");
  revalidatePath("/lab/vault");
  revalidatePath("/lab/moderation");
  if (id) revalidatePath(`/community/${id}`);
}

function assertImageCount(kept: number, added: number) {
  const total = kept + added;
  if (total < 1) throw new DataError("Hãy thêm ít nhất 1 ảnh cho hiện vật.");
  if (total > MAX_IMAGES) throw new DataError(`Mỗi hiện vật tối đa ${MAX_IMAGES} ảnh.`);
}

/** Đồng bộ ảnh: xóa ảnh cũ bị bỏ, thêm ảnh mới, rồi đặt ảnh chính. */
async function syncImages(specimenId: string, payload: SpecimenFormPayload, actor: Actor, existing: SpecimenImage[]) {
  const existingMap = new Map(existing.map((img) => [img.id, img]));
  // Chỉ xóa ảnh thật sự thuộc hiện vật này (bỏ qua id lạ do client gửi).
  const removed = payload.removedImageIds.filter((id) => existingMap.has(id));
  for (const id of removed) await removeSpecimenImage(id, actor);

  const added = await addSpecimenImages(specimenId, payload.uploaded, actor);

  // primaryImageId: id ảnh cũ, hoặc path của ảnh vừa tải lên (quy ước của SpecimenForm).
  const primary = payload.primaryImageId;
  if (!primary) return;
  let targetId: string | null = null;
  let alreadyPrimary = false;
  const old = existingMap.get(primary);
  if (old && !removed.includes(primary)) {
    targetId = old.id;
    alreadyPrimary = old.isPrimary;
  } else {
    const index = payload.uploaded.findIndex((u) => u.path === primary);
    if (index >= 0 && added[index]) {
      targetId = added[index].id;
      alreadyPrimary = added[index].isPrimary;
    }
  }
  if (targetId && !alreadyPrimary) await setPrimaryImage(specimenId, targetId, actor);
}

/** Tạo mới: luôn tạo bản nháp trước, gắn ảnh xong mới chuyển trạng thái (để lỗi giữa chừng không để lại bài nửa vời). */
async function createContribution(raw: unknown, intent: Intent): Promise<Saved> {
  const actor = await requireActor("member");
  const payload = parseSpecimenPayload(raw);
  assertImageCount(0, payload.uploaded.length);

  const created = await createSpecimen(sanitizeInput(payload.input), actor, { status: "draft" });
  try {
    await syncImages(created.id, payload, actor, []);
  } catch (error) {
    // Dọn bản nháp vừa tạo để không để lại hiện vật không có ảnh.
    try {
      await deleteSpecimen(created.id, actor);
    } catch (cleanupError) {
      console.error("[contribute] Không dọn được bản nháp lỗi:", cleanupError);
    }
    throw error;
  }

  let status: SpecimenStatus = "draft";
  if (intent === "submit") {
    try {
      const updated = await setSpecimenStatus(created.id, submitTarget(actor), actor);
      status = updated.status;
    } catch (error) {
      const reason = error instanceof DataError ? error.message : "Có lỗi xảy ra.";
      refresh(created.id);
      throw new DataError(`Đã lưu thành bản nháp nhưng chưa gửi duyệt được: ${reason}`);
    }
  }

  await addLog({ action: "specimen.create", targetType: "specimen", targetId: created.id, meta: { status } }, actor);
  refresh(created.id);
  return { id: created.id, status };
}

/** Gửi duyệt (thành viên) hoặc đăng ngay (nhà khảo cổ) một đóng góp mới. */
export async function submitContributionAction(raw: unknown): Promise<ActionResult<Saved>> {
  return runAction(() => createContribution(raw, "submit"));
}

/** Lưu bản nháp một đóng góp mới. */
export async function saveDraftAction(raw: unknown): Promise<ActionResult<Saved>> {
  return runAction(() => createContribution(raw, "draft"));
}

/**
 * Sửa bài của chính mình (nháp, chờ duyệt, bị từ chối).
 * intent "submit": gửi duyệt / gửi lại; "draft": chỉ lưu thay đổi, không đổi trạng thái.
 */
export async function updateContributionAction(id: unknown, intent: unknown, raw: unknown): Promise<ActionResult<Saved>> {
  return runAction(async () => {
    const actor = await requireActor("member");
    const specimenId = parseId(id);
    const action = parseIntent(intent);

    const current = await getSpecimen(specimenId, actor);
    if (!current || current.authorId !== actor.id) throw new DataError("Không tìm thấy bài đóng góp của bạn.");
    if (current.status === "approved") throw new DataError("Bài đã đăng không sửa được ở đây.");

    const payload = parseSpecimenPayload(raw);
    const existingIds = new Set(current.images.map((img) => img.id));
    const removedCount = payload.removedImageIds.filter((rid) => existingIds.has(rid)).length;
    assertImageCount(current.images.length - removedCount, payload.uploaded.length);

    await updateSpecimen(specimenId, sanitizeInput(payload.input), actor);
    await syncImages(specimenId, payload, actor, current.images);

    let status: SpecimenStatus = current.status;
    const target = submitTarget(actor);
    if (action === "submit" && current.status !== target) {
      const updated = await setSpecimenStatus(specimenId, target, actor);
      status = updated.status;
    }

    await addLog(
      { action: "specimen.update", targetType: "specimen", targetId: specimenId, meta: { from: current.status, to: status } },
      actor,
    );
    refresh(specimenId);
    return { id: specimenId, status };
  });
}

/** Gửi duyệt một bản nháp (hoặc bài bị từ chối) từ danh sách "Đóng góp của tôi". */
export async function submitDraftAction(id: unknown): Promise<ActionResult<Saved>> {
  return runAction(async () => {
    const actor = await requireActor("member");
    const specimenId = parseId(id);
    const current = await getSpecimen(specimenId, actor);
    if (!current || current.authorId !== actor.id) throw new DataError("Không tìm thấy bài đóng góp của bạn.");
    if (current.status !== "draft" && current.status !== "rejected") {
      throw new DataError("Chỉ gửi duyệt được bản nháp hoặc bài bị từ chối.");
    }
    if (current.images.length < 1) throw new DataError("Hãy thêm ít nhất 1 ảnh trước khi gửi duyệt.");

    const updated = await setSpecimenStatus(specimenId, submitTarget(actor), actor);
    await addLog(
      { action: "specimen.submit", targetType: "specimen", targetId: specimenId, meta: { status: updated.status } },
      actor,
    );
    refresh(specimenId);
    return { id: specimenId, status: updated.status };
  });
}

/** Xóa bản nháp hoặc bài bị từ chối của chính mình. */
export async function deleteContributionAction(id: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const actor = await requireActor("member");
    const specimenId = parseId(id);
    const current: Specimen | null = await getSpecimen(specimenId, actor);
    if (!current || current.authorId !== actor.id) throw new DataError("Không tìm thấy bài đóng góp của bạn.");
    if (current.status !== "draft" && current.status !== "rejected") {
      throw new DataError("Chỉ xóa được bản nháp hoặc bài bị từ chối.");
    }
    await deleteSpecimen(specimenId, actor);
    await addLog({ action: "specimen.delete", targetType: "specimen", targetId: specimenId }, actor);
    refresh();
    return { id: specimenId };
  });
}
