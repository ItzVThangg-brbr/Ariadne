// Định dạng ngày giờ dùng chung cho kho riêng. Cố định múi giờ Việt Nam để server và trình duyệt cho kết quả giống nhau.

const formatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

export function formatDateTime(iso: string): string {
  const time = Date.parse(iso);
  return Number.isNaN(time) ? "" : formatter.format(time);
}
