// Tiện ích dùng chung cho nhánh Supabase của lớp dữ liệu.

import { DataError } from "@/lib/data/errors";
import { useMockData } from "@/lib/data/mode";

/**
 * Bí danh của useMockData() cho lớp dữ liệu (đây là hàm thường ở server, không phải React Hook;
 * đổi tên để quy tắc rules-of-hooks của ESLint không nhầm).
 */
export const isMock: () => boolean = useMockData;

interface DbError {
  code?: string;
  message: string;
}

/**
 * Chuyển lỗi Supabase thành lỗi của ứng dụng:
 *  - P0001: lỗi do trigger/hàm SQL của ta ném ra (thông điệp tiếng Việt an toàn) -> DataError
 *  - 42501: RLS từ chối -> DataError chung
 *  - còn lại: lỗi hệ thống, ghi log và ném Error thường (guard sẽ hiện thông báo chung)
 */
export function throwDb(error: DbError, context: string): never {
  if (error.code === "P0001") throw new DataError(error.message);
  if (error.code === "42501") throw new DataError("Bạn không có quyền thực hiện thao tác này.");
  console.error(`[data] ${context}:`, error);
  throw new Error(`${context}: ${error.message}`);
}

/** Bỏ ký tự đặc biệt của bộ lọc PostgREST/ilike khỏi chuỗi do người dùng nhập. */
export function safeLike(text: string): string {
  return text.replace(/[%_\\,()"'*]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
}
