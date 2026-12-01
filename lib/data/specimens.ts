// Hiện vật: danh sách công khai, kho riêng, kiểm duyệt, ảnh, lịch sử sửa.
// Chỉ dùng ở server. Mỗi hàm rẽ nhánh: dữ liệu giả (mock) hoặc Supabase; quyền hạn kiểm tra ở cả
// hai nhánh bằng cùng các hàm trong rules.ts (Supabase còn có RLS và trigger làm lớp bảo vệ chính).

import { getActor } from "@/lib/data/actor";
import { isMock, throwDb } from "@/lib/data/db";
import { DataError } from "@/lib/data/errors";
import { getStore, newId, nowIso, toSpecimen, type SpecimenRec } from "@/lib/data/mock/store";
import {
  assertCanDeleteSpecimen,
  assertCanEditSpecimen,
  assertExpert,
  buildSearchText,
  canSeeSpecimen,
  cleanSpecimenInput,
  clampLimit,
  DEFAULT_PAGE_SIZE,
  decodeCursor,
  diffFields,
  encodeCursor,
  formatCode,
  isAfterCursor,
  isExpert,
  MAX_IMAGES,
  planTransition,
  revisionSummary,
  searchTokens,
  UUID_RE,
  vnYear,
} from "@/lib/data/rules";
import type {
  Actor,
  Dimensions,
  Page,
  Specimen,
  SpecimenAi,
  SpecimenImage,
  SpecimenInput,
  SpecimenListParams,
  SpecimenRevision,
  SpecimenStatus,
} from "@/lib/data/types";
import { createClient } from "@/lib/supabase/server";

const NOT_FOUND = "Không tìm thấy hiện vật.";
const BUCKET = "specimen-images";

// =============================================================================
// Supabase: ánh xạ hàng <-> kiểu
// =============================================================================

interface ImageRow {
  id: string;
  url: string;
  position: number;
  is_primary: boolean;
  alt: string | null;
}

interface SpecimenRow {
  id: string;
  code: string;
  name: string;
  other_names: string | null;
  category: string | null;
  material: string | null;
  period: string | null;
  age_estimate: string | null;
  site_id: string | null;
  location_note: string | null;
  dimensions: Dimensions | null;
  condition: string | null;
  decoration: string | null;
  function_desc: string | null;
  provenance: string | null;
  description: string | null;
  temperature: number | null;
  humidity: number | null;
  ai: SpecimenAi | null;
  status: SpecimenStatus;
  rejected_reason: string | null;
  author_id: string | null;
  author_name: string;
  like_count: number;
  comment_count: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  specimen_images?: ImageRow[] | null;
}

const COLUMNS =
  "id, code, name, other_names, category, material, period, age_estimate, site_id, location_note, " +
  "dimensions, condition, decoration, function_desc, provenance, description, temperature, humidity, ai, " +
  "status, rejected_reason, author_id, author_name, like_count, comment_count, created_at, updated_at, " +
  "published_at, specimen_images(id, url, position, is_primary, alt)";

/**
 * URL ảnh trong CSDL lưu dạng tương đối ("/storage/v1/object/public/...", do trigger tính từ path để client
 * không chèn được URL ngoài). Ở đây ghép với địa chỉ Supabase; dòng cũ còn URL tuyệt đối thì giữ nguyên.
 */
function imageUrl(stored: string): string {
  if (!stored.startsWith("/")) return stored;
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  return `${base}${stored}`;
}

function num(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function rowToSpecimen(row: SpecimenRow, siteName: string | null, liked: boolean): Specimen {
  const images: SpecimenImage[] = (row.specimen_images ?? [])
    .map((i) => ({ id: i.id, url: imageUrl(i.url), position: i.position, isPrimary: i.is_primary, alt: i.alt }))
    .sort((a, b) => a.position - b.position);
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    otherNames: row.other_names,
    category: row.category,
    material: row.material,
    period: row.period,
    ageEstimate: row.age_estimate,
    siteId: row.site_id,
    siteName,
    locationNote: row.location_note,
    dimensions: row.dimensions ?? {},
    condition: row.condition,
    decoration: row.decoration,
    function: row.function_desc,
    provenance: row.provenance,
    description: row.description,
    images,
    temperature: num(row.temperature),
    humidity: num(row.humidity),
    ai: row.ai ?? null,
    status: row.status,
    rejectedReason: row.rejected_reason,
    authorId: row.author_id ?? "",
    authorName: row.author_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
    likeCount: row.like_count,
    commentCount: row.comment_count,
    likedByMe: liked,
  };
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Gắn tên di chỉ (đọc từ view công khai) và trạng thái "tôi đã thích" cho một lô hàng. */
async function hydrate(supabase: Supabase, rows: SpecimenRow[], viewer: Actor | null): Promise<Specimen[]> {
  if (rows.length === 0) return [];
  const siteIds = [...new Set(rows.map((r) => r.site_id).filter((v): v is string => Boolean(v)))];
  const siteNames = new Map<string, string>();
  if (siteIds.length > 0) {
    const { data, error } = await supabase.from("sites_public").select("id, name").in("id", siteIds);
    if (error) throwDb(error, "Đọc tên di chỉ");
    for (const s of data ?? []) siteNames.set(s.id as string, s.name as string);
  }
  const liked = new Set<string>();
  if (viewer) {
    const { data, error } = await supabase
      .from("likes")
      .select("specimen_id")
      .eq("user_id", viewer.id)
      .in("specimen_id", rows.map((r) => r.id));
    if (error) throwDb(error, "Đọc lượt thích");
    for (const l of data ?? []) liked.add(l.specimen_id as string);
  }
  return rows.map((r) => rowToSpecimen(r, r.site_id ? (siteNames.get(r.site_id) ?? null) : null, liked.has(r.id)));
}

async function fetchRow(supabase: Supabase, id: string): Promise<SpecimenRow | null> {
  if (!UUID_RE.test(id)) return null;
  const { data, error } = await supabase.from("specimens").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) throwDb(error, "Tải hiện vật");
  return (data as unknown as SpecimenRow | null) ?? null;
}

/** Lấy hiện vật để kiểm quyền; không thấy hoặc không có quyền xem thì ném "Không tìm thấy". */
async function fetchVisible(supabase: Supabase, id: string, actor: Actor): Promise<Specimen> {
  const row = await fetchRow(supabase, id);
  if (!row) throw new DataError(NOT_FOUND);
  const spec = rowToSpecimen(row, null, false);
  if (!canSeeSpecimen(spec, actor)) throw new DataError(NOT_FOUND);
  return spec;
}

async function siteNameOrThrow(supabase: Supabase, siteId: string): Promise<string> {
  if (!UUID_RE.test(siteId)) throw new DataError("Di chỉ không tồn tại.");
  const { data, error } = await supabase.from("sites_public").select("name").eq("id", siteId).maybeSingle();
  if (error) throwDb(error, "Kiểm tra di chỉ");
  if (!data) throw new DataError("Di chỉ không tồn tại.");
  return data.name as string;
}

/** Đổi các khóa của SpecimenInput (đã làm sạch) sang tên cột SQL. */
function toColumns(input: SpecimenInput): Record<string, unknown> {
  const map: Record<keyof SpecimenInput, string> = {
    name: "name",
    otherNames: "other_names",
    category: "category",
    material: "material",
    period: "period",
    ageEstimate: "age_estimate",
    siteId: "site_id",
    locationNote: "location_note",
    dimensions: "dimensions",
    condition: "condition",
    decoration: "decoration",
    function: "function_desc",
    provenance: "provenance",
    description: "description",
    temperature: "temperature",
    humidity: "humidity",
    ai: "ai",
  };
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(input) as (keyof SpecimenInput)[]) {
    if (input[key] !== undefined) out[map[key]] = input[key];
  }
  return out;
}

function validateImageInputs(
  images: { path: string; url: string; alt?: string | null }[],
  actor: Actor,
  mock: boolean,
) {
  for (const img of images) {
    if (img.alt && img.alt.length > 300) throw new DataError("Mô tả ảnh tối đa 300 ký tự.");
    if (mock) {
      if (!img.url.startsWith("data:image/")) throw new DataError("Ảnh không hợp lệ.");
      if (img.url.length > 3_000_000) throw new DataError("Ảnh quá lớn.");
    } else {
      const ok =
        img.path.startsWith(`${actor.id}/`) &&
        img.path.length <= 300 &&
        !img.path.includes("..") &&
        !img.path.includes("//") &&
        /^[A-Za-z0-9._\-/]+$/.test(img.path);
      if (!ok) throw new DataError("Đường dẫn ảnh không hợp lệ.");
    }
  }
}

// =============================================================================
// Mock
// =============================================================================

function findRec(id: string): SpecimenRec | undefined {
  return getStore().specimens.find((s) => s.id === id);
}

function mockVisible(id: string, actor: Actor): SpecimenRec {
  const rec = findRec(id);
  if (!rec || !canSeeSpecimen(rec, actor)) throw new DataError(NOT_FOUND);
  return rec;
}

function mockSiteName(siteId: string): string {
  const site = getStore().sites.find((s) => s.id === siteId);
  if (!site) throw new DataError("Di chỉ không tồn tại.");
  return site.name;
}

function mockNextCode(): string {
  const year = vnYear();
  const prefix = `ARI-${year}-`;
  let max = 0;
  for (const s of getStore().specimens) {
    if (s.code.startsWith(prefix)) max = Math.max(max, Number(s.code.slice(prefix.length)) || 0);
  }
  return formatCode(year, max + 1);
}

function mockSearchText(rec: SpecimenRec): string {
  return buildSearchText({
    code: rec.code,
    name: rec.name,
    otherNames: rec.otherNames,
    category: rec.category,
    material: rec.material,
    period: rec.period,
    ageEstimate: rec.ageEstimate,
    siteName: rec.siteName,
    locationNote: rec.locationNote,
    description: rec.description,
  });
}

function stripRec(rec: SpecimenRec, viewerId: string | null): Specimen {
  return toSpecimen(rec, viewerId, getStore());
}

// =============================================================================
// API: đọc
// =============================================================================

/** Hiện vật đã duyệt, mới đăng trước. q tìm không dấu; siteId "unknown" = chưa có di chỉ. */
export async function listPublished(params: SpecimenListParams, viewer: Actor | null): Promise<Page<Specimen>> {
  const limit = clampLimit(params.limit, DEFAULT_PAGE_SIZE);
  const tokens = searchTokens(params.q);
  const cursor = decodeCursor(params.cursor);
  // khách chưa đăng nhập không xem được kho (giống RLS)
  if (!viewer) return { items: [], nextCursor: null };

  if (isMock()) {
    const store = getStore();
    let list = store.specimens.filter((s) => s.status === "approved" && s.publishedAt);
    if (params.siteId === "unknown") list = list.filter((s) => s.siteId === null);
    else if (params.siteId) list = list.filter((s) => s.siteId === params.siteId);
    if (params.category) list = list.filter((s) => s.category === params.category);
    if (params.period) list = list.filter((s) => s.period === params.period);
    if (tokens.length) list = list.filter((s) => tokens.every((t) => s.searchText.includes(t)));
    list.sort((a, b) => {
      const d = Date.parse(b.publishedAt!) - Date.parse(a.publishedAt!);
      return d !== 0 ? d : a.id < b.id ? 1 : -1;
    });
    if (cursor) list = list.filter((s) => isAfterCursor({ time: s.publishedAt!, id: s.id }, cursor));
    const slice = list.slice(0, limit + 1);
    const items = slice.slice(0, limit).map((s) => stripRec(s, viewer.id));
    const last = items[items.length - 1];
    return {
      items,
      nextCursor: slice.length > limit && last ? encodeCursor(last.publishedAt!, last.id) : null,
    };
  }

  if (params.siteId && params.siteId !== "unknown" && !UUID_RE.test(params.siteId)) {
    return { items: [], nextCursor: null };
  }
  const supabase = await createClient();
  let query = supabase.from("specimens").select(COLUMNS).eq("status", "approved");
  if (params.siteId === "unknown") query = query.is("site_id", null);
  else if (params.siteId) query = query.eq("site_id", params.siteId);
  if (params.category) query = query.eq("category", params.category);
  if (params.period) query = query.eq("period", params.period);
  for (const t of tokens) query = query.ilike("search_text", `%${t}%`);
  if (cursor) {
    query = query.or(
      `published_at.lt."${cursor.time}",and(published_at.eq."${cursor.time}",id.lt.${cursor.id})`,
    );
  }
  const { data, error } = await query
    .order("published_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (error) throwDb(error, "Tải danh sách hiện vật");
  const rows = (data ?? []) as unknown as SpecimenRow[];
  const pageRows = rows.slice(0, limit);
  const items = await hydrate(supabase, pageRows, viewer);
  const last = pageRows[pageRows.length - 1];
  return {
    items,
    nextCursor: rows.length > limit && last?.published_at ? encodeCursor(last.published_at, last.id) : null,
  };
}

/** Chi tiết một hiện vật; không tồn tại hoặc không có quyền xem thì trả null. */
export async function getSpecimen(id: string, viewer: Actor | null): Promise<Specimen | null> {
  if (!viewer) return null;
  if (isMock()) {
    const rec = findRec(id);
    if (!rec || !canSeeSpecimen(rec, viewer)) return null;
    return stripRec(rec, viewer.id);
  }
  const supabase = await createClient();
  const row = await fetchRow(supabase, id);
  if (!row) return null;
  if (!canSeeSpecimen({ status: row.status, authorId: row.author_id ?? "" }, viewer)) return null;
  return (await hydrate(supabase, [row], viewer))[0];
}

/**
 * Mọi hiện vật (mọi trạng thái) của một người, mới cập nhật trước. Người gọi phải tự truyền id của chính mình
 * (kho riêng / đóng góp của tôi). Người khác chỉ thấy các bài đã duyệt (RLS và nhánh giả đều ép như vậy).
 */
export async function listByAuthor(authorId: string): Promise<Specimen[]> {
  if (isMock()) {
    const viewer = await getActor();
    const full = viewer && (viewer.id === authorId || viewer.role === "expert");
    return getStore()
      .specimens.filter((s) => s.authorId === authorId && (full || s.status === "approved"))
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .map((s) => stripRec(s, viewer?.id ?? null));
  }
  if (!UUID_RE.test(authorId)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("specimens")
    .select(COLUMNS)
    .eq("author_id", authorId)
    .order("updated_at", { ascending: false })
    .limit(500);
  if (error) throwDb(error, "Tải hiện vật của tác giả");
  return hydrate(supabase, (data ?? []) as unknown as SpecimenRow[], await getActor());
}

/** Bài chờ duyệt của mọi thành viên (chỉ nhà khảo cổ), chờ lâu nhất xếp trước. */
export async function listPending(actor: Actor): Promise<Specimen[]> {
  assertExpert(actor, "Chỉ nhà khảo cổ mới được xem danh sách chờ duyệt.");
  if (isMock()) {
    return getStore()
      .specimens.filter((s) => s.status === "pending")
      .sort((a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt))
      .map((s) => stripRec(s, actor.id));
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("specimens")
    .select(COLUMNS)
    .eq("status", "pending")
    .order("updated_at", { ascending: true })
    .limit(500);
  if (error) throwDb(error, "Tải danh sách chờ duyệt");
  return hydrate(supabase, (data ?? []) as unknown as SpecimenRow[], actor);
}

// =============================================================================
// API: ghi
// =============================================================================

/** Tạo hiện vật. Thành viên chỉ được draft/pending; nhà khảo cổ được cả approved. Mã ARI-năm-số tự sinh. */
export async function createSpecimen(
  input: SpecimenInput,
  actor: Actor,
  opts: { status: "draft" | "pending" | "approved" },
): Promise<Specimen> {
  const status = opts.status;
  if (status !== "draft" && status !== "pending" && status !== "approved") {
    throw new DataError("Trạng thái hiện vật không hợp lệ.");
  }
  if (status === "approved" && !isExpert(actor)) {
    throw new DataError("Chỉ nhà khảo cổ mới được đăng trực tiếp hiện vật.");
  }
  const clean = cleanSpecimenInput(input, actor);
  if (!clean.name) throw new DataError("Hiện vật cần có tên.");

  if (isMock()) {
    const store = getStore();
    const siteName = clean.siteId ? mockSiteName(clean.siteId) : null;
    const now = nowIso();
    const rec: SpecimenRec = {
      id: newId(),
      code: mockNextCode(),
      name: clean.name,
      otherNames: clean.otherNames ?? null,
      category: clean.category ?? null,
      material: clean.material ?? null,
      period: clean.period ?? null,
      ageEstimate: clean.ageEstimate ?? null,
      siteId: clean.siteId ?? null,
      siteName,
      locationNote: clean.locationNote ?? null,
      dimensions: clean.dimensions ?? {},
      condition: clean.condition ?? null,
      decoration: clean.decoration ?? null,
      function: clean.function ?? null,
      provenance: clean.provenance ?? null,
      description: clean.description ?? null,
      images: [],
      temperature: clean.temperature ?? null,
      humidity: clean.humidity ?? null,
      ai: clean.ai ?? null,
      status,
      rejectedReason: null,
      authorId: actor.id,
      authorName: actor.name,
      createdAt: now,
      updatedAt: now,
      publishedAt: status === "approved" ? now : null,
      likeCount: 0,
      commentCount: 0,
      likedByMe: false,
      searchText: "",
    };
    rec.searchText = mockSearchText(rec);
    store.specimens.push(rec);
    return stripRec(rec, actor.id);
  }

  const supabase = await createClient();
  const siteName = clean.siteId ? await siteNameOrThrow(supabase, clean.siteId) : null;
  const columns = toColumns(clean);
  const { data, error } = await supabase
    .from("specimens")
    .insert({
      ...columns,
      status,
      author_id: actor.id,
      author_name: actor.name,
      search_text: buildSearchText({ ...clean, siteName }),
    })
    .select("id, code")
    .single();
  if (error) throwDb(error, "Tạo hiện vật");

  // mã kiểm kê do CSDL sinh sau khi ghi: cập nhật lại chuỗi tìm kiếm để tìm được theo mã
  const { error: searchError } = await supabase
    .from("specimens")
    .update({ search_text: buildSearchText({ ...clean, siteName, code: data.code as string }) })
    .eq("id", data.id as string);
  if (searchError) console.error("[data] Cập nhật search_text sau khi tạo:", searchError);

  const created = await getSpecimen(data.id as string, actor);
  if (!created) throw new DataError(NOT_FOUND);
  return created;
}

/** Sửa nội dung: tác giả sửa bài chưa đăng của mình; nhà khảo cổ sửa mọi bài. Ghi lịch sử sửa. */
export async function updateSpecimen(id: string, input: SpecimenInput, actor: Actor): Promise<Specimen> {
  const clean = cleanSpecimenInput(input, actor);
  if (clean.name === null || (clean.name !== undefined && !clean.name.trim())) {
    throw new DataError("Hiện vật cần có tên.");
  }

  if (isMock()) {
    const rec = mockVisible(id, actor);
    assertCanEditSpecimen(rec, actor);
    if (clean.siteId) mockSiteName(clean.siteId);
    const changed = diffFields(stripRec(rec, actor.id), clean);
    if (changed.length === 0) return stripRec(rec, actor.id);
    for (const key of changed) {
      (rec as unknown as Record<string, unknown>)[key] = clean[key];
    }
    if (changed.includes("siteId")) rec.siteName = rec.siteId ? mockSiteName(rec.siteId) : null;
    rec.searchText = mockSearchText(rec);
    rec.updatedAt = nowIso();
    getStore().revisions.push({
      id: newId(),
      specimenId: rec.id,
      editorId: actor.id,
      editorName: actor.name,
      createdAt: rec.updatedAt,
      summary: revisionSummary(changed),
    });
    return stripRec(rec, actor.id);
  }

  const supabase = await createClient();
  const old = await fetchVisible(supabase, id, actor);
  assertCanEditSpecimen(old, actor);

  const siteId = clean.siteId !== undefined ? clean.siteId : old.siteId;
  const siteName = siteId ? await siteNameOrThrow(supabase, siteId) : null;
  const changed = diffFields(old, clean);
  if (changed.length === 0) {
    const same = await getSpecimen(id, actor);
    if (!same) throw new DataError(NOT_FOUND);
    return same;
  }

  const merged = { ...old, ...clean };
  const { data, error } = await supabase
    .from("specimens")
    .update({
      ...toColumns(clean),
      search_text: buildSearchText({ ...merged, siteName }),
    })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throwDb(error, "Sửa hiện vật");
  if (!data) throw new DataError("Bạn không có quyền sửa hiện vật này.");

  const { error: revError } = await supabase.from("specimen_revisions").insert({
    specimen_id: id,
    editor_id: actor.id,
    editor_name: actor.name,
    summary: revisionSummary(changed),
  });
  if (revError) console.error("[data] Ghi lịch sử sửa:", revError);

  const updated = await getSpecimen(id, actor);
  if (!updated) throw new DataError(NOT_FOUND);
  return updated;
}

/** Đổi trạng thái theo luật chuyển hợp lệ (xem planTransition trong rules.ts). */
export async function setSpecimenStatus(
  id: string,
  status: SpecimenStatus,
  actor: Actor,
  opts?: { reason?: string; expectedUpdatedAt?: string },
): Promise<Specimen> {
  const CHANGED = "Bài vừa được tác giả chỉnh sửa, hãy tải lại trang và xem lại trước khi duyệt.";
  if (isMock()) {
    const rec = mockVisible(id, actor);
    if (opts?.expectedUpdatedAt && rec.updatedAt !== opts.expectedUpdatedAt) throw new DataError(CHANGED);
    const plan = planTransition(rec, status, actor, opts?.reason);
    const now = nowIso();
    rec.status = status;
    rec.rejectedReason = plan.reason;
    rec.publishedAt = plan.publish === "set" ? now : null;
    rec.updatedAt = now;
    return stripRec(rec, actor.id);
  }

  const supabase = await createClient();
  const current = await fetchVisible(supabase, id, actor);
  const plan = planTransition(current, status, actor, opts?.reason);
  let query = supabase
    .from("specimens")
    .update({
      status,
      rejected_reason: plan.reason,
      published_at: plan.publish === "set" ? new Date().toISOString() : null,
    })
    .eq("id", id)
    .eq("status", current.status); // chỉ đổi nếu trạng thái chưa bị người khác đổi trước
  // Khóa theo phiên bản: người duyệt chỉ duyệt đúng bản mình đã xem (tác giả sửa sau đó thì updated_at đã đổi).
  // So sánh đúng chuỗi mà Supabase trả về để khỏi lệch độ chính xác của timestamp.
  if (opts?.expectedUpdatedAt) query = query.eq("updated_at", opts.expectedUpdatedAt);
  const { data, error } = await query.select("id").maybeSingle();
  if (error) throwDb(error, "Đổi trạng thái hiện vật");
  if (!data) {
    throw new DataError(
      opts?.expectedUpdatedAt ? CHANGED : "Trạng thái hiện vật vừa thay đổi, hãy tải lại trang.",
    );
  }
  const updated = await getSpecimen(id, actor);
  if (!updated) throw new DataError(NOT_FOUND);
  return updated;
}

/** Xóa: tác giả xóa bài nháp/bị từ chối của mình; nhà khảo cổ xóa bài bất kỳ. Xóa cả ảnh trong Storage. */
export async function deleteSpecimen(id: string, actor: Actor): Promise<void> {
  if (isMock()) {
    const rec = mockVisible(id, actor);
    assertCanDeleteSpecimen(rec, actor);
    const store = getStore();
    store.specimens = store.specimens.filter((s) => s.id !== id);
    store.likes = store.likes.filter((l) => l.specimenId !== id);
    store.comments = store.comments.filter((c) => c.specimenId !== id);
    store.revisions = store.revisions.filter((r) => r.specimenId !== id);
    return;
  }

  const supabase = await createClient();
  const current = await fetchVisible(supabase, id, actor);
  assertCanDeleteSpecimen(current, actor);
  const { data: imgs, error: imgError } = await supabase.from("specimen_images").select("path").eq("specimen_id", id);
  if (imgError) throwDb(imgError, "Đọc ảnh hiện vật");

  const { data, error } = await supabase.from("specimens").delete().eq("id", id).select("id").maybeSingle();
  if (error) throwDb(error, "Xóa hiện vật");
  if (!data) throw new DataError("Bạn không có quyền xóa hiện vật này.");

  const paths = (imgs ?? []).map((i) => i.path as string);
  if (paths.length > 0) {
    const { error: rmError } = await supabase.storage.from(BUCKET).remove(paths);
    if (rmError) console.error("[data] Xóa file ảnh sau khi xóa hiện vật:", rmError);
  }
}

/** Lịch sử sửa của một hiện vật (nhà khảo cổ hoặc tác giả), mới nhất trước. */
export async function listRevisions(specimenId: string, actor: Actor): Promise<SpecimenRevision[]> {
  const allowed = (spec: { authorId: string }) => {
    if (actor.role !== "expert" && spec.authorId !== actor.id) {
      throw new DataError("Bạn không có quyền xem lịch sử sửa.");
    }
  };

  if (isMock()) {
    const rec = mockVisible(specimenId, actor);
    allowed(rec);
    return getStore()
      .revisions.filter((r) => r.specimenId === specimenId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((r) => ({ ...r }));
  }

  const supabase = await createClient();
  const spec = await fetchVisible(supabase, specimenId, actor);
  allowed(spec);
  const { data, error } = await supabase
    .from("specimen_revisions")
    .select("id, specimen_id, editor_id, editor_name, summary, created_at")
    .eq("specimen_id", specimenId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throwDb(error, "Tải lịch sử sửa");
  return (data ?? []).map((r) => ({
    id: r.id as string,
    specimenId: r.specimen_id as string,
    editorId: (r.editor_id as string | null) ?? "",
    editorName: r.editor_name as string,
    createdAt: r.created_at as string,
    summary: r.summary as string,
  }));
}

// =============================================================================
// API: ảnh
// =============================================================================

/**
 * Gắn ảnh vào hiện vật (tối đa 8). Chế độ thật: file đã được client tải lên Storage ở thư mục của người dùng,
 * path phải bắt đầu bằng "<actor.id>/" và URL công khai do server tự tính từ path (không tin url client).
 * Chế độ giả: path/url là data URL.
 */
export async function addSpecimenImages(
  specimenId: string,
  images: { path: string; url: string; alt?: string | null }[],
  actor: Actor,
): Promise<SpecimenImage[]> {
  if (images.length === 0) return [];
  const mock = isMock();
  validateImageInputs(images, actor, mock);

  if (mock) {
    const rec = mockVisible(specimenId, actor);
    assertCanEditSpecimen(rec, actor);
    if (rec.images.length + images.length > MAX_IMAGES) {
      throw new DataError(`Mỗi hiện vật tối đa ${MAX_IMAGES} ảnh.`);
    }
    let position = rec.images.reduce((m, i) => Math.max(m, i.position), -1) + 1;
    const hasPrimary = rec.images.some((i) => i.isPrimary);
    const added: SpecimenImage[] = images.map((img, idx) => ({
      id: newId(),
      url: img.url,
      position: position++,
      isPrimary: !hasPrimary && idx === 0,
      alt: img.alt?.trim() || null,
    }));
    rec.images.push(...added);
    return structuredClone(added);
  }

  const supabase = await createClient();
  const spec = await fetchVisible(supabase, specimenId, actor);
  assertCanEditSpecimen(spec, actor);
  if (spec.images.length + images.length > MAX_IMAGES) {
    throw new DataError(`Mỗi hiện vật tối đa ${MAX_IMAGES} ảnh.`);
  }
  let position = spec.images.reduce((m, i) => Math.max(m, i.position), -1) + 1;
  const hasPrimary = spec.images.some((i) => i.isPrimary);
  const rows = images.map((img, idx) => ({
    specimen_id: specimenId,
    path: img.path,
    url: supabase.storage.from(BUCKET).getPublicUrl(img.path).data.publicUrl,
    alt: img.alt?.trim() || null,
    position: position++,
    is_primary: !hasPrimary && idx === 0,
  }));
  let { data, error } = await supabase
    .from("specimen_images")
    .insert(rows)
    .select("id, url, position, is_primary, alt");
  // Hai lượt thêm ảnh đồng thời cùng đặt ảnh chính sẽ vướng chỉ số duy nhất (23505): thử lại một lần, không đặt ảnh chính.
  if (error?.code === "23505") {
    ({ data, error } = await supabase
      .from("specimen_images")
      .insert(rows.map((r) => ({ ...r, is_primary: false })))
      .select("id, url, position, is_primary, alt"));
  }
  if (error) throwDb(error, "Thêm ảnh hiện vật");
  return ((data ?? []) as ImageRow[]).map((i) => ({
    id: i.id,
    url: imageUrl(i.url),
    position: i.position,
    isPrimary: i.is_primary,
    alt: i.alt,
  }));
}

/** Xóa một ảnh (cả file trong Storage ở chế độ thật). Nếu là ảnh chính thì ảnh kế tiếp lên làm ảnh chính. */
export async function removeSpecimenImage(imageId: string, actor: Actor): Promise<void> {
  if (isMock()) {
    const store = getStore();
    const rec = store.specimens.find((s) => s.images.some((i) => i.id === imageId));
    if (!rec || !canSeeSpecimen(rec, actor)) throw new DataError("Không tìm thấy ảnh.");
    assertCanEditSpecimen(rec, actor);
    const removed = rec.images.find((i) => i.id === imageId)!;
    rec.images = rec.images.filter((i) => i.id !== imageId);
    if (removed.isPrimary && rec.images.length > 0) {
      const next = [...rec.images].sort((a, b) => a.position - b.position)[0];
      next.isPrimary = true;
    }
    return;
  }

  if (!UUID_RE.test(imageId)) throw new DataError("Không tìm thấy ảnh.");
  const supabase = await createClient();
  const { data: img, error } = await supabase
    .from("specimen_images")
    .select("id, specimen_id, path, is_primary")
    .eq("id", imageId)
    .maybeSingle();
  if (error) throwDb(error, "Tải ảnh");
  if (!img) throw new DataError("Không tìm thấy ảnh.");
  const spec = await fetchVisible(supabase, img.specimen_id as string, actor);
  assertCanEditSpecimen(spec, actor);

  const { data: deleted, error: delError } = await supabase
    .from("specimen_images")
    .delete()
    .eq("id", imageId)
    .select("id")
    .maybeSingle();
  if (delError) throwDb(delError, "Xóa ảnh");
  if (!deleted) throw new DataError("Bạn không có quyền xóa ảnh này.");

  const { error: rmError } = await supabase.storage.from(BUCKET).remove([img.path as string]);
  if (rmError) console.error("[data] Xóa file ảnh trong Storage:", rmError);

  if (img.is_primary) {
    const next = [...spec.images].filter((i) => i.id !== imageId).sort((a, b) => a.position - b.position)[0];
    if (next) {
      const { error: promoteError } = await supabase
        .from("specimen_images")
        .update({ is_primary: true })
        .eq("id", next.id);
      if (promoteError) console.error("[data] Đặt lại ảnh chính:", promoteError);
    }
  }
}

/** Chọn ảnh chính của hiện vật. */
export async function setPrimaryImage(specimenId: string, imageId: string, actor: Actor): Promise<void> {
  if (isMock()) {
    const rec = mockVisible(specimenId, actor);
    assertCanEditSpecimen(rec, actor);
    if (!rec.images.some((i) => i.id === imageId)) throw new DataError("Không tìm thấy ảnh.");
    for (const i of rec.images) i.isPrimary = i.id === imageId;
    return;
  }

  const supabase = await createClient();
  const spec = await fetchVisible(supabase, specimenId, actor);
  assertCanEditSpecimen(spec, actor);
  if (!spec.images.some((i) => i.id === imageId)) throw new DataError("Không tìm thấy ảnh.");
  // Một lệnh RPC = một giao dịch: lỗi giữa chừng không để hiện vật mất ảnh chính (xem set_primary_image ở SQL).
  const { error } = await supabase.rpc("set_primary_image", { p_specimen_id: specimenId, p_image_id: imageId });
  if (error) throwDb(error, "Đặt ảnh chính");
}

/**
 * Tính lại chuỗi tìm kiếm của mọi hiện vật thuộc một di chỉ (gọi sau khi đổi tên di chỉ, vì search_text có
 * chứa tên di chỉ). Chỉ nhà khảo cổ gọi (lib/data/sites.ts đã kiểm quyền).
 */
export async function reindexSpecimensOfSite(siteId: string, siteName: string, actor: Actor): Promise<void> {
  assertExpert(actor, "Chỉ nhà khảo cổ mới được cập nhật tìm kiếm theo di chỉ.");
  if (isMock()) {
    for (const rec of getStore().specimens) {
      if (rec.siteId !== siteId) continue;
      rec.siteName = siteName;
      rec.searchText = mockSearchText(rec);
    }
    return;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("specimens")
    .select("id, code, name, other_names, category, material, period, age_estimate, location_note, description")
    .eq("site_id", siteId);
  if (error) throwDb(error, "Đọc hiện vật của di chỉ");
  for (const r of data ?? []) {
    const searchText = buildSearchText({
      code: r.code as string,
      name: r.name as string,
      otherNames: r.other_names as string | null,
      category: r.category as string | null,
      material: r.material as string | null,
      period: r.period as string | null,
      ageEstimate: r.age_estimate as string | null,
      siteName,
      locationNote: r.location_note as string | null,
      description: r.description as string | null,
    });
    const { error: upError } = await supabase.from("specimens").update({ search_text: searchText }).eq("id", r.id as string);
    if (upError) console.error("[data] Cập nhật tìm kiếm theo di chỉ:", upError);
  }
}
