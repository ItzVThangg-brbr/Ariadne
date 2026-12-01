// HỢP ĐỒNG DỮ LIỆU dùng chung giữa giao diện và lớp dữ liệu (lib/data/*).
// Mọi mốc thời gian là chuỗi ISO 8601. Kích thước tính bằng mm, khối lượng bằng gam.

import type { Role } from "@/lib/roles";

export type SpecimenStatus = "draft" | "pending" | "approved" | "rejected";
export type ReportStatus = "open" | "resolved" | "dismissed";
export type ReportTarget = "specimen" | "comment";

/** Người đang thực hiện hành động (đã xác thực ở server). */
export interface Actor {
  id: string;
  name: string;
  role: Exclude<Role, "guest">;
}

export interface Page<T> {
  items: T[];
  /** null nghĩa là đã hết dữ liệu. */
  nextCursor: string | null;
}

/** Di chỉ / hang động. Tọa độ công khai bị làm tròn (~11 km) trừ khi người xem là nhà khảo cổ. */
export interface Site {
  id: string;
  slug: string;
  name: string;
  province: string | null;
  description: string | null;
  lat: number | null;
  lng: number | null;
  /** true nếu lat/lng là tọa độ thật (chỉ nhà khảo cổ thấy). */
  coordsExact: boolean;
  locationKnown: boolean;
  /** Số hiện vật đã đăng (approved) thuộc di chỉ này. */
  specimenCount: number;
}

export interface Dimensions {
  length?: number;
  width?: number;
  height?: number;
  diameter?: number;
  weight?: number;
}

export interface SpecimenImage {
  id: string;
  url: string;
  position: number;
  isPrimary: boolean;
  alt: string | null;
}

/** Kết quả AI gợi ý (chỉ là gợi ý, nhà khảo cổ xác nhận mới có giá trị). */
export interface AiSuggestion {
  name: string;
  otherNames: string | null;
  category: string;
  material: string;
  period: string;
  ageEstimate: string;
  condition: string;
  decoration: string;
  function: string;
  description: string;
  /** 0..1 */
  confidence: number;
  notes: string;
}

export interface SpecimenAi {
  model: string;
  confidence: number;
  suggestion: AiSuggestion;
  /** Nhà khảo cổ đã xác nhận kết quả AI chưa. */
  verified: boolean;
}

export interface Specimen {
  id: string;
  /** Mã kiểm kê tự sinh, ví dụ ARI-2026-0001. */
  code: string;
  name: string;
  otherNames: string | null;
  category: string | null;
  material: string | null;
  period: string | null;
  ageEstimate: string | null;
  siteId: string | null;
  siteName: string | null;
  locationNote: string | null;
  dimensions: Dimensions;
  condition: string | null;
  decoration: string | null;
  function: string | null;
  /** Hoàn cảnh phát hiện. */
  provenance: string | null;
  description: string | null;
  images: SpecimenImage[];
  /** Môi trường lúc chụp. */
  temperature: number | null;
  humidity: number | null;
  ai: SpecimenAi | null;
  status: SpecimenStatus;
  rejectedReason: string | null;
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
}

/** Các trường người dùng được sửa (không gồm id, mã, trạng thái, thống kê). */
export type SpecimenInput = Partial<
  Pick<
    Specimen,
    | "name"
    | "otherNames"
    | "category"
    | "material"
    | "period"
    | "ageEstimate"
    | "siteId"
    | "locationNote"
    | "dimensions"
    | "condition"
    | "decoration"
    | "function"
    | "provenance"
    | "description"
    | "temperature"
    | "humidity"
    | "ai"
  >
>;

export interface SpecimenListParams {
  /** id di chỉ, hoặc "unknown" để lấy hiện vật chưa rõ vị trí. */
  siteId?: string | "unknown";
  q?: string;
  category?: string;
  period?: string;
  cursor?: string;
  limit?: number;
}

export interface SpecimenRevision {
  id: string;
  specimenId: string;
  editorId: string;
  editorName: string;
  createdAt: string;
  /** Tóm tắt thay đổi, ví dụ danh sách tên trường đã sửa. */
  summary: string;
}

export interface Comment {
  id: string;
  specimenId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  /** Bị nhà khảo cổ ẩn (vi phạm). Chỉ nhà khảo cổ thấy nội dung. */
  hidden: boolean;
}

export interface Report {
  id: string;
  targetType: ReportTarget;
  targetId: string;
  /** Tóm tắt nội dung bị báo cáo để nhà khảo cổ xem nhanh. */
  targetSummary: string;
  reason: string;
  note: string | null;
  reporterId: string;
  reporterName: string;
  status: ReportStatus;
  createdAt: string;
}

export interface LogEntry {
  id: string;
  actorId: string | null;
  actorName: string | null;
  /** Mã hành động dạng chữ thường, ví dụ "specimen.publish", "comment.create", "ai.analyze". */
  action: string;
  targetType: string | null;
  targetId: string | null;
  meta: Record<string, unknown>;
  createdAt: string;
}

export interface AppSettings {
  humidityMin: number;
  humidityMax: number;
  tempMin: number;
  tempMax: number;
  /** Quá số giây này không có dữ liệu cảm biến thì coi là mất kết nối. */
  staleSeconds: number;
  /** Số tin nhắn chatbot tối đa mỗi người mỗi ngày. */
  chatDailyLimit: number;
  /** Mẫu prompt AI theo loại (khóa là mã loại, ví dụ "general", "ceramic", "bronze", "bio"). */
  aiPrompts: Record<string, string>;
}

export interface FeedbackEntry {
  id: string;
  name: string | null;
  email: string | null;
  message: string;
  createdAt: string;
}

export interface ProfileView {
  id: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  /** Đơn vị, trường. */
  organization: string | null;
  /** Chức vụ, lớp. */
  position: string | null;
  /** Lĩnh vực quan tâm hoặc chuyên môn. */
  expertise: string | null;
  /** Nơi ở (tỉnh, thành). */
  location: string | null;
  website: string | null;
  role: Role;
  wantsExpert: boolean;
}

/** Các trường người dùng tự sửa trong hồ sơ của mình (không gồm id, vai trò). */
export interface ProfileInput {
  displayName: string;
  bio: string;
  /** Chuỗi rỗng = xóa ảnh đại diện. */
  avatarUrl: string;
  organization: string;
  position: string;
  expertise: string;
  location: string;
  website: string;
}
