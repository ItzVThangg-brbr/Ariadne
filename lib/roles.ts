export type Role = "guest" | "member" | "expert";

const RANK: Record<Role, number> = { guest: 0, member: 1, expert: 2 };

export const ROLE_LABEL: Record<Role, string> = {
  guest: "Khách",
  member: "Thành viên",
  expert: "Nhà khảo cổ",
};

/** Vai trò `role` có đạt tối thiểu `min` không. */
export function hasRole(role: Role, min: Role) {
  return RANK[role] >= RANK[min];
}

export function parseRole(value: unknown): Role {
  return value === "expert" ? "expert" : "member";
}

export interface NavItem {
  href: string;
  label: string;
  min: Role;
}

export const MAIN_NAV: NavItem[] = [
  { href: "/", label: "Giới thiệu", min: "guest" },
  { href: "/community", label: "Cộng đồng", min: "member" },
  // Hồ sơ không còn nằm trên thanh điều hướng: vào từ khung người dùng (ảnh, tên) ở góc phải.
];

export const LAB_NAV: NavItem[] = [
  { href: "/lab/monitor", label: "Giám sát", min: "expert" },
  { href: "/lab/capture", label: "Chụp mẫu", min: "expert" },
  { href: "/lab/library", label: "Thư viện ảnh", min: "expert" },
  { href: "/lab/vault", label: "Kho riêng", min: "expert" },
  { href: "/lab/moderation", label: "Kiểm duyệt", min: "expert" },
  { href: "/lab/logs", label: "Nhật ký", min: "expert" },
  { href: "/lab/settings", label: "Cài đặt", min: "expert" },
];
