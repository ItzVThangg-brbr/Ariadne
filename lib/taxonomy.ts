// Danh mục dùng chung cho form, bộ lọc và AI. Giá trị lưu vào CSDL chính là chuỗi hiển thị.
// TODO(điền): nhờ thầy cô hoặc chuyên gia khảo cổ rà soát lại các danh sách này trước khi công bố.

export const UNKNOWN = "Chưa xác định";

export const CATEGORIES = [
  "Gốm sứ",
  "Đồ đồng",
  "Đồ đá",
  "Đồ sắt",
  "Hóa thạch và di cốt",
  "Điêu khắc",
  "Trang sức",
  "Tiền cổ",
  "Vũ khí",
  "Công cụ",
  "Đồ thủy tinh",
  "Khác",
  UNKNOWN,
] as const;

export const MATERIALS = [
  "Đất nung",
  "Gốm",
  "Sứ",
  "Đồng",
  "Sắt",
  "Đá",
  "Xương, răng",
  "Gỗ",
  "Thủy tinh",
  "Vàng, bạc",
  "Vỏ nhuyễn thể",
  "Hỗn hợp",
  UNKNOWN,
] as const;

/** Thời kỳ, xếp gần đúng theo trình tự khảo cổ học Việt Nam. */
export const PERIODS = [
  "Pleistocene (hóa thạch)",
  "Hậu kỳ Đá cũ (Sơn Vi)",
  "Văn hóa Hòa Bình",
  "Văn hóa Bắc Sơn",
  "Đá mới",
  "Phùng Nguyên – Đồng Đậu – Gò Mun",
  "Đông Sơn",
  "Sa Huỳnh",
  "Âu Lạc",
  "Bắc thuộc",
  "Óc Eo – Phù Nam",
  "Chăm Pa",
  "Ngô – Đinh – Tiền Lê",
  "Lý",
  "Trần",
  "Hồ",
  "Lê sơ",
  "Mạc",
  "Lê Trung hưng",
  "Nguyễn",
  "Cận – hiện đại",
  UNKNOWN,
] as const;

export const CONDITIONS = [
  "Nguyên vẹn",
  "Tốt",
  "Trung bình",
  "Hư hại nhẹ",
  "Hư hại nặng",
  "Vỡ mảnh",
  "Chưa đánh giá",
] as const;

export const REPORT_REASONS = [
  "Ngôn từ xúc phạm hoặc chửi bới",
  "Thông tin sai lệch",
  "Spam hoặc quảng cáo",
  "Nội dung không phù hợp",
  "Vi phạm bản quyền ảnh",
  "Lý do khác",
] as const;

export const REJECT_REASONS = [
  "Ảnh mờ hoặc không rõ hiện vật",
  "Thiếu thông tin địa điểm",
  "Thông tin có thể sai",
  "Trùng với bài đã có",
  "Nội dung không liên quan",
  "Lý do khác",
] as const;

/** Nhãn hiển thị cho các hành động ghi trong nhật ký (khóa là mã hành động). */
export const LOG_ACTION_LABELS: Record<string, string> = {
  "auth.login": "Đăng nhập",
  "specimen.create": "Tạo hiện vật",
  "specimen.update": "Sửa hiện vật",
  "specimen.submit": "Gửi duyệt",
  "specimen.publish": "Đăng hiện vật",
  "specimen.unpublish": "Gỡ bài",
  "specimen.approve": "Duyệt đóng góp",
  "specimen.reject": "Từ chối đóng góp",
  "specimen.delete": "Xóa hiện vật",
  "comment.create": "Bình luận",
  "comment.edit": "Sửa bình luận",
  "comment.delete": "Xóa bình luận",
  "comment.hide": "Ẩn bình luận",
  "report.create": "Báo cáo",
  "report.resolve": "Xử lý báo cáo",
  "ai.analyze": "AI phân tích ảnh",
  "chat.message": "Tin nhắn chatbot",
  "sensor.alert": "Cảnh báo cảm biến",
  "camera.status": "Trạng thái camera",
  "settings.update": "Đổi cài đặt",
  "site.save": "Lưu di chỉ",
  "profile.update": "Sửa hồ sơ",
  "account.delete": "Xóa tài khoản",
};
