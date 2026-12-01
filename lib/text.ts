/** Bỏ dấu tiếng Việt + chữ thường, để tìm kiếm gõ không dấu vẫn khớp ("dong son" ~ "Đông Sơn"). */
export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase();
}
