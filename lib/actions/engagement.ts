"use server";

// Server Action cho tương tác cộng đồng: thích, bình luận, báo cáo.
// Người thực hiện luôn lấy từ server (requireActor), không nhận id hay vai trò từ client.

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActor, runAction, type ActionResult } from "@/lib/actions/guard";
import {
  addComment,
  addLog,
  createReport,
  deleteComment,
  editComment,
  setCommentHidden,
  toggleLike,
} from "@/lib/data";
import { DataError } from "@/lib/data/errors";
import type { Comment } from "@/lib/data/types";

const idSchema = z.string().trim().min(1).max(100);
const bodySchema = z.string().trim().min(1, "Bình luận không được để trống.").max(1000, "Bình luận tối đa 1000 ký tự.");

/** Đọc input bằng zod; sai thì ném DataError với thông điệp tiếng Việt đầu tiên. */
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new DataError(result.error.issues[0]?.message || "Dữ liệu không hợp lệ.");
  return result.data;
}

/** Làm mới mọi trang chi tiết hiện vật và danh sách cộng đồng. */
function refresh() {
  revalidatePath("/community/[id]", "page");
}

export async function toggleLikeAction(specimenId: string): Promise<ActionResult<{ liked: boolean; likeCount: number }>> {
  return runAction(async () => {
    const actor = await requireActor("member");
    const id = parse(idSchema, specimenId);
    const result = await toggleLike(id, actor);
    refresh();
    return result;
  });
}

export async function addCommentAction(specimenId: string, body: string): Promise<ActionResult<Comment>> {
  return runAction(async () => {
    const actor = await requireActor("member");
    const id = parse(idSchema, specimenId);
    const text = parse(bodySchema, body);
    const comment = await addComment(id, text, actor);
    await addLog({ action: "comment.create", targetType: "comment", targetId: comment.id, meta: { specimenId: id } }, actor);
    refresh();
    return comment;
  });
}

export async function editCommentAction(commentId: string, body: string): Promise<ActionResult<Comment>> {
  return runAction(async () => {
    const actor = await requireActor("member");
    const id = parse(idSchema, commentId);
    const text = parse(bodySchema, body);
    const comment = await editComment(id, text, actor);
    await addLog({ action: "comment.edit", targetType: "comment", targetId: id }, actor);
    refresh();
    return comment;
  });
}

export async function deleteCommentAction(commentId: string): Promise<ActionResult<void>> {
  return runAction(async () => {
    const actor = await requireActor("member");
    const id = parse(idSchema, commentId);
    await deleteComment(id, actor);
    await addLog({ action: "comment.delete", targetType: "comment", targetId: id }, actor);
    refresh();
  });
}

export async function setCommentHiddenAction(commentId: string, hidden: boolean): Promise<ActionResult<void>> {
  return runAction(async () => {
    const actor = await requireActor("expert");
    const id = parse(idSchema, commentId);
    const flag = parse(z.boolean(), hidden);
    await setCommentHidden(id, flag, actor);
    await addLog({ action: "comment.hide", targetType: "comment", targetId: id, meta: { hidden: flag } }, actor);
    refresh();
  });
}

const reportSchema = z.object({
  targetType: z.enum(["specimen", "comment"]),
  targetId: idSchema,
  reason: z.string().trim().min(1, "Vui lòng chọn lý do báo cáo.").max(200),
  note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự.").nullish(),
});

export async function reportAction(input: {
  targetType: "specimen" | "comment";
  targetId: string;
  reason: string;
  note?: string | null;
}): Promise<ActionResult<void>> {
  return runAction(async () => {
    const actor = await requireActor("member");
    const data = parse(reportSchema, input);
    await createReport(data, actor);
    await addLog(
      { action: "report.create", targetType: data.targetType, targetId: data.targetId, meta: { reason: data.reason } },
      actor,
    );
  });
}
