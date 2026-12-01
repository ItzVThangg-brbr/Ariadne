/**
 * Lỗi nghiệp vụ có thông điệp tiếng Việt an toàn để hiện cho người dùng (thiếu quyền, dữ liệu sai...).
 * Mọi lỗi khác bị coi là lỗi hệ thống và chỉ hiện thông báo chung (xem lib/actions/guard.ts).
 */
export class DataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DataError";
  }
}
