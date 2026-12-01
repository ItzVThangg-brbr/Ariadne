"use server";

// Server Action của khu kiểm duyệt. Chỉ nhà khảo cổ; vai trò và người thực hiện luôn lấy ở server (requireActor).

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActor, runAction, type ActionResult } from "@/lib/actions/guard";
import {
  addLog,
  addSpecimenImages,
  getSpecimen,
  listFeedback,
  listReports,
  removeSpecimenImage,
  resolveReport,
  setCommentHidden,
  setPrimaryImage,
  setSpecimenStatus,
  updateSpecimen,
} from "@/lib/data";
import { DataError } from "@/lib/data/errors";
import type { FeedbackEntry, Page } from "@/lib/data/types";
import { parseSpecimenPayload } from "@/lib/specimen-form-data";

const idSchema = z.string().trim().min(1, "Thiếu mã đối tượng.").max(100, "Mã đối tượng không hợp lệ.");
const rejectSchema = z.object({
  reason: z.string().trim().min(1, "Hãy chọn lý do từ chối.").max(200, "Lý do tối đa 200 ký tự."),
  note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự."),
});
const OTHER_REASON = "Lý do khác";

/** Đọc input bằng zod; sai thì ném DataError với thông điệp tiếng Việt đầu tiên. */
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new DataError(result.error.issues[0]?.message || "Dữ liệu không hợp lệ.");
  return result.data;
}

/** Làm mới danh sách kiểm duyệt và các trang cộng đồng. */
function refresh() {
  revalidatePath("/lab/moderation");
  revalidatePath("/community");
  revalidatePath("/community/[id]", "page");
}

/**
 * Duyệt bài. expectedUpdatedAt (tùy chọn) là updatedAt lúc người duyệt mở bài: nếu tác giả đã sửa sau đó
 * thì từ chối duyệt để người duyệt xem lại bản mới.
 */
export async function approveAction(specimenId: string, expectedUpdatedAt?: string): Promise<ActionResult<void>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const id = parse(idSchema, specimenId);
    const expected = parse(z.string().max(64).optional(), expectedUpdatedAt);
    await setSpecimenStatus(id, "approved", actor, { expectedUpdatedAt: expected });
    await addLog({ action: "specimen.approve", targetType: "specimen", targetId: id }, actor);
    refresh();
  });
}

export async function rejectAction(
  specimenId: string,
  input: { reason: string; note: string },
): Promise<ActionResult<void>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const id = parse(idSchema, specimenId);
    const { reason, note } = parse(rejectSchema, input);
    if (reason === OTHER_REASON && note.length < 3) throw new DataError("Hãy ghi rõ lý do từ chối.");
    const text = (note && reason !== OTHER_REASON ? `${reason}: ${note}` : note || reason).slice(0, 700);
    await setSpecimenStatus(id, "rejected", actor, { reason: text });
    await addLog({ action: "specimen.reject", targetType: "specimen", targetId: id, meta: { reason: text } }, actor);
    refresh();
  });
}

export async function resolveReportAction(
  reportId: string,
  status: "resolved" | "dismissed",
): Promise<ActionResult<void>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const id = parse(idSchema, reportId);
    const next = parse(z.enum(["resolved", "dismissed"]), status);
    await resolveReport(id, next, actor);
    await addLog({ action: "report.resolve", targetType: "report", targetId: id, meta: { status: next } }, actor);
    refresh();
  });
}

/** Tìm báo cáo đang mở ở server để biết đối tượng thật, không tin đối tượng do client gửi. */
async function findOpenReport(reportId: string, actor: Awaited<ReturnType<typeof requireActor>>) {
  const open = await listReports(actor, "open");
  const report = open.find((r) => r.id === reportId);
  if (!report) throw new DataError("Báo cáo không tồn tại hoặc đã được xử lý.");
  return report;
}

export async function hideCommentAndResolveAction(reportId: string): Promise<ActionResult<void>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const id = parse(idSchema, reportId);
    const report = await findOpenReport(id, actor);
    if (report.targetType !== "comment") throw new DataError("Báo cáo này không phải về bình luận.");
    await setCommentHidden(report.targetId, true, actor);
    await addLog(
      { action: "comment.hide", targetType: "comment", targetId: report.targetId, meta: { hidden: true, reportId: id } },
      actor,
    );
    await resolveReport(id, "resolved", actor);
    await addLog({ action: "report.resolve", targetType: "report", targetId: id, meta: { status: "resolved" } }, actor);
    refresh();
  });
}

export async function unpublishFromReportAction(reportId: string): Promise<ActionResult<void>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const id = parse(idSchema, reportId);
    const report = await findOpenReport(id, actor);
    if (report.targetType !== "specimen") throw new DataError("Báo cáo này không phải về hiện vật.");
    const specimen = await getSpecimen(report.targetId, actor);
    // Chỉ gỡ khi bài còn đang đăng; nếu đã được gỡ từ trước thì chỉ đóng báo cáo.
    if (specimen && specimen.status === "approved") {
      await setSpecimenStatus(report.targetId, "draft", actor);
      await addLog(
        { action: "specimen.unpublish", targetType: "specimen", targetId: report.targetId, meta: { reportId: id } },
        actor,
      );
    }
    await resolveReport(id, "resolved", actor);
    await addLog({ action: "report.resolve", targetType: "report", targetId: id, meta: { status: "resolved" } }, actor);
    refresh();
  });
}

/** Lưu chỉnh sửa của nhà khảo cổ cho một đóng góp. KHÔNG đổi trạng thái. */
export async function updateForModerationAction(specimenId: string, rawPayload: unknown): Promise<ActionResult<void>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const id = parse(idSchema, specimenId);
    const payload = parseSpecimenPayload(rawPayload);

    const current = await getSpecimen(id, actor);
    if (!current) throw new DataError("Không tìm thấy hiện vật.");

    await updateSpecimen(id, payload.input, actor);

    // Xóa ảnh: chỉ xóa ảnh thật sự thuộc hiện vật này.
    const ownIds = new Set(current.images.map((i) => i.id));
    for (const imageId of payload.removedImageIds) {
      if (ownIds.has(imageId)) await removeSpecimenImage(imageId, actor);
    }

    // Thêm ảnh mới. Thứ tự trả về khớp thứ tự gửi lên nên dùng để đổi path -> id ảnh.
    const added = payload.uploaded.length > 0 ? await addSpecimenImages(id, payload.uploaded, actor) : [];

    // primaryImageId: id ảnh cũ, hoặc path của ảnh vừa tải lên (quy ước của SpecimenForm).
    if (payload.primaryImageId) {
      const wanted = payload.primaryImageId;
      let primaryId: string | null = null;
      if (ownIds.has(wanted) && !payload.removedImageIds.includes(wanted)) primaryId = wanted;
      else {
        const at = payload.uploaded.findIndex((u) => u.path === wanted);
        if (at >= 0 && added[at]) primaryId = added[at].id;
      }
      if (primaryId) await setPrimaryImage(id, primaryId, actor);
    }

    await addLog({ action: "specimen.update", targetType: "specimen", targetId: id, meta: { by: "moderation" } }, actor);
    refresh();
  });
}

/** Tải thêm góp ý (phân trang bằng cursor). */
export async function loadMoreFeedbackAction(cursor: string): Promise<ActionResult<Page<FeedbackEntry>>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const c = parse(z.string().trim().min(1).max(500), cursor);
    return listFeedback(actor, c);
  });
}
