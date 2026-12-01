// Kho dữ liệu giả trong bộ nhớ, dùng khi chưa cấu hình Supabase hoặc đang xem thử bằng DEV_FAKE_ROLE.
// Singleton trên globalThis để HMR không làm mất dữ liệu; mất khi khởi động lại server.

import { randomUUID } from "node:crypto";
import { createSeed } from "@/lib/data/mock/seed";
import type {
  AppSettings,
  Comment,
  FeedbackEntry,
  LogEntry,
  ProfileView,
  Report,
  Site,
  Specimen,
  SpecimenRevision,
} from "@/lib/data/types";

/** Hiện vật trong kho giả: thêm chuỗi tìm kiếm không dấu. likedByMe luôn tính lại khi trả ra. */
export type SpecimenRec = Specimen & { searchText: string };

/** Di chỉ trong kho giả: lat/lng luôn là tọa độ gốc, làm tròn khi trả ra. */
export type SiteRec = Omit<Site, "specimenCount" | "coordsExact">;

export type ReportRec = Omit<Report, "targetSummary">;

export interface LikeRec {
  specimenId: string;
  userId: string;
}

export interface MockStore {
  sites: SiteRec[];
  specimens: SpecimenRec[];
  revisions: SpecimenRevision[];
  likes: LikeRec[];
  comments: Comment[];
  reports: ReportRec[];
  logs: LogEntry[];
  feedback: FeedbackEntry[];
  profiles: ProfileView[];
  settings: AppSettings;
}

const GLOBAL_KEY = "__ariadneMockStore__";

type GlobalWithStore = typeof globalThis & { [GLOBAL_KEY]?: MockStore };

export function getStore(): MockStore {
  const g = globalThis as GlobalWithStore;
  if (!g[GLOBAL_KEY]) g[GLOBAL_KEY] = createSeed();
  return g[GLOBAL_KEY]!;
}

export function newId(): string {
  return randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** Tính lại like_count / comment_count của một hiện vật (giống trigger ở SQL). */
export function recount(store: MockStore, specimenId: string): void {
  const spec = store.specimens.find((s) => s.id === specimenId);
  if (!spec) return;
  spec.likeCount = store.likes.filter((l) => l.specimenId === specimenId).length;
  spec.commentCount = store.comments.filter((c) => c.specimenId === specimenId).length;
}

/** Bản sao an toàn để trả ra ngoài (không lộ tham chiếu vào kho, bỏ searchText). */
export function toSpecimen(rec: SpecimenRec, viewerId: string | null, store: MockStore): Specimen {
  const { searchText, ...rest } = rec;
  void searchText;
  const copy = structuredClone(rest) as Specimen;
  copy.likedByMe = viewerId
    ? store.likes.some((l) => l.specimenId === rec.id && l.userId === viewerId)
    : false;
  copy.images = [...copy.images].sort((a, b) => a.position - b.position);
  return copy;
}
