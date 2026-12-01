import { z } from "zod";

const email = z.email("Email không hợp lệ");
// Phải khớp cài đặt Supabase (Authentication > Sign In / Providers > Email): tối thiểu 8 ký tự,
// có chữ thường, chữ hoa và chữ số.
export const PASSWORD_HINT = "Ít nhất 8 ký tự, gồm chữ hoa, chữ thường và chữ số.";
const password = z
  .string()
  .min(8, "Mật khẩu tối thiểu 8 ký tự")
  .regex(/[a-z]/, "Mật khẩu cần có chữ thường")
  .regex(/[A-Z]/, "Mật khẩu cần có chữ hoa")
  .regex(/\d/, "Mật khẩu cần có chữ số");

// Đăng nhập không kiểm tra độ mạnh (tài khoản cũ có thể khác luật mới), chỉ cần không để trống.
export const loginSchema = z.object({ email, password: z.string().min(1, "Nhập mật khẩu") });
export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    displayName: z.string().trim().min(2, "Nhập tên hiển thị").max(60, "Tối đa 60 ký tự"),
    email,
    password,
    confirmPassword: z.string(),
    wantsExpert: z.boolean(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Mật khẩu nhập lại không khớp",
  });
export type RegisterValues = z.infer<typeof registerSchema>;

export const forgotSchema = z.object({ email });
export type ForgotValues = z.infer<typeof forgotSchema>;

export const profileSchema = z.object({
  displayName: z.string().trim().min(2, "Nhập tên hiển thị").max(60, "Tối đa 60 ký tự"),
  bio: z.string().max(300, "Tối đa 300 ký tự"),
  /** Địa chỉ ảnh đại diện sau khi tải lên; chuỗi rỗng là không có ảnh. Server kiểm tra lại. */
  avatarUrl: z.string().max(500, "Địa chỉ ảnh quá dài"),
  organization: z.string().trim().max(120, "Tối đa 120 ký tự"),
  position: z.string().trim().max(120, "Tối đa 120 ký tự"),
  expertise: z.string().trim().max(200, "Tối đa 200 ký tự"),
  location: z.string().trim().max(120, "Tối đa 120 ký tự"),
  website: z
    .string()
    .trim()
    .max(300, "Tối đa 300 ký tự")
    .refine((v) => v === "" || /^https?:\/\/\S+\.\S+$/i.test(v), "Địa chỉ web phải bắt đầu bằng http:// hoặc https://"),
});
export type ProfileValues = z.infer<typeof profileSchema>;

export const feedbackSchema = z.object({
  name: z.string().trim().max(80, "Tối đa 80 ký tự"),
  email: z.union([z.literal(""), z.email("Email không hợp lệ")]),
  message: z.string().trim().min(5, "Hãy nhập nội dung (ít nhất 5 ký tự)").max(1000, "Tối đa 1000 ký tự"),
  // Ô bẫy chống spam: người thật không thấy nên không điền.
  website: z.string().max(0),
});
export type FeedbackValues = z.infer<typeof feedbackSchema>;

export const passwordSchema = z.object({ password });
export type PasswordValues = z.infer<typeof passwordSchema>;
