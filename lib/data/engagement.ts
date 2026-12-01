// Tương tác cộng đồng: thích, bình luận, báo cáo vi phạm.
// Chỉ dùng ở server. Hai nhánh (mock / Supabase) dùng cùng luật quyền và cùng thông điệp lỗi.

import { isMock, throwDb } from "@/lib/data/db";
import { DataError } from "@/lib/data/errors";
import { getStore, newId, nowIso, recount } from "@/lib/data/mock/store";
import { assertExpert, canSeeSpecimen, HIDDEN_COMMENT_TEXT, isExpert, UUID_RE } from "@/lib/data/rules";
import type {
  Actor,
  Comment,
  Report,
  ReportStatus,
  ReportTarget,
  SpecimenStatus,
} from "@/lib/data/types";
import { createClient } from "@/lib/supabase/server";

const NOT_FOUND_SPECIMEN = "Không tìm thấy hiện vật.";
const NOT_FOUND_COMMENT = "Không tìm thấy bình luận.";
const HIDDEN_NO_DELETE = "Bình luận đã bị ẩn bởi nhà khảo cổ, bạn không thể xóa.";

type Supabase = Awaited<ReturnType<typeof createClient>>;

interface CommentRow {
  id: string;
  specimen_id: string;
  author_id: string | null;
  author_name: string;
  body: string;
  hidden: boolean;
  created_at: string;
  edited_at: string | null;
}

const COMMENT_COLUMNS = "id, specimen_id, author_id, author_name, body, hidden, created_at, edited_at";

function rowToComment(row: CommentRow): Comment {
  return {
    id: row.id,
    specimenId: row.specimen_id,
    authorId: row.author_id ?? "",
    authorName: row.author_name,
    body: row.body,
    createdAt: row.created_at,
    editedAt: row.edited_at,
    hidden: row.hidden,
  };
}

function cleanBody(body: string): string {
  const text = (body ?? "").trim();
  if (text.length < 1 || text.length > 1000) throw new DataError("Bình luận cần từ 1 đến 1000 ký tự.");
  return text;
}

/** Đọc nhẹ một hiện vật (qua RLS); không thấy hoặc không có quyền thì ném "Không tìm thấy". */
async function visibleSpecimenLite(supabase: Supabase, id: string, actor: Actor) {
  if (!UUID_RE.test(id)) throw new DataError(NOT_FOUND_SPECIMEN);
  const { data, error } = await supabase
    .from("specimens")
    .select("id, status, author_id, like_count")
    .eq("id", id)
    .maybeSingle();
  if (error) throwDb(error, "Tải hiện vật");
  if (!data) throw new DataError(NOT_FOUND_SPECIMEN);
  const spec = {
    id: data.id as string,
    status: data.status as SpecimenStatus,
    authorId: (data.author_id as string | null) ?? "",
    likeCount: data.like_count as number,
  };
  if (!canSeeSpecimen(spec, actor)) throw new DataError(NOT_FOUND_SPECIMEN);
  return spec;
}

// =============================================================================
// Thích
// =============================================================================

/** Bật/tắt thích. Chỉ thích được hiện vật đã đăng. */
export async function toggleLike(specimenId: string, actor: Actor): Promise<{ liked: boolean; likeCount: number }> {
  if (isMock()) {
    const store = getStore();
    const rec = store.specimens.find((s) => s.id === specimenId);
    if (!rec || !canSeeSpecimen(rec, actor)) throw new DataError(NOT_FOUND_SPECIMEN);
    if (rec.status !== "approved") throw new DataError("Chỉ thích được hiện vật đã đăng.");
    const index = store.likes.findIndex((l) => l.specimenId === specimenId && l.userId === actor.id);
    let liked: boolean;
    if (index >= 0) {
      store.likes.splice(index, 1);
      liked = false;
    } else {
      store.likes.push({ specimenId, userId: actor.id });
      liked = true;
    }
    recount(store, specimenId);
    return { liked, likeCount: rec.likeCount };
  }

  const supabase = await createClient();
  const spec = await visibleSpecimenLite(supabase, specimenId, actor);
  if (spec.status !== "approved") throw new DataError("Chỉ thích được hiện vật đã đăng.");

  const { data: existing, error: readError } = await supabase
    .from("likes")
    .select("specimen_id")
    .eq("specimen_id", specimenId)
    .eq("user_id", actor.id)
    .maybeSingle();
  if (readError) throwDb(readError, "Đọc lượt thích");

  let liked: boolean;
  if (existing) {
    const { error } = await supabase.from("likes").delete().eq("specimen_id", specimenId).eq("user_id", actor.id);
    if (error) throwDb(error, "Bỏ thích");
    liked = false;
  } else {
    const { error } = await supabase.from("likes").insert({ specimen_id: specimenId, user_id: actor.id });
    // 23505: bấm hai lần liên tiếp, lượt thích đã có rồi
    if (error && error.code !== "23505") throwDb(error, "Thích hiện vật");
    liked = true;
  }

  // số đếm do trigger cập nhật; đọc lại để trả đúng
  const { data: after, error: countError } = await supabase
    .from("specimens")
    .select("like_count")
    .eq("id", specimenId)
    .maybeSingle();
  if (countError) throwDb(countError, "Đọc số lượt thích");
  return { liked, likeCount: (after?.like_count as number | undefined) ?? spec.likeCount };
}

// =============================================================================
// Bình luận
// =============================================================================

/** Bình luận của một hiện vật, cũ trước. Bình luận bị ẩn hiện nội dung thay thế với người không phải nhà khảo cổ. */
export async function listComments(specimenId: string, viewer: Actor | null): Promise<Comment[]> {
  if (!viewer) return [];
  if (isMock()) {
    const store = getStore();
    const rec = store.specimens.find((s) => s.id === specimenId);
    if (!rec || !canSeeSpecimen(rec, viewer)) return [];
    const expert = isExpert(viewer);
    return store.comments
      .filter((c) => c.specimenId === specimenId)
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
      .map((c) => ({ ...c, body: c.hidden && !expert ? HIDDEN_COMMENT_TEXT : c.body }));
  }
  if (!UUID_RE.test(specimenId)) return [];
  const supabase = await createClient();
  // view comments_public đã che nội dung bình luận bị ẩn ở tầng CSDL
  const { data, error } = await supabase
    .from("comments_public")
    .select(COMMENT_COLUMNS)
    .eq("specimen_id", specimenId)
    .order("created_at", { ascending: true })
    .limit(500);
  if (error) throwDb(error, "Tải bình luận");
  return ((data ?? []) as unknown as CommentRow[]).map(rowToComment);
}

export async function addComment(specimenId: string, body: string, actor: Actor): Promise<Comment> {
  const text = cleanBody(body);

  if (isMock()) {
    const store = getStore();
    const rec = store.specimens.find((s) => s.id === specimenId);
    if (!rec || !canSeeSpecimen(rec, actor)) throw new DataError(NOT_FOUND_SPECIMEN);
    const comment: Comment = {
      id: newId(),
      specimenId,
      authorId: actor.id,
      authorName: actor.name,
      body: text,
      createdAt: nowIso(),
      editedAt: null,
      hidden: false,
    };
    store.comments.push(comment);
    recount(store, specimenId);
    return { ...comment };
  }

  const supabase = await createClient();
  await visibleSpecimenLite(supabase, specimenId, actor);
  const { data, error } = await supabase
    .from("comments")
    .insert({ specimen_id: specimenId, author_id: actor.id, author_name: actor.name, body: text })
    .select(COMMENT_COLUMNS)
    .single();
  if (error) throwDb(error, "Thêm bình luận");
  return rowToComment(data as unknown as CommentRow);
}

/** Đọc một bình luận qua view đã che (mọi người đọc được nếu thấy hiện vật). */
async function fetchCommentRow(supabase: Supabase, id: string): Promise<CommentRow> {
  if (!UUID_RE.test(id)) throw new DataError(NOT_FOUND_COMMENT);
  const { data, error } = await supabase.from("comments_public").select(COMMENT_COLUMNS).eq("id", id).maybeSingle();
  if (error) throwDb(error, "Tải bình luận");
  if (!data) throw new DataError(NOT_FOUND_COMMENT);
  return data as unknown as CommentRow;
}

/** Chỉ tác giả sửa bình luận của mình (không sửa được khi đã bị ẩn). */
export async function editComment(id: string, body: string, actor: Actor): Promise<Comment> {
  const text = cleanBody(body);

  if (isMock()) {
    const store = getStore();
    const comment = store.comments.find((c) => c.id === id);
    if (!comment) throw new DataError(NOT_FOUND_COMMENT);
    if (comment.authorId !== actor.id) throw new DataError("Bạn chỉ sửa được bình luận của mình.");
    if (comment.hidden) throw new DataError("Bình luận đã bị ẩn, không thể sửa.");
    comment.body = text;
    comment.editedAt = nowIso();
    return { ...comment };
  }

  const supabase = await createClient();
  const row = await fetchCommentRow(supabase, id);
  if (row.author_id !== actor.id) throw new DataError("Bạn chỉ sửa được bình luận của mình.");
  if (row.hidden) throw new DataError("Bình luận đã bị ẩn, không thể sửa.");
  const { data, error } = await supabase
    .from("comments")
    .update({ body: text })
    .eq("id", id)
    .select(COMMENT_COLUMNS)
    .maybeSingle();
  if (error) throwDb(error, "Sửa bình luận");
  if (!data) throw new DataError("Bạn chỉ sửa được bình luận của mình.");
  return rowToComment(data as unknown as CommentRow);
}

/** Tác giả hoặc nhà khảo cổ xóa bình luận. */
export async function deleteComment(id: string, actor: Actor): Promise<void> {
  if (isMock()) {
    const store = getStore();
    const comment = store.comments.find((c) => c.id === id);
    if (!comment) throw new DataError(NOT_FOUND_COMMENT);
    if (comment.authorId !== actor.id && !isExpert(actor)) {
      throw new DataError("Bạn không có quyền xóa bình luận này.");
    }
    // Hai chế độ giống nhau: bình luận đã bị ẩn thì chỉ nhà khảo cổ được xóa (RLS không cho tác giả thấy dòng đó).
    if (comment.hidden && !isExpert(actor)) throw new DataError(HIDDEN_NO_DELETE);
    store.comments = store.comments.filter((c) => c.id !== id);
    recount(store, comment.specimenId);
    return;
  }

  const supabase = await createClient();
  const row = await fetchCommentRow(supabase, id);
  if (row.author_id !== actor.id && !isExpert(actor)) {
    throw new DataError("Bạn không có quyền xóa bình luận này.");
  }
  if (row.hidden && !isExpert(actor)) throw new DataError(HIDDEN_NO_DELETE);
  const { data, error } = await supabase.from("comments").delete().eq("id", id).select("id").maybeSingle();
  if (error) throwDb(error, "Xóa bình luận");
  if (!data) throw new DataError("Bạn không có quyền xóa bình luận này.");
}

/** Chỉ nhà khảo cổ ẩn hoặc hiện lại bình luận. */
export async function setCommentHidden(id: string, hidden: boolean, actor: Actor): Promise<void> {
  assertExpert(actor, "Chỉ nhà khảo cổ mới được ẩn bình luận.");

  if (isMock()) {
    const comment = getStore().comments.find((c) => c.id === id);
    if (!comment) throw new DataError(NOT_FOUND_COMMENT);
    comment.hidden = hidden;
    return;
  }

  if (!UUID_RE.test(id)) throw new DataError(NOT_FOUND_COMMENT);
  const supabase = await createClient();
  const { data, error } = await supabase.from("comments").update({ hidden }).eq("id", id).select("id").maybeSingle();
  if (error) throwDb(error, "Ẩn bình luận");
  if (!data) throw new DataError(NOT_FOUND_COMMENT);
}

// =============================================================================
// Báo cáo
// =============================================================================

interface ReportRow {
  id: string;
  target_type: ReportTarget;
  target_id: string;
  reason: string;
  note: string | null;
  reporter_id: string | null;
  reporter_name: string;
  status: ReportStatus;
  created_at: string;
}

function summarizeSpecimen(code: string, name: string) {
  return `${code} · ${name}`;
}

function summarizeComment(body: string) {
  const text = body.length > 120 ? `${body.slice(0, 120)}…` : body;
  return `Bình luận: "${text}"`;
}

const DELETED_SUMMARY = "Nội dung đã bị xóa.";

export async function createReport(
  input: { targetType: ReportTarget; targetId: string; reason: string; note?: string | null },
  actor: Actor,
): Promise<void> {
  if (input.targetType !== "specimen" && input.targetType !== "comment") {
    throw new DataError("Loại nội dung báo cáo không hợp lệ.");
  }
  const reason = (input.reason ?? "").trim();
  if (!reason || reason.length > 200) throw new DataError("Vui lòng chọn lý do báo cáo.");
  const note = (input.note ?? "").trim().slice(0, 1000) || null;
  const notFound = new DataError("Không tìm thấy nội dung cần báo cáo.");
  const own = new DataError("Bạn không thể báo cáo nội dung của chính mình.");
  const duplicate = new DataError("Bạn đã báo cáo nội dung này rồi.");

  if (isMock()) {
    const store = getStore();
    if (input.targetType === "specimen") {
      const rec = store.specimens.find((s) => s.id === input.targetId);
      if (!rec || !canSeeSpecimen(rec, actor)) throw notFound;
      if (rec.authorId === actor.id) throw own;
    } else {
      const comment = store.comments.find((c) => c.id === input.targetId);
      const rec = comment && store.specimens.find((s) => s.id === comment.specimenId);
      if (!comment || !rec || !canSeeSpecimen(rec, actor)) throw notFound;
      if (comment.authorId === actor.id) throw own;
    }
    const dup = store.reports.some(
      (r) =>
        r.status === "open" &&
        r.reporterId === actor.id &&
        r.targetType === input.targetType &&
        r.targetId === input.targetId,
    );
    if (dup) throw duplicate;
    store.reports.push({
      id: newId(),
      targetType: input.targetType,
      targetId: input.targetId,
      reason,
      note,
      reporterId: actor.id,
      reporterName: actor.name,
      status: "open",
      createdAt: nowIso(),
    });
    return;
  }

  if (!UUID_RE.test(input.targetId)) throw notFound;
  const supabase = await createClient();
  if (input.targetType === "specimen") {
    const { data, error } = await supabase
      .from("specimens")
      .select("id, status, author_id")
      .eq("id", input.targetId)
      .maybeSingle();
    if (error) throwDb(error, "Kiểm tra nội dung báo cáo");
    if (!data || !canSeeSpecimen({ status: data.status as SpecimenStatus, authorId: (data.author_id as string) ?? "" }, actor)) {
      throw notFound;
    }
    if (data.author_id === actor.id) throw own;
  } else {
    const comment = await fetchCommentRow(supabase, input.targetId).catch(() => null);
    if (!comment) throw notFound;
    if (comment.author_id === actor.id) throw own;
  }

  const { error } = await supabase.from("reports").insert({
    target_type: input.targetType,
    target_id: input.targetId,
    reason,
    note,
    reporter_id: actor.id,
    reporter_name: actor.name,
  });
  // 23505: chỉ số duy nhất "một báo cáo đang mở cho mỗi người và đối tượng"
  if (error?.code === "23505") throw duplicate;
  if (error) throwDb(error, "Gửi báo cáo");
}

/** Danh sách báo cáo (chỉ nhà khảo cổ), mới nhất trước. */
export async function listReports(actor: Actor, status?: ReportStatus): Promise<Report[]> {
  assertExpert(actor, "Chỉ nhà khảo cổ mới được xem báo cáo.");

  if (isMock()) {
    const store = getStore();
    return store.reports
      .filter((r) => !status || r.status === status)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((r) => {
        let targetSummary = DELETED_SUMMARY;
        if (r.targetType === "specimen") {
          const s = store.specimens.find((x) => x.id === r.targetId);
          if (s) targetSummary = summarizeSpecimen(s.code, s.name);
        } else {
          const c = store.comments.find((x) => x.id === r.targetId);
          if (c) targetSummary = summarizeComment(c.body);
        }
        return { ...r, targetSummary };
      });
  }

  const supabase = await createClient();
  let query = supabase
    .from("reports")
    .select("id, target_type, target_id, reason, note, reporter_id, reporter_name, status, created_at");
  if (status) query = query.eq("status", status);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(300);
  if (error) throwDb(error, "Tải báo cáo");
  const rows = (data ?? []) as unknown as ReportRow[];

  const specimenIds = [...new Set(rows.filter((r) => r.target_type === "specimen").map((r) => r.target_id))];
  const commentIds = [...new Set(rows.filter((r) => r.target_type === "comment").map((r) => r.target_id))];
  const specimenSummary = new Map<string, string>();
  const commentSummary = new Map<string, string>();
  if (specimenIds.length > 0) {
    const { data: specs, error: e1 } = await supabase.from("specimens").select("id, code, name").in("id", specimenIds);
    if (e1) throwDb(e1, "Tải hiện vật bị báo cáo");
    for (const s of specs ?? []) specimenSummary.set(s.id as string, summarizeSpecimen(s.code as string, s.name as string));
  }
  if (commentIds.length > 0) {
    const { data: cmts, error: e2 } = await supabase.from("comments").select("id, body").in("id", commentIds);
    if (e2) throwDb(e2, "Tải bình luận bị báo cáo");
    for (const c of cmts ?? []) commentSummary.set(c.id as string, summarizeComment(c.body as string));
  }

  return rows.map((r) => ({
    id: r.id,
    targetType: r.target_type,
    targetId: r.target_id,
    targetSummary:
      (r.target_type === "specimen" ? specimenSummary.get(r.target_id) : commentSummary.get(r.target_id)) ??
      DELETED_SUMMARY,
    reason: r.reason,
    note: r.note,
    reporterId: r.reporter_id ?? "",
    reporterName: r.reporter_name,
    status: r.status,
    createdAt: r.created_at,
  }));
}

/** Xử lý báo cáo đang mở: đánh dấu đã xử lý hoặc bác bỏ. */
export async function resolveReport(
  id: string,
  status: "resolved" | "dismissed",
  actor: Actor,
): Promise<void> {
  assertExpert(actor, "Chỉ nhà khảo cổ mới được xử lý báo cáo.");
  if (status !== "resolved" && status !== "dismissed") throw new DataError("Trạng thái xử lý không hợp lệ.");
  const gone = new DataError("Báo cáo không tồn tại hoặc đã được xử lý.");

  if (isMock()) {
    const report = getStore().reports.find((r) => r.id === id);
    if (!report || report.status !== "open") throw gone;
    report.status = status;
    return;
  }

  if (!UUID_RE.test(id)) throw gone;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .update({ status })
    .eq("id", id)
    .eq("status", "open")
    .select("id")
    .maybeSingle();
  if (error) throwDb(error, "Xử lý báo cáo");
  if (!data) throw gone;
}
