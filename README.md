# ARIADNE - Bảo tàng số

Mã đội TC168. ARIADNE là hệ thống robot khảo sát phi xâm lấn (hang động, địa hình khó), kết hợp AI và nền tảng dữ liệu số. Web này là "bảo tàng số": giới thiệu dự án, cộng đồng chia sẻ hiện vật, và khu `/lab` cho nhà khảo cổ (giám sát cảm biến, camera, chụp mẫu, kiểm duyệt).

Công nghệ: Next.js 16 (App Router) + TypeScript + Tailwind 4 + shadcn/ui (Base UI) + Supabase (đăng nhập, Postgres, Storage) + Firebase Realtime Database (cảm biến) + Gemini (AI).

Hạn chót dự án: **4/12/2026**.

## Chạy xem thử nhanh (không cần tài khoản)

1. Sao chép `.env.example` thành `.env.local`, đặt dòng `DEV_FAKE_ROLE=expert` (hoặc `member`).
2. Chạy `npm install`, rồi `npm run dev`.
3. Mở http://localhost:3000.

Chế độ này dùng **dữ liệu giả trong bộ nhớ** (mất khi khởi động lại) và chỉ chạy khi `npm run dev`. Hướng dẫn đầy đủ: [docs/huong-dan-cai-dat.md](docs/huong-dan-cai-dat.md).

Chạy bản tại chỗ giống thật (cần cho camera ESP32): bấm đôi `chay-local.bat`.

## Vai trò và trang

| Vai trò | Vào được |
|---|---|
| Khách (guest) | `/` (giới thiệu), `/auth` (đăng nhập, đăng ký) |
| Thành viên (member) | thêm `/community`, `/community/[id]`, `/community/contribute`, `/profile` |
| Nhà khảo cổ (expert) | thêm `/lab/monitor`, `/lab/capture`, `/lab/vault`, `/lab/moderation`, `/lab/logs`, `/lab/settings` |

Trang bị chặn ở `middleware.ts` và kiểm tra lại phía server trong từng trang và từng Server Action. Người mới đăng ký luôn là thành viên; quyền nhà khảo cổ cấp bằng SQL (xem mục D trong hướng dẫn cài đặt).

## Cấu trúc thư mục chính

```
app/                 Các trang (App Router) và route handler
  page.tsx           Trang giới thiệu
  auth/              Đăng nhập, đăng ký, callback OAuth
  community/         Cộng đồng, chi tiết hiện vật, đóng góp
  profile/           Hồ sơ cá nhân
  lab/               Khu nhà khảo cổ (giám sát, chụp mẫu, kho, kiểm duyệt, nhật ký, cài đặt)
  api/analyze, chat  AI phân tích ảnh và chatbot (gọi Gemini ở server)
components/          Giao diện (ui/ là shadcn, home/ là trang chủ, ...)
lib/
  site-content.ts    Toàn bộ chữ và số liệu của trang giới thiệu
  data/              Lớp dữ liệu: kho giả (xem thử) hoặc Supabase thật
  actions/           Server Actions
  supabase/          Kết nối Supabase
  firebase.ts        Đọc cảm biến từ Firebase
  camera.ts          Địa chỉ camera ESP32-CAM
  gemini.ts          Gọi Gemini (chỉ ở server)
supabase/            schema.sql và sql/*.sql (chạy theo thứ tự trong hướng dẫn)
public/images/       Ảnh và logo (xem docs/danh-sach-anh.md)
docs/                Tài liệu
```

## Chế độ dữ liệu

- Chưa điền `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY`, hoặc đang dùng `DEV_FAKE_ROLE`: web dùng **dữ liệu giả**.
- Có Supabase và không có `DEV_FAKE_ROLE`: dùng dữ liệu thật.
- Thiếu Firebase: cảm biến hiện số giả lập. Thiếu `GEMINI_API_KEY`: AI trả kết quả thử.
- Danh sách biến và ý nghĩa: [.env.example](.env.example).

## Tài liệu

- [docs/huong-dan-cai-dat.md](docs/huong-dan-cai-dat.md): xem thử, Supabase, đăng nhập Google, quyền nhà khảo cổ, Gemini, Firebase, Vercel, danh sách kiểm tra trước 4/12.
- [docs/esp32-ghi-chu.md](docs/esp32-ghi-chu.md): CORS cho camera, gửi DHT11 lên Firebase, vì sao camera không xem được trên https.
- [docs/danh-sach-anh.md](docs/danh-sach-anh.md): ảnh và logo cần bỏ vào `public/images/`.

## Phần còn là dữ liệu giả/minh họa, cần thay trước khi nộp

- **Số liệu V4** (các chỉ số đo của robot phiên bản 4) trong `lib/site-content.ts`: là số minh họa hoặc chờ đo thật, cần thay bằng kết quả thử nghiệm thật trước khi nộp. Chỉ số các bản cũ đo theo cách khác nhau nên không so sánh trực tiếp.
- **Danh sách di chỉ và tọa độ** cho bản đồ cộng đồng: hiện là dữ liệu giả.
- **Ảnh và logo**: chưa có thì web dùng khung giữ chỗ; bỏ file vào `public/images/` đúng tên là tự hiện.
- **Tên đội, thông tin liên hệ** trong `lib/site-content.ts` (các dòng `TODO(điền)`).
- **Form góp ý** chưa lưu dữ liệu thật cho đến khi nối Supabase.
- Những chỗ chưa nối thật có chú thích `// TODO(nối thật):` trong mã.

## Lệnh hay dùng

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy chế độ phát triển (có xem thử vai trò giả) |
| `npm run build` rồi `npm run start` | Dựng và chạy bản như thật (`chay-local.bat` làm sẵn) |
| `npm run lint` | Kiểm tra lỗi mã |
