// Di chỉ / hang động. Tọa độ công khai bị làm tròn; chỉ nhà khảo cổ thấy tọa độ gốc.
// Chỉ dùng ở server (không import từ client component).

import { isMock, throwDb } from "@/lib/data/db";
import { DataError } from "@/lib/data/errors";
import { getStore, newId, type SiteRec } from "@/lib/data/mock/store";
import { assertExpert, isExpert, roundCoord, slugify, UUID_RE } from "@/lib/data/rules";
import { reindexSpecimensOfSite } from "@/lib/data/specimens";
import type { Actor, Site } from "@/lib/data/types";
import { createClient } from "@/lib/supabase/server";

export interface SiteSaveInput {
  id?: string;
  name: string;
  province?: string | null;
  description?: string | null;
  lat?: number | null;
  lng?: number | null;
  locationKnown: boolean;
}

// ---------- Mock ----------

function mockToSite(rec: SiteRec, viewer: Actor | null): Site {
  const store = getStore();
  const count = store.specimens.filter((s) => s.siteId === rec.id && s.status === "approved").length;
  const expert = isExpert(viewer);
  const hasCoords = rec.locationKnown && rec.lat !== null && rec.lng !== null;
  return {
    id: rec.id,
    slug: rec.slug,
    name: rec.name,
    province: rec.province,
    description: rec.description,
    lat: hasCoords ? (expert ? rec.lat : roundCoord(rec.lat!)) : null,
    lng: hasCoords ? (expert ? rec.lng : roundCoord(rec.lng!)) : null,
    coordsExact: expert && hasCoords,
    locationKnown: rec.locationKnown,
    specimenCount: count,
  };
}

// ---------- Supabase ----------

interface SitePublicRow {
  id: string;
  slug: string;
  name: string;
  province: string | null;
  description: string | null;
  lat: number | null;
  lng: number | null;
  location_known: boolean;
  specimen_count: number | null;
}

function rowToSite(row: SitePublicRow, exact: boolean): Site {
  const hasCoords = row.location_known && row.lat !== null && row.lng !== null;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    province: row.province,
    description: row.description,
    lat: hasCoords ? row.lat : null,
    lng: hasCoords ? row.lng : null,
    coordsExact: exact && hasCoords,
    locationKnown: row.location_known,
    specimenCount: row.specimen_count ?? 0,
  };
}

/** Nhà khảo cổ: ghi đè tọa độ làm tròn của view bằng tọa độ gốc từ bảng sites. */
async function applyExactCoords(sites: Site[]): Promise<Site[]> {
  if (sites.length === 0) return sites;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sites")
    .select("id, lat, lng")
    .in("id", sites.map((s) => s.id));
  if (error) throwDb(error, "Đọc tọa độ di chỉ");
  const byId = new Map((data ?? []).map((r) => [r.id as string, r as { lat: number | null; lng: number | null }]));
  return sites.map((s) => {
    const exact = byId.get(s.id);
    if (!exact || !s.locationKnown || exact.lat === null || exact.lng === null) return s;
    return { ...s, lat: exact.lat, lng: exact.lng, coordsExact: true };
  });
}

// ---------- API ----------

/** Danh sách di chỉ kèm số hiện vật đã đăng. Khách và thành viên chỉ thấy tọa độ làm tròn. */
export async function listSites(viewer: Actor | null): Promise<Site[]> {
  if (isMock()) {
    return getStore().sites.map((s) => mockToSite(s, viewer)).sort((a, b) => a.name.localeCompare(b.name, "vi"));
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("sites_public").select("*").order("name");
  if (error) throwDb(error, "Tải danh sách di chỉ");
  const sites = ((data ?? []) as SitePublicRow[]).map((r) => rowToSite(r, false));
  return isExpert(viewer) ? applyExactCoords(sites) : sites;
}

export async function getSite(idOrSlug: string, viewer: Actor | null): Promise<Site | null> {
  if (isMock()) {
    const rec = getStore().sites.find((s) => s.id === idOrSlug || s.slug === idOrSlug);
    return rec ? mockToSite(rec, viewer) : null;
  }
  const supabase = await createClient();
  const column = UUID_RE.test(idOrSlug) ? "id" : "slug";
  const { data, error } = await supabase.from("sites_public").select("*").eq(column, idOrSlug).maybeSingle();
  if (error) throwDb(error, "Tải di chỉ");
  if (!data) return null;
  const site = rowToSite(data as SitePublicRow, false);
  if (!isExpert(viewer)) return site;
  return (await applyExactCoords([site]))[0];
}

function cleanSiteInput(input: SiteSaveInput) {
  const name = (input.name ?? "").trim();
  if (!name || name.length > 200) throw new DataError("Tên di chỉ cần từ 1 đến 200 ký tự.");
  const province = (input.province ?? "").trim().slice(0, 100) || null;
  const description = (input.description ?? "").trim().slice(0, 4000) || null;
  let lat: number | null = null;
  let lng: number | null = null;
  if (input.locationKnown) {
    if (
      input.lat == null ||
      input.lng == null ||
      !Number.isFinite(input.lat) ||
      !Number.isFinite(input.lng)
    ) {
      throw new DataError("Di chỉ đã biết vị trí cần có đủ vĩ độ và kinh độ.");
    }
    if (input.lat < -90 || input.lat > 90 || input.lng < -180 || input.lng > 180) {
      throw new DataError("Tọa độ không hợp lệ.");
    }
    lat = input.lat;
    lng = input.lng;
  }
  return { name, province, description, lat, lng, locationKnown: input.locationKnown };
}

/** Tạo hoặc sửa di chỉ (chỉ nhà khảo cổ). Slug tự sinh không dấu và không trùng. */
export async function saveSite(input: SiteSaveInput, actor: Actor): Promise<Site> {
  assertExpert(actor, "Chỉ nhà khảo cổ mới được quản lý di chỉ.");
  const clean = cleanSiteInput(input);

  if (isMock()) {
    const store = getStore();
    if (input.id) {
      const rec = store.sites.find((s) => s.id === input.id);
      if (!rec) throw new DataError("Không tìm thấy di chỉ.");
      Object.assign(rec, clean);
      // đổi tên di chỉ thì cập nhật tên hiển thị và chuỗi tìm kiếm trên hiện vật
      await reindexSpecimensOfSite(rec.id, rec.name, actor);
      return mockToSite(rec, actor);
    }
    let slug = slugify(clean.name);
    const base = slug;
    for (let i = 2; store.sites.some((s) => s.slug === slug); i++) slug = `${base}-${i}`;
    const rec: SiteRec = { id: newId(), slug, ...clean };
    store.sites.push(rec);
    return mockToSite(rec, actor);
  }

  const supabase = await createClient();
  const row = {
    name: clean.name,
    province: clean.province,
    description: clean.description,
    lat: clean.lat,
    lng: clean.lng,
    location_known: clean.locationKnown,
  };

  if (input.id) {
    const { data: before } = await supabase.from("sites").select("name").eq("id", input.id).maybeSingle();
    const { data, error } = await supabase.from("sites").update(row).eq("id", input.id).select("id").maybeSingle();
    if (error) throwDb(error, "Sửa di chỉ");
    if (!data) throw new DataError("Không tìm thấy di chỉ.");
    // search_text của hiện vật có chứa tên di chỉ nên phải tính lại khi đổi tên
    if (before && before.name !== clean.name) await reindexSpecimensOfSite(data.id as string, clean.name, actor);
    const site = await getSite(data.id as string, actor);
    if (!site) throw new DataError("Không tìm thấy di chỉ.");
    return site;
  }

  const base = slugify(clean.name);
  // Hai nhà khảo cổ tạo cùng tên cùng lúc có thể chọn trùng slug (lỗi 23505): đọc lại danh sách slug đã có
  // và thử lại, lần cuối thêm hậu tố ngẫu nhiên để chắc chắn không trùng.
  let createdId: string | null = null;
  for (let attempt = 0; attempt < 4 && !createdId; attempt++) {
    const { data: existing, error: slugError } = await supabase.from("sites").select("slug").like("slug", `${base}%`);
    if (slugError) throwDb(slugError, "Kiểm tra slug di chỉ");
    const taken = new Set((existing ?? []).map((r) => r.slug as string));
    let slug = base;
    for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
    if (attempt === 3) slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;

    const { data, error } = await supabase.from("sites").insert({ ...row, slug }).select("id").single();
    if (error?.code === "23505" && attempt < 3) continue;
    if (error) throwDb(error, "Tạo di chỉ");
    createdId = data.id as string;
  }
  if (!createdId) throw new DataError("Không tạo được di chỉ, vui lòng thử lại.");
  const site = await getSite(createdId, actor);
  if (!site) throw new DataError("Không tìm thấy di chỉ vừa tạo.");
  return site;
}
