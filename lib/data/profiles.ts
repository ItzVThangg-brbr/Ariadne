// Hồ sơ người dùng. Chỉ dùng ở server.
// Quan trọng: KHÔNG BAO GIỜ ghi cột role từ code ở đây (vai trò chỉ cấp bằng tay trong CSDL).

import { isMock, throwDb } from "@/lib/data/db";
import { DataError } from "@/lib/data/errors";
import { getStore, recount } from "@/lib/data/mock/store";
import { assertExpert, UUID_RE } from "@/lib/data/rules";
import type { Actor, ProfileInput, ProfileView } from "@/lib/data/types";
import { parseRole } from "@/lib/roles";
import { SUPABASE_URL } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "specimen-images";

interface ProfileRow {
  id: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  organization: string | null;
  position: string | null;
  expertise: string | null;
  location: string | null;
  website: string | null;
  role: string;
  wants_expert: boolean;
}

const PROFILE_COLUMNS =
  "id, display_name, bio, avatar_url, organization, position, expertise, location, website, role, wants_expert";

function rowToProfile(row: ProfileRow): ProfileView {
  return {
    id: row.id,
    displayName: row.display_name,
    bio: row.bio,
    avatarUrl: row.avatar_url,
    organization: row.organization,
    position: row.position,
    expertise: row.expertise,
    location: row.location,
    website: row.website,
    role: parseRole(row.role),
    wantsExpert: row.wants_expert,
  };
}

const orNull = (s: string | undefined | null) => {
  const t = (s ?? "").trim();
  return t === "" ? null : t;
};

/**
 * Ảnh đại diện chỉ được là ảnh trong thư mục của chính người dùng ở kho ảnh (chế độ thật), hoặc data URL nhỏ
 * (chế độ giả). Chặn việc gắn đường dẫn tùy ý (theo dõi người xem, nội dung ngoài).
 */
function checkAvatarUrl(url: string, userId: string): string | null {
  if (url === "") return null;
  if (isMock()) {
    if (url.startsWith("data:image/") && url.length <= 200_000) return url;
    throw new DataError("Ảnh đại diện không hợp lệ.");
  }
  const prefix = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${userId}/`;
  if (!SUPABASE_URL || !url.startsWith(prefix) || url.length > 500) throw new DataError("Ảnh đại diện không hợp lệ.");
  return url;
}

export async function getProfileView(userId: string): Promise<ProfileView | null> {
  if (isMock()) {
    const p = getStore().profiles.find((x) => x.id === userId);
    return p ? { ...p } : null;
  }
  if (!UUID_RE.test(userId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", userId).maybeSingle();
  if (error) throwDb(error, "Tải hồ sơ");
  return data ? rowToProfile(data as unknown as ProfileRow) : null;
}

/** Cập nhật hồ sơ của CHÍNH MÌNH (tên, giới thiệu, ảnh đại diện, thông tin thêm). Không đụng role. */
export async function updateProfileView(userId: string, input: ProfileInput, actor: Actor): Promise<ProfileView> {
  if (userId !== actor.id) throw new DataError("Bạn chỉ sửa được hồ sơ của mình.");
  const displayName = (input.displayName ?? "").trim();
  if (displayName.length < 1 || displayName.length > 60) {
    throw new DataError("Tên hiển thị cần từ 1 đến 60 ký tự.");
  }
  const bio = (input.bio ?? "").trim();
  if (bio.length > 500) throw new DataError("Giới thiệu tối đa 500 ký tự.");

  const fields = {
    organization: orNull(input.organization),
    position: orNull(input.position),
    expertise: orNull(input.expertise),
    location: orNull(input.location),
    website: orNull(input.website),
  };
  if ((fields.organization?.length ?? 0) > 120 || (fields.position?.length ?? 0) > 120 || (fields.location?.length ?? 0) > 120) {
    throw new DataError("Đơn vị, chức vụ và nơi ở tối đa 120 ký tự.");
  }
  if ((fields.expertise?.length ?? 0) > 200) throw new DataError("Lĩnh vực tối đa 200 ký tự.");
  if (fields.website && (fields.website.length > 300 || !/^https?:\/\/\S+$/i.test(fields.website))) {
    throw new DataError("Địa chỉ web phải bắt đầu bằng http:// hoặc https:// và tối đa 300 ký tự.");
  }
  const avatarUrl = checkAvatarUrl((input.avatarUrl ?? "").trim(), actor.id);

  if (isMock()) {
    const store = getStore();
    let profile = store.profiles.find((p) => p.id === actor.id);
    if (!profile) {
      profile = {
        id: actor.id,
        displayName,
        bio: bio || null,
        avatarUrl: null,
        organization: null,
        position: null,
        expertise: null,
        location: null,
        website: null,
        role: actor.role,
        wantsExpert: false,
      };
      store.profiles.push(profile);
    }
    profile.displayName = displayName;
    profile.bio = bio || null;
    profile.avatarUrl = avatarUrl;
    Object.assign(profile, fields);
    return { ...profile };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ display_name: displayName, bio: bio || null, avatar_url: avatarUrl, ...fields })
    .eq("id", actor.id)
    .select(PROFILE_COLUMNS)
    .maybeSingle();
  if (error) throwDb(error, "Cập nhật hồ sơ");
  if (!data) throw new DataError("Không tìm thấy hồ sơ.");
  return rowToProfile(data as unknown as ProfileRow);
}

/**
 * Xóa tài khoản của chính mình. Thật: xóa file ảnh của bài chưa đăng trong Storage rồi gọi rpc "delete_my_account"
 * (xóa bài chưa đăng, giữ bài đã đăng với tên tác giả đã lưu, xóa người dùng). Giả: xóa dữ liệu tương ứng trong bộ nhớ.
 * Người gọi tự đăng xuất sau khi xóa xong.
 */
export async function deleteMyAccount(actor: Actor): Promise<void> {
  if (isMock()) {
    const store = getStore();
    const touched = new Set<string>();
    store.specimens = store.specimens.filter((s) => !(s.authorId === actor.id && s.status !== "approved"));
    for (const s of store.specimens) {
      if (s.authorId === actor.id) s.authorId = "";
    }
    for (const c of store.comments) {
      if (c.authorId === actor.id) c.authorId = "";
    }
    for (const r of store.reports) {
      if (r.reporterId === actor.id) r.reporterId = "";
    }
    for (const l of store.logs) {
      if (l.actorId === actor.id) l.actorId = null;
    }
    for (const like of store.likes) {
      if (like.userId === actor.id) touched.add(like.specimenId);
    }
    store.likes = store.likes.filter((l) => l.userId !== actor.id);
    const existing = new Set(store.specimens.map((s) => s.id));
    store.comments = store.comments.filter((c) => existing.has(c.specimenId));
    store.likes = store.likes.filter((l) => existing.has(l.specimenId));
    for (const id of touched) recount(store, id);
    store.profiles = store.profiles.filter((p) => p.id !== actor.id);
    return;
  }

  const supabase = await createClient();
  // File ảnh của bài chưa đăng không xóa được từ SQL nên xóa trước bằng API Storage (best-effort)
  const { data: specs, error: specError } = await supabase
    .from("specimens")
    .select("id")
    .eq("author_id", actor.id)
    .in("status", ["draft", "pending", "rejected"]);
  if (specError) throwDb(specError, "Đọc bài chưa đăng");
  const ids = (specs ?? []).map((s) => s.id as string);
  if (ids.length > 0) {
    const { data: imgs, error: imgError } = await supabase.from("specimen_images").select("path").in("specimen_id", ids);
    if (imgError) throwDb(imgError, "Đọc ảnh bài chưa đăng");
    const paths = (imgs ?? []).map((i) => i.path as string);
    if (paths.length > 0) {
      const { error: rmError } = await supabase.storage.from(BUCKET).remove(paths);
      if (rmError) console.error("[data] Xóa ảnh khi xóa tài khoản:", rmError);
    }
  }
  const { error } = await supabase.rpc("delete_my_account");
  if (error) throwDb(error, "Xóa tài khoản");
}

/** Thành viên đã đăng ký muốn làm nhà khảo cổ (chỉ nhà khảo cổ xem). */
export async function listExpertRequests(actor: Actor): Promise<ProfileView[]> {
  assertExpert(actor, "Chỉ nhà khảo cổ mới được xem yêu cầu cấp quyền.");
  if (isMock()) {
    return getStore()
      .profiles.filter((p) => p.wantsExpert && p.role === "member")
      .map((p) => ({ ...p }));
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("wants_expert", true)
    .eq("role", "member")
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) throwDb(error, "Tải yêu cầu cấp quyền");
  return ((data ?? []) as unknown as ProfileRow[]).map(rowToProfile);
}
