// Chuyển hiện vật thành các dòng CSV (dùng cho phiếu một hiện vật và cả kho).

import type { CsvCell } from "@/lib/csv";
import type { Specimen, SpecimenStatus } from "@/lib/data/types";

export const STATUS_TEXT: Record<SpecimenStatus, string> = {
  draft: "Nháp",
  pending: "Chờ duyệt",
  approved: "Đã đăng",
  rejected: "Bị từ chối",
};

const COLUMNS: [string, (s: Specimen) => CsvCell][] = [
  ["Mã", (s) => s.code],
  ["Tên", (s) => s.name],
  ["Tên khác", (s) => s.otherNames],
  ["Trạng thái", (s) => STATUS_TEXT[s.status]],
  ["Loại", (s) => s.category],
  ["Chất liệu", (s) => s.material],
  ["Thời kỳ", (s) => s.period],
  ["Niên đại", (s) => s.ageEstimate],
  ["Di chỉ", (s) => s.siteName],
  ["Dài (mm)", (s) => s.dimensions.length],
  ["Rộng (mm)", (s) => s.dimensions.width],
  ["Cao (mm)", (s) => s.dimensions.height],
  ["Đường kính (mm)", (s) => s.dimensions.diameter],
  ["Khối lượng (g)", (s) => s.dimensions.weight],
  ["Tình trạng", (s) => s.condition],
  ["Hoa văn", (s) => s.decoration],
  ["Công dụng", (s) => s.function],
  ["Hoàn cảnh phát hiện", (s) => s.provenance],
  ["Mô tả", (s) => s.description],
  ["Nhiệt độ lúc chụp (°C)", (s) => s.temperature],
  ["Độ ẩm lúc chụp (%)", (s) => s.humidity],
  ["AI độ tin cậy (%)", (s) => (s.ai ? Math.round(s.ai.confidence * 100) : null)],
  ["Chuyên gia xác nhận AI", (s) => (s.ai ? (s.ai.verified ? "Có" : "Chưa") : null)],
  ["Người ghi", (s) => s.authorName],
  ["Ngày tạo", (s) => s.createdAt.slice(0, 10)],
];

/** Không xuất tọa độ và ghi chú vị trí để tệp chia sẻ ra ngoài không lộ vị trí di chỉ. */
export function specimensToRows(list: Specimen[]): CsvCell[][] {
  return [COLUMNS.map(([name]) => name), ...list.map((s) => COLUMNS.map(([, pick]) => pick(s)))];
}
