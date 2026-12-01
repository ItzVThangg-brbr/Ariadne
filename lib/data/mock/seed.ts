// Dữ liệu mẫu gieo sẵn cho kho giả.
// TOÀN BỘ là dữ liệu MINH HỌA để xem thử giao diện: hiện vật, ảnh, bình luận, người dùng đều không phải thật.
// Tên di chỉ có thật ở Việt Nam, nhưng tọa độ chỉ gần đúng và mô tả chỉ mang tính minh họa.
// TODO(điền): thay bằng danh sách hang và tọa độ thật do nhóm cung cấp.

import { DEV_USER_IDS } from "@/lib/dev-role";
import { DEFAULT_AI_PROMPTS } from "@/lib/ai-prompts";
import { svgImage } from "@/lib/data/mock/images";
import { recount, type MockStore, type SiteRec, type SpecimenRec } from "@/lib/data/mock/store";
import { buildSearchText, formatCode, slugify, vnYear } from "@/lib/data/rules";
import type {
  AiSuggestion,
  Comment,
  Dimensions,
  FeedbackEntry,
  LogEntry,
  ProfileView,
  SpecimenStatus,
} from "@/lib/data/types";

const DAY = 24 * 60 * 60 * 1000;

function ago(days: number, hours = 0): string {
  return new Date(Date.now() - days * DAY - hours * 60 * 60 * 1000).toISOString();
}

const NOTE_DEMO = "(Dữ liệu minh họa để xem thử giao diện, không phải hiện vật thật.)";

// ---------- Người dùng mẫu ----------

const U = {
  member: DEV_USER_IDS.member,
  expert: DEV_USER_IDS.expert,
  minhAnh: "00000000-0000-4000-8000-000000000003",
  quocBao: "00000000-0000-4000-8000-000000000004",
  thuHa: "00000000-0000-4000-8000-000000000005",
  lanPhuong: "00000000-0000-4000-8000-000000000006",
  expert2: "00000000-0000-4000-8000-000000000007",
};

const PROFILES: ProfileView[] = [
  { id: U.member, displayName: "Thành viên thử", bio: "Tài khoản xem thử (dữ liệu minh họa).", avatarUrl: null, organization: null, position: null, expertise: null, location: null, website: null, role: "member", wantsExpert: false },
  { id: U.expert, displayName: "Nhà khảo cổ thử", bio: "Tài khoản xem thử của nhà khảo cổ (dữ liệu minh họa).", avatarUrl: null, organization: null, position: null, expertise: null, location: null, website: null, role: "expert", wantsExpert: false },
  { id: U.minhAnh, displayName: "Minh Anh", bio: "Học sinh yêu thích khảo cổ học.", avatarUrl: null, organization: null, position: null, expertise: null, location: null, website: null, role: "member", wantsExpert: false },
  { id: U.quocBao, displayName: "Quốc Bảo", bio: "Thích tìm hiểu về hóa thạch và hang động.", avatarUrl: null, organization: null, position: null, expertise: null, location: null, website: null, role: "member", wantsExpert: false },
  { id: U.thuHa, displayName: "Thu Hà", bio: null, avatarUrl: null, organization: null, position: null, expertise: null, location: null, website: null, role: "member", wantsExpert: false },
  { id: U.lanPhuong, displayName: "Lan Phương", bio: "Sinh viên ngành Lịch sử, muốn tham gia thẩm định hiện vật.", avatarUrl: null, organization: null, position: null, expertise: null, location: null, website: null, role: "member", wantsExpert: true },
  { id: U.expert2, displayName: "Thầy Hải (nhà khảo cổ)", bio: "Nhà khảo cổ cộng tác (dữ liệu minh họa).", avatarUrl: null, organization: null, position: null, expertise: null, location: null, website: null, role: "expert", wantsExpert: false },
];

const nameOf = (id: string) => PROFILES.find((p) => p.id === id)?.displayName ?? "Ẩn danh";

// ---------- Di chỉ mẫu ----------

type SiteKey = "tk" | "th" | "cm" | "to" | "ng" | "xt" | "u1" | "u2";

interface SiteSeed {
  key: SiteKey;
  name: string;
  province: string | null;
  description: string;
  lat: number | null;
  lng: number | null;
}

const SITE_SEEDS: SiteSeed[] = [
  { key: "tk", name: "Hang Thẩm Khuyên", province: "Lạng Sơn", description: "Hang đá vôi từng được ghi nhận có răng người cổ và hóa thạch động vật. Tọa độ gần đúng, mô tả minh họa.", lat: 21.73, lng: 106.6 },
  { key: "th", name: "Hang Thẩm Hai", province: "Lạng Sơn", description: "Hang đá vôi ở vùng núi đá Lạng Sơn. Tọa độ gần đúng, mô tả minh họa.", lat: 21.87, lng: 106.33 },
  { key: "cm", name: "Hang Con Moong", province: "Thanh Hóa", description: "Hang động có nhiều lớp văn hóa chồng lên nhau theo các nghiên cứu. Tọa độ gần đúng, mô tả minh họa.", lat: 19.55, lng: 105.38 },
  { key: "to", name: "Hang Thẩm Ồm", province: "Nghệ An", description: "Hang động ở vùng núi phía tây Nghệ An. Tọa độ gần đúng, mô tả minh họa.", lat: 19.55, lng: 105.1 },
  { key: "ng", name: "Mái đá Ngườm", province: "Thái Nguyên", description: "Mái đá ở vùng núi Võ Nhai. Tọa độ gần đúng, mô tả minh họa.", lat: 21.8, lng: 106.0 },
  { key: "xt", name: "Hang Xóm Trại", province: "Hòa Bình", description: "Hang động ở vùng núi Lạc Sơn. Tọa độ gần đúng, mô tả minh họa.", lat: 20.45, lng: 105.35 },
  { key: "u1", name: "Điểm khảo sát chưa rõ vị trí A", province: null, description: "Nhóm hiện vật chưa xác định được nơi phát hiện (dữ liệu minh họa).", lat: null, lng: null },
  { key: "u2", name: "Điểm khảo sát chưa rõ vị trí B", province: null, description: "Nhóm hiện vật chưa xác định được nơi phát hiện (dữ liệu minh họa).", lat: null, lng: null },
];

function siteId(key: SiteKey) {
  return `site-${key}`;
}

// ---------- Hiện vật mẫu ----------

interface SpecSeed {
  name: string;
  other?: string;
  cat: string;
  mat: string;
  per: string;
  age: string;
  site: SiteKey | null;
  loc?: string;
  dim: Dimensions;
  cond: string;
  deco: string;
  fn: string;
  prov: string;
  desc: string;
  temp: number;
  hum: number;
  emoji: string[];
  status: SpecimenStatus;
  author: string;
  created: number;
  published?: number;
  ai?: { conf: number; verified: boolean };
  reason?: string;
}

const SPEC_SEEDS: SpecSeed[] = [
  { name: "Mảnh gốm văn thừng", other: "Mảnh gốm trang trí văn dấu dây thừng", cat: "Gốm sứ", mat: "Gốm", per: "Đá mới", age: "Khoảng 4.000 - 5.000 năm trước", site: "xt", loc: "Lớp đất gần cửa hang", dim: { length: 62, width: 48, height: 9 }, cond: "Hư hại nhẹ", deco: "Văn thừng chạy song song, mật độ đều", fn: "Mảnh thân của một vật đựng", prov: "Thu nhặt trong lớp đất mặt khi khảo sát", desc: "Mảnh gốm thô màu nâu đỏ, mặt ngoài in dấu dây thừng.", temp: 24.5, hum: 62, emoji: ["🏺", "🧩"], status: "approved", author: U.expert, created: 40, published: 38, ai: { conf: 0.82, verified: true } },
  { name: "Rìu đá mài lưỡi", cat: "Đồ đá", mat: "Đá", per: "Đá mới", age: "Khoảng 5.000 năm trước", site: "ng", loc: "Mái đá, lớp trên", dim: { length: 98, width: 52, height: 24, weight: 210 }, cond: "Tốt", deco: "Không có", fn: "Công cụ chặt, đẽo", prov: "Phát hiện khi khảo sát bề mặt", desc: "Rìu đá có lưỡi được mài nhẵn, thân còn dấu ghè.", temp: 23, hum: 58, emoji: ["🪓", "🪨"], status: "approved", author: U.minhAnh, created: 36, published: 33, ai: { conf: 0.77, verified: false } },
  { name: "Răng động vật hóa thạch", cat: "Hóa thạch và di cốt", mat: "Xương, răng", per: "Pleistocene (hóa thạch)", age: "Chưa xác định", site: "tk", dim: { length: 28, width: 17, height: 21 }, cond: "Hư hại nhẹ", deco: "Không có", fn: "Răng của một loài động vật, chưa rõ loài", prov: "Nằm trong lớp trầm tích đỏ ở sâu trong hang", desc: "Chiếc răng đã hóa đá, men răng còn khá rõ. Chưa xác định là người hay động vật.", temp: 21, hum: 74, emoji: ["🦷", "🦴"], status: "approved", author: U.quocBao, created: 34, published: 31, ai: { conf: 0.55, verified: false } },
  { name: "Hạt chuỗi vỏ ốc", cat: "Trang sức", mat: "Vỏ nhuyễn thể", per: "Văn hóa Hòa Bình", age: "Chưa xác định", site: "cm", dim: { diameter: 11, height: 4 }, cond: "Nguyên vẹn", deco: "Lỗ xỏ dây ở giữa", fn: "Hạt trang sức xâu chuỗi", prov: "Tìm thấy khi sàng lớp đất mịn", desc: "Hạt tròn nhỏ làm từ vỏ ốc, có lỗ xuyên giữa.", temp: 22.5, hum: 66, emoji: ["🐚", "📿"], status: "approved", author: U.expert, created: 30, published: 28 },
  { name: "Công cụ ghè đá cuội", cat: "Công cụ", mat: "Đá", per: "Văn hóa Hòa Bình", age: "Chưa xác định", site: "cm", dim: { length: 84, width: 61, height: 33, weight: 260 }, cond: "Tốt", deco: "Không có", fn: "Nạo, chặt thô", prov: "Phát hiện cùng nhóm công cụ đá khác", desc: "Cuội sông được ghè một mặt tạo cạnh sắc.", temp: 22, hum: 68, emoji: ["🪨", "🔨"], status: "approved", author: U.thuHa, created: 27, published: 25, ai: { conf: 0.7, verified: true } },
  { name: "Bình gốm men nâu", cat: "Gốm sứ", mat: "Gốm", per: "Lý", age: "Chưa xác định", site: null, dim: { height: 142, diameter: 88 }, cond: "Hư hại nhẹ", deco: "Men nâu loang, vài đường chỉ nổi quanh cổ", fn: "Bình đựng", prov: "Do một thành viên chụp tại buổi trưng bày, chưa rõ nơi phát hiện", desc: "Bình gốm men nâu, miệng loe, chân đế thấp, sứt nhẹ ở miệng.", temp: 25, hum: 55, emoji: ["🏺", "🫙"], status: "approved", author: U.member, created: 24, published: 22, ai: { conf: 0.64, verified: false } },
  { name: "Mũi tên đồng", cat: "Vũ khí", mat: "Đồng", per: "Đông Sơn", age: "Khoảng 2.500 năm trước", site: "th", dim: { length: 47, width: 14, weight: 12 }, cond: "Hư hại nhẹ", deco: "Không có", fn: "Đầu mũi tên", prov: "Phát hiện trong lớp đất sét vàng", desc: "Mũi tên đồng có ngạnh, phủ lớp gỉ xanh.", temp: 23.5, hum: 60, emoji: ["🏹", "🔱"], status: "approved", author: U.minhAnh, created: 21, published: 19, ai: { conf: 0.73, verified: false } },
  { name: "Xương động vật có vết ghè", cat: "Hóa thạch và di cốt", mat: "Xương, răng", per: "Chưa xác định", age: "Chưa xác định", site: "u1", dim: { length: 120, width: 31 }, cond: "Vỡ mảnh", deco: "Không có", fn: "Chưa rõ", prov: "Không còn ghi chép nơi tìm thấy", desc: "Đoạn xương dài có vài vết ghè, chưa rõ do người hay do tự nhiên.", temp: 22, hum: 70, emoji: ["🦴", "❓"], status: "approved", author: U.quocBao, created: 18, published: 16, ai: { conf: 0.4, verified: false } },
  { name: "Mảnh vỏ nhuyễn thể", cat: "Khác", mat: "Vỏ nhuyễn thể", per: "Chưa xác định", age: "Chưa xác định", site: "tk", dim: { length: 35, width: 28 }, cond: "Hư hại nhẹ", deco: "Vân tăng trưởng của vỏ", fn: "Phần dư thức ăn (giả thuyết)", prov: "Nằm trong lớp tro bếp (theo ghi chú)", desc: "Mảnh vỏ ốc suối, mặt ngoài còn vân đồng tâm.", temp: 21.5, hum: 72, emoji: ["🐚"], status: "approved", author: U.expert, created: 15, published: 13 },
  { name: "Tiền đồng cổ", cat: "Tiền cổ", mat: "Đồng", per: "Nguyễn", age: "Khoảng thế kỷ 19", site: null, dim: { diameter: 24, height: 1.5, weight: 3 }, cond: "Tốt", deco: "Bốn chữ Hán quanh lỗ vuông", fn: "Tiền tệ", prov: "Do người dân tặng, chưa rõ nơi tìm thấy", desc: "Đồng tiền tròn lỗ vuông, chữ Hán còn đọc được một phần.", temp: 26, hum: 52, emoji: ["🪙"], status: "approved", author: U.thuHa, created: 12, published: 10, ai: { conf: 0.68, verified: true } },
  { name: "Mảnh gốm men rạn", cat: "Gốm sứ", mat: "Gốm", per: "Chưa xác định", age: "Chưa xác định", site: "u2", dim: { length: 55, width: 40, height: 7 }, cond: "Vỡ mảnh", deco: "Men trắng ngà rạn nhỏ", fn: "Mảnh thân bát hoặc đĩa", prov: "Do thành viên gửi, chưa rõ nơi phát hiện", desc: "Mảnh gốm men rạn màu ngà, mặt trong nhẵn.", temp: 24, hum: 57, emoji: ["🍶", "🧩"], status: "pending", author: U.member, created: 3, ai: { conf: 0.6, verified: false } },
  { name: "Chày đá nghiền", cat: "Công cụ", mat: "Đá", per: "Đá mới", age: "Chưa xác định", site: "xt", dim: { length: 130, diameter: 42, weight: 480 }, cond: "Tốt", deco: "Không có", fn: "Nghiền hạt, thảo mộc", prov: "Tìm thấy cạnh một phiến đá phẳng", desc: "Chày đá dạng trụ, hai đầu mòn nhẵn do sử dụng.", temp: 22.5, hum: 64, emoji: ["🪨"], status: "pending", author: U.minhAnh, created: 2 },
  { name: "Vòng đá trang sức", cat: "Trang sức", mat: "Đá", per: "Đá mới", age: "Chưa xác định", site: "ng", dim: { diameter: 58, height: 8 }, cond: "Vỡ mảnh", deco: "Mặt cắt hình chữ nhật", fn: "Vòng đeo tay hoặc tai", prov: "Tìm thấy hai nửa riêng biệt", desc: "Nửa vòng đá mài nhẵn, mặt cắt dẹt.", temp: 23, hum: 59, emoji: ["💍", "🪨"], status: "pending", author: U.lanPhuong, created: 1, ai: { conf: 0.58, verified: false } },
  { name: "Đầu mũi lao xương", cat: "Vũ khí", mat: "Xương, răng", per: "Chưa xác định", age: "Chưa xác định", site: "tk", dim: { length: 76, width: 11 }, cond: "Trung bình", deco: "Không có", fn: "Đầu mũi lao săn bắt", prov: "Ghi chú tạm, đang chờ bổ sung", desc: "Đầu nhọn mài từ xương dài, bản nháp chưa hoàn chỉnh.", temp: 21, hum: 73, emoji: ["🦴", "🔱"], status: "draft", author: U.member, created: 5 },
  { name: "Mẫu trầm tích ghi chú", cat: "Khác", mat: "Hỗn hợp", per: "Chưa xác định", age: "Chưa xác định", site: "th", dim: { length: 90, width: 60 }, cond: "Chưa đánh giá", deco: "Không có", fn: "Mẫu tham chiếu lớp đất", prov: "Lấy mẫu để đối chiếu thành phần lớp đất", desc: "Mẫu trầm tích dùng làm tham chiếu, chưa phân tích.", temp: 22, hum: 69, emoji: ["🧪", "🪨"], status: "draft", author: U.expert, created: 6 },
  { name: "Mảnh sành chưa phân loại", cat: "Gốm sứ", mat: "Gốm", per: "Chưa xác định", age: "Chưa xác định", site: null, dim: { length: 44, width: 36, height: 8 }, cond: "Hư hại nặng", deco: "Chưa quan sát được", fn: "Chưa rõ", prov: "Chưa có thông tin", desc: "Mảnh sành thô, chờ chụp thêm ảnh để phân loại.", temp: 25, hum: 56, emoji: ["🧩"], status: "draft", author: U.expert, created: 4 },
  { name: "Hòn đá lạ", cat: "Khác", mat: "Đá", per: "Chưa xác định", age: "Chưa xác định", site: null, dim: { length: 70, width: 55 }, cond: "Chưa đánh giá", deco: "Không có", fn: "Chưa rõ", prov: "Nhặt ở bờ suối", desc: "Hòn đá có hình dạng lạ, chưa chắc là hiện vật.", temp: 24, hum: 60, emoji: ["🪨", "❓"], status: "rejected", author: U.member, created: 9, reason: "Ảnh mờ hoặc không rõ hiện vật" },
  { name: "Mảnh gốm vỡ nhỏ", cat: "Gốm sứ", mat: "Gốm", per: "Chưa xác định", age: "Chưa xác định", site: null, dim: { length: 30, width: 22 }, cond: "Vỡ mảnh", deco: "Không có", fn: "Chưa rõ", prov: "Chưa có thông tin", desc: "Mảnh gốm nhỏ, chưa ghi nơi phát hiện.", temp: 24, hum: 61, emoji: ["🧩"], status: "rejected", author: U.quocBao, created: 11, reason: "Thiếu thông tin địa điểm" },
];

function buildAi(seed: SpecSeed, conf: number, verified: boolean) {
  const suggestion: AiSuggestion = {
    name: seed.name,
    otherNames: seed.other ?? null,
    category: seed.cat,
    material: seed.mat,
    period: seed.per,
    ageEstimate: seed.age,
    condition: seed.cond,
    decoration: seed.deco,
    function: seed.fn,
    description: seed.desc,
    confidence: conf,
    notes: "Gợi ý do AI minh họa, cần nhà khảo cổ xác nhận.",
  };
  return { model: "ariadne-demo", confidence: conf, suggestion, verified };
}

function buildSpecimens(siteNames: Map<string, string>): SpecimenRec[] {
  const year = vnYear();
  // mã kiểm kê theo thứ tự tạo (cũ nhất trước)
  const order = SPEC_SEEDS.map((s, i) => ({ s, i })).sort((a, b) => b.s.created - a.s.created);
  const codeOf = new Map<number, string>();
  order.forEach(({ i }, idx) => codeOf.set(i, formatCode(year, idx + 1)));

  return SPEC_SEEDS.map((seed, i) => {
    const id = `spec-${String(i + 1).padStart(2, "0")}`;
    const code = codeOf.get(i)!;
    const sid = seed.site ? siteId(seed.site) : null;
    const siteName = seed.site ? (siteNames.get(siteId(seed.site)) ?? null) : null;
    const name = `${seed.name} (minh họa)`;
    const description = `${seed.desc} ${NOTE_DEMO}`;
    const created = ago(seed.created, i % 5);
    const published = seed.status === "approved" ? ago(seed.published ?? seed.created - 1, i % 7) : null;
    const images = seed.emoji.map((emoji, k) => ({
      id: `${id}-img-${k + 1}`,
      url: svgImage(emoji, i + k, "Ảnh minh họa"),
      position: k,
      isPrimary: k === 0,
      alt: `Ảnh minh họa cho ${seed.name}`,
    }));
    const rec: SpecimenRec = {
      id,
      code,
      name,
      otherNames: seed.other ?? null,
      category: seed.cat,
      material: seed.mat,
      period: seed.per,
      ageEstimate: seed.age,
      siteId: sid,
      siteName,
      locationNote: seed.loc ?? null,
      dimensions: seed.dim,
      condition: seed.cond,
      decoration: seed.deco,
      function: seed.fn,
      provenance: seed.prov,
      description,
      images,
      temperature: seed.temp,
      humidity: seed.hum,
      ai: seed.ai ? buildAi(seed, seed.ai.conf, seed.ai.verified) : null,
      status: seed.status,
      rejectedReason: seed.status === "rejected" ? (seed.reason ?? null) : null,
      authorId: seed.author,
      authorName: nameOf(seed.author),
      createdAt: created,
      updatedAt: ago(Math.max(0, seed.created - 1), i % 3),
      publishedAt: published,
      likeCount: 0,
      commentCount: 0,
      likedByMe: false,
      searchText: buildSearchText({
        code,
        name,
        otherNames: seed.other,
        category: seed.cat,
        material: seed.mat,
        period: seed.per,
        ageEstimate: seed.age,
        siteName,
        locationNote: seed.loc,
        description,
      }),
    };
    return rec;
  });
}

// ---------- Ráp toàn bộ kho ----------

export function createSeed(): MockStore {
  const sites: SiteRec[] = SITE_SEEDS.map((s) => ({
    id: siteId(s.key),
    slug: slugify(s.name),
    name: s.name,
    province: s.province,
    description: s.description,
    lat: s.lat,
    lng: s.lng,
    locationKnown: s.lat !== null && s.lng !== null,
  }));
  const siteNames = new Map(sites.map((s) => [s.id, s.name]));
  const specimens = buildSpecimens(siteNames);
  const spec = (n: number) => `spec-${String(n).padStart(2, "0")}`;

  const likeUsers = [U.member, U.expert, U.minhAnh, U.quocBao, U.thuHa, U.expert2];
  const likes = [
    ...[1, 2, 3, 4, 5, 6, 7].flatMap((n, k) =>
      likeUsers.slice(0, 1 + ((n + k) % likeUsers.length)).map((userId) => ({ specimenId: spec(n), userId })),
    ),
    { specimenId: spec(9), userId: U.minhAnh },
    { specimenId: spec(10), userId: U.member },
  ];

  const mkComment = (id: number, n: number, authorId: string, body: string, days: number, hidden = false): Comment => ({
    id: `cmt-${id}`,
    specimenId: spec(n),
    authorId,
    authorName: nameOf(authorId),
    body,
    createdAt: ago(days),
    editedAt: null,
    hidden,
  });
  const comments: Comment[] = [
    mkComment(1, 1, U.minhAnh, "Hoa văn thừng này nhìn rất đều, bạn có chụp thêm mặt trong được không?", 20),
    mkComment(2, 1, U.expert, "Đã bổ sung ảnh mặt trong ở bản cập nhật sau nhé.", 19),
    mkComment(3, 2, U.quocBao, "Lưỡi rìu mài rất nhẵn, mình đoán dùng để chặt gỗ.", 17),
    mkComment(4, 3, U.thuHa, "Chưa chắc là răng người đâu, cần nhà khảo cổ xác nhận thêm.", 15),
    mkComment(5, 3, U.member, "Đồng ý, ghi chú trong bài cũng nói chưa xác định.", 14),
    mkComment(6, 3, U.minhAnh, "Bình luận mẫu có nội dung vi phạm (đã bị ẩn).", 13, true),
    mkComment(7, 6, U.expert2, "Men nâu loang kiểu này khá thường gặp, cần thêm thông tin nơi tìm thấy.", 9),
    mkComment(8, 7, U.member, "Ngạnh của mũi tên còn khá sắc.", 8),
    mkComment(9, 9, U.quocBao, "Ảnh rõ nét, cảm ơn bạn đã chia sẻ.", 6),
  ];

  const settings = {
    humidityMin: 40,
    humidityMax: 70,
    tempMin: 15,
    tempMax: 30,
    staleSeconds: 15,
    chatDailyLimit: 30,
    aiPrompts: { ...DEFAULT_AI_PROMPTS },
  };

  const reports = [
    { id: "rpt-1", targetType: "specimen" as const, targetId: spec(3), reason: "Thông tin sai lệch", note: "Mô tả chưa nêu rõ chưa biết là người hay động vật.", reporterId: U.minhAnh, reporterName: nameOf(U.minhAnh), status: "open" as const, createdAt: ago(4) },
    { id: "rpt-2", targetType: "comment" as const, targetId: "cmt-8", reason: "Spam hoặc quảng cáo", note: null, reporterId: U.quocBao, reporterName: nameOf(U.quocBao), status: "open" as const, createdAt: ago(2) },
    { id: "rpt-3", targetType: "comment" as const, targetId: "cmt-6", reason: "Ngôn từ xúc phạm hoặc chửi bới", note: null, reporterId: U.thuHa, reporterName: nameOf(U.thuHa), status: "resolved" as const, createdAt: ago(12) },
  ];

  const mkLog = (i: number, actorId: string | null, action: string, targetType: string | null, targetId: string | null, days: number, hours: number, meta: Record<string, unknown> = {}): LogEntry => ({
    id: `log-${i}`,
    actorId,
    actorName: actorId ? nameOf(actorId) : null,
    action,
    targetType,
    targetId,
    meta,
    createdAt: ago(days, hours),
  });
  const logs: LogEntry[] = [
    mkLog(12, U.member, "specimen.submit", "specimen", spec(11), 3, 1),
    mkLog(11, U.minhAnh, "specimen.submit", "specimen", spec(12), 2, 3),
    mkLog(10, U.lanPhuong, "specimen.submit", "specimen", spec(13), 1, 2),
    mkLog(9, U.expert, "specimen.reject", "specimen", spec(17), 8, 2, { reason: "Ảnh mờ hoặc không rõ hiện vật" }),
    mkLog(8, U.expert, "report.resolve", "report", "rpt-3", 11, 4, { status: "resolved" }),
    mkLog(7, U.expert, "comment.hide", "comment", "cmt-6", 12, 5),
    mkLog(6, U.minhAnh, "report.create", "report", "rpt-1", 4, 1),
    mkLog(5, U.member, "comment.create", "comment", "cmt-8", 8, 2),
    mkLog(4, U.expert, "ai.analyze", "specimen", spec(1), 38, 6, { model: "ariadne-demo" }),
    mkLog(3, U.expert, "specimen.publish", "specimen", spec(1), 38, 5),
    mkLog(2, U.thuHa, "chat.message", null, null, 1, 6),
    mkLog(1, null, "sensor.alert", null, null, 1, 9, { metric: "humidity", value: 74 }),
  ];

  const feedback: FeedbackEntry[] = [
    { id: "fb-1", name: "Bạn đọc mẫu", email: null, message: "Giao diện đẹp, mong có thêm bản đồ các hang. (Góp ý minh họa)", createdAt: ago(5) },
    { id: "fb-2", name: null, email: "vidu@example.com", message: "Cho mình hỏi có thể tham quan robot ở đâu? (Góp ý minh họa)", createdAt: ago(3) },
    { id: "fb-3", name: "Thầy cô mẫu", email: null, message: "Nên bổ sung hướng dẫn chụp ảnh hiện vật. (Góp ý minh họa)", createdAt: ago(1) },
  ];

  const store: MockStore = {
    sites,
    specimens,
    revisions: [
      {
        id: "rev-1",
        specimenId: spec(1),
        editorId: U.expert,
        editorName: nameOf(U.expert),
        createdAt: ago(39),
        summary: "Sửa: mô tả, hoa văn",
      },
    ],
    likes,
    comments,
    reports,
    logs,
    feedback,
    profiles: PROFILES.map((p) => ({ ...p })),
    settings,
  };
  for (const s of store.specimens) recount(store, s.id);
  return store;
}
