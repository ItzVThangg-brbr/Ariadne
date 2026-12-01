// Định dạng ngày giờ và kích thước dùng chung cho trang chi tiết hiện vật.
// Cố định múi giờ Việt Nam để server và client in ra cùng một chuỗi (tránh lệch khi hydrate).

import type { Dimensions } from "@/lib/data/types";

const TIME_ZONE = "Asia/Ho_Chi_Minh";

const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: TIME_ZONE });
const dateTimeFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: TIME_ZONE });
const numberFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const time = Date.parse(iso);
  return Number.isNaN(time) ? null : dateFormat.format(time);
}

export function formatDateTime(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const time = Date.parse(iso);
  return Number.isNaN(time) ? null : dateTimeFormat.format(time);
}

/** Ghép kích thước thành một dòng, chỉ gồm các trường có giá trị; trả null nếu không có trường nào. */
export function formatDimensions(d: Dimensions | null | undefined): string | null {
  if (!d) return null;
  const parts: string[] = [];
  const add = (label: string, value: number | undefined, unit: string) => {
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      parts.push(`${label} ${numberFormat.format(value)} ${unit}`);
    }
  };
  add("Dài", d.length, "mm");
  add("Rộng", d.width, "mm");
  add("Cao", d.height, "mm");
  add("Đường kính", d.diameter, "mm");
  add("Nặng", d.weight, "g");
  return parts.length > 0 ? parts.join(" · ") : null;
}
