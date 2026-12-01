# Hướng dẫn cài đặt ARIADNE

Dành cho nhóm 3 bạn, không cần rành kỹ thuật. Làm tuần tự từng mục. Mục A xem thử ngay, không cần tài khoản nào. Các mục B đến G chỉ làm khi muốn dùng dữ liệu thật.

> Lưu ý: tên nút và vị trí menu trên Google, Supabase, Firebase, Vercel có thể khác chút so với mô tả vì họ hay đổi giao diện. Cứ tìm nút có ý nghĩa tương tự.

Cần cài sẵn trên máy: **Node.js bản LTS** (tải ở https://nodejs.org). Kiểm tra bằng cách mở PowerShell gõ `node -v`, thấy số phiên bản là được.

---

## A. Xem thử NGAY (không cần tài khoản nào)

1. Mở thư mục dự án `bao-tang-so`.
2. Sao chép file `.env.example` thành file mới tên `.env.local` (cùng thư mục).
3. Mở `.env.local` bằng Notepad, sửa dòng `DEV_FAKE_ROLE=` thành một trong hai:
   - `DEV_FAKE_ROLE=expert` (thấy mọi trang, kể cả khu `/lab`), hoặc
   - `DEV_FAKE_ROLE=member` (thấy trang cộng đồng và hồ sơ, không vào được `/lab`).
4. Lưu file. Mở PowerShell tại thư mục dự án, chạy:
   ```
   npm install
   npm run dev
   ```
   (`npm install` chỉ cần chạy lần đầu, mất vài phút.)
5. Mở trình duyệt vào http://localhost:3000.
6. Muốn đổi vai trò: bấm Ctrl+C trong PowerShell để dừng, sửa `DEV_FAKE_ROLE`, chạy lại `npm run dev`.

Các trang xem được:

| Trang | Đường dẫn | Cần vai trò |
|---|---|---|
| Giới thiệu | `/` | ai cũng xem |
| Cộng đồng | `/community`, `/community/[id]`, `/community/contribute` | member trở lên |
| Hồ sơ | `/profile` | member trở lên |
| Giám sát cảm biến | `/lab/monitor` | expert |
| Chụp mẫu | `/lab/capture` | expert |
| Kho riêng | `/lab/vault` | expert |
| Kiểm duyệt | `/lab/moderation` | expert |
| Nhật ký | `/lab/logs` | expert |
| Cài đặt | `/lab/settings` | expert |

Cần biết:
- **Dữ liệu là dữ liệu giả, nằm trong bộ nhớ, mất khi khởi động lại** `npm run dev`. Bình thường, đừng lo.
- Trang `/auth` (đăng nhập) tự chuyển sang `/community` khi đang xem thử.
- Cảm biến và AI cũng chạy giả (số tự nhảy, AI trả kết quả mẫu) nếu chưa điền Firebase và Gemini.
- Biến `DEV_FAKE_ROLE` chỉ có tác dụng khi `npm run dev`, không có tác dụng trên bản triển khai.

---

## B. Tạo project Supabase (đăng nhập và cơ sở dữ liệu thật)

1. Vào https://supabase.com, đăng nhập (có thể dùng GitHub hoặc Google), bấm **New project** (tên nút có thể khác).
2. Đặt tên (ví dụ `ariadne`), đặt mật khẩu cơ sở dữ liệu (ghi lại, cất kỹ), chọn khu vực gần Việt Nam (ví dụ Singapore), bấm tạo. Chờ vài phút.
3. Chạy **một file SQL duy nhất**: ở menu trái chọn **SQL Editor**, bấm **New query**, mở file `supabase/schema.sql` bằng Notepad (hoặc VS Code), chép **toàn bộ** nội dung dán vào, bấm **Run**.

   File này đã gộp sẵn mọi phần (hồ sơ người dùng, di chỉ, hiện vật, ảnh, bình luận, thích, báo cáo, nhật ký, cài đặt, kho ảnh). Chạy lại nhiều lần cũng không sao. Phải thấy thông báo thành công (Success). Nếu báo đỏ, chụp màn hình gửi người phụ trách, đừng chạy tiếp.

   (Các file trong `supabase/sql/` là bản chia nhỏ của cùng nội dung đó, dùng để chỉnh sửa; bạn **không cần** chạy riêng.)

   Sau khi chạy: vào **Table Editor** phải thấy các bảng `profiles`, `sites`, `specimens`, `comments`...; vào **Storage** phải thấy kho ảnh `specimen-images`. Nếu không thấy kho ảnh, tạo tay: Storage > New bucket, tên `specimen-images`, bật **Public**, rồi chạy lại `schema.sql`.
4. Lấy địa chỉ và khóa: menu trái chọn **Project Settings** rồi mục **API** (tên có thể khác). Chép:
   - **Project URL** (dạng `https://xxxx.supabase.co`) vào `NEXT_PUBLIC_SUPABASE_URL`
   - Khóa **anon** hoặc **publishable** vào `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **TUYỆT ĐỐI KHÔNG** dùng khóa `service_role` (khóa này có toàn quyền, lộ ra là mất dữ liệu).
5. Dán vào `.env.local`, **xóa dòng `DEV_FAKE_ROLE`** (hoặc để trống) vì chế độ xem thử sẽ đè lên Supabase thật. Chạy lại `npm run dev`.
6. Đăng ký thử một tài khoản ở trang `/auth` bằng email và mật khẩu. Supabase mặc định gửi email xác nhận, bấm link trong email rồi đăng nhập. (Mặc định Supabase giới hạn số email gửi mỗi giờ, nếu không thấy email thì chờ hoặc xem mục Authentication, tên có thể khác.)

---

## C. Bật đăng nhập bằng Google

Làm sau mục B. Cần tài khoản Google.

### C1. Lấy địa chỉ chuyển hướng của Supabase
1. Supabase: **Authentication** > **Providers** (hoặc Sign In / Providers) > bấm vào **Google**.
2. Tìm ô **Callback URL (for OAuth)**, dạng `https://xxxx.supabase.co/auth/v1/callback`. Bấm sao chép, giữ lại để dùng ở bước C3.

### C2. Màn hình đồng ý OAuth (Google Cloud Console)
1. Vào https://console.cloud.google.com, đăng nhập, tạo **project mới** (ví dụ `ariadne`).
2. Menu trái: **APIs & Services** > **OAuth consent screen** (có thể tên là Google Auth Platform / Branding).
3. Chọn loại **External**, điền tên ứng dụng (ARIADNE), email hỗ trợ, email liên hệ. Lưu.
4. Giữ trạng thái **Testing** thì chỉ những email được thêm ở mục **Test users** mới đăng nhập được. Muốn mọi người dùng được, bấm **Publish app** (đủ với phạm vi cơ bản email và hồ sơ, thường không cần Google duyệt thêm).

### C3. Tạo OAuth client
1. **APIs & Services** > **Credentials** > **Create credentials** > **OAuth client ID**.
2. Loại ứng dụng (Application type): **Web application**. Đặt tên bất kỳ.
3. Mục **Authorized redirect URIs**: bấm Add URI, dán địa chỉ Callback URL của Supabase ở bước C1.
4. Bấm tạo. Google hiện **Client ID** và **Client secret**. Chép cả hai (secret là bí mật, đừng gửi lên nhóm chat công khai).

### C4. Dán vào Supabase
1. Quay lại Supabase > Authentication > Providers > Google.
2. Bật công tắc **Enable**, dán **Client ID** và **Client Secret**, bấm **Save**.

### C5. Thêm Redirect URLs cho web
1. Supabase: **Authentication** > **URL Configuration**.
2. **Site URL**: đặt địa chỉ web chính (lúc phát triển là `http://localhost:3000`, sau khi triển khai đổi thành domain Vercel).
3. **Redirect URLs**: thêm từng dòng:
   - `http://localhost:3000/auth/callback`
   - `https://TEN-DU-AN.vercel.app/auth/callback` (thay bằng domain Vercel thật của bạn, xem mục G)
   - Nếu có domain riêng, thêm cả `https://domain-rieng/auth/callback`.
4. Lưu. Thử bấm nút đăng nhập Google ở `/auth`.

Lỗi hay gặp: "redirect_uri_mismatch" nghĩa là địa chỉ ở bước C3 chưa khớp đúng với Callback URL của Supabase, kiểm tra từng ký tự.

---

## D. Cấp quyền nhà khảo cổ (expert)

Người mới đăng ký luôn là thành viên (member). Chỉ có cách cấp quyền bằng SQL, không có nút tự cấp (để tránh ai đó tự nâng quyền).

1. Người cần cấp quyền **đăng ký và đăng nhập ít nhất một lần**.
2. Supabase > **Authentication** > **Users**, tìm email, chép giá trị cột **User UID** (dãy chữ số dạng `xxxxxxxx-xxxx-...`).
3. **SQL Editor** > New query, dán (thay UID):
   ```sql
   update public.profiles set role = 'expert' where id = 'DÁN-UID-VÀO-ĐÂY';
   ```
   Bấm Run. Hoặc theo email:
   ```sql
   update public.profiles set role = 'expert'
   where id = (select id from auth.users where email = 'email@vi-du.com');
   ```
4. Người đó đăng xuất rồi đăng nhập lại, sẽ thấy khu `/lab`.
5. Thu hồi quyền: chạy lại câu trên với `role = 'member'`.

---

## E. Gemini API key (AI phân tích ảnh và chatbot)

1. Vào https://aistudio.google.com, đăng nhập Google.
2. Bấm **Get API key** > **Create API key** (tên nút có thể khác). Chép khóa (dạng `AIza...`).
3. Điền vào `.env.local`:
   ```
   GEMINI_API_KEY=khóa-vừa-chép
   ```
   Khóa này là **bí mật**: không đặt chữ `NEXT_PUBLIC_`, không gửi cho ai, không đưa lên git.
4. Chạy lại `npm run dev`. Trang Chụp mẫu và chatbot sẽ trả kết quả thật thay vì kết quả mẫu.

Lưu ý:
- Gói miễn phí có **hạn mức** (số yêu cầu mỗi phút và mỗi ngày) và hạn mức đổi theo thời gian. Khi vượt, web báo "AI đang quá tải hoặc hết hạn mức", chờ rồi thử lại. Xem hạn mức hiện hành trên trang của Google AI Studio.
- Web đã giới hạn số tin nhắn chatbot mỗi người mỗi ngày (mặc định 30, nhà khảo cổ chỉnh được ở `/lab/settings`) và ảnh tải lên tối đa 4 MB để tiết kiệm hạn mức.
- Với gói miễn phí, Google có thể dùng dữ liệu gửi lên để cải thiện sản phẩm. **Đừng gửi ảnh hay thông tin riêng tư/nhạy cảm.** Xem điều khoản hiện hành của Google.
- **Đổi model:** mặc định web dùng `gemini-2.5-flash`. Tên model Google đổi theo thời gian; khi thấy lỗi model không tồn tại, xem danh sách model hiện hành ở https://ai.google.dev, rồi thêm dòng `GEMINI_MODEL=tên-model-mới` vào `.env.local` (trên Vercel thì thêm biến cùng tên). Chạy lại web.
- Kết quả AI chỉ là gợi ý, nhà khảo cổ phải xem lại trước khi đăng.

---

## F. Firebase Realtime Database (cảm biến DHT11)

ESP32 ghi nhiệt độ, độ ẩm lên Firebase; trang `/lab/monitor` đọc và hiển thị theo thời gian thực. Chưa làm mục này thì trang hiện số giả lập.

### F1. Tạo project và database
1. Vào https://console.firebase.google.com, đăng nhập Google, **Add project** (đặt tên, có thể tắt Google Analytics).
2. Menu trái **Build** > **Realtime Database** > **Create Database**. Chọn khu vực gần (ví dụ Singapore), chọn chế độ **locked mode** (khóa), bấm Enable. Sẽ có địa chỉ dạng `https://TEN-DU-AN-default-rtdb.asia-southeast1.firebasedatabase.app`.

### F2. Lấy các giá trị cho web
1. Bánh răng cạnh **Project Overview** > **Project settings**.
2. Kéo xuống mục **Your apps**, bấm biểu tượng web `</>`, đặt tên ứng dụng, bấm Register (không cần bật Hosting).
3. Firebase hiện đoạn `firebaseConfig`. Chép vào `.env.local`:

| Trong firebaseConfig | Biến môi trường |
|---|---|
| `apiKey` | `NEXT_PUBLIC_FIREBASE_API_KEY` |
| `authDomain` | `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` |
| `databaseURL` | `NEXT_PUBLIC_FIREBASE_DATABASE_URL` |
| `projectId` | `NEXT_PUBLIC_FIREBASE_PROJECT_ID` |
| `appId` | `NEXT_PUBLIC_FIREBASE_APP_ID` |

Nếu `firebaseConfig` không có `databaseURL`, lấy địa chỉ ở trang Realtime Database (ở F1). Các giá trị này được phép công khai.

### F3. Cấu trúc dữ liệu
ESP32 ghi hai nhánh. Mỗi nhánh gồm 3 trường:
```
/sensors
  /dht1
    temperature: 27.3        (số, độ C)
    humidity: 62             (số, %)
    updatedAt: 1767225600000 (mốc thời gian, epoch)
  /dht2
    temperature: 26.1
    humidity: 66
    updatedAt: 1767225600000
```
- `updatedAt` là mốc thời gian thật (epoch giây hoặc mili giây; web hiểu cả hai). **Không dùng `millis()`** của ESP32 (đó là thời gian từ lúc bật nguồn, web không dùng được và sẽ lấy giờ nhận thay).
- Cảm biến không cập nhật quá 60 giây thì web coi là mất tín hiệu, và không tính vào số trung bình.
- Tần suất gửi gợi ý: 2 đến 5 giây một lần. Chi tiết phía ESP32 xem `docs/esp32-ghi-chu.md`.

### F4. Luật bảo mật mẫu
Vào **Realtime Database** > thẻ **Rules**, thay toàn bộ bằng đoạn dưới rồi bấm **Publish**:

```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "sensors": {
      ".read": true,
      "$sensor": {
        ".write": "auth != null && auth.token.email == 'thietbi@ariadne.example'",
        ".validate": "newData.hasChildren(['temperature', 'humidity', 'updatedAt'])",
        "temperature": { ".validate": "newData.isNumber() && newData.val() >= -40 && newData.val() <= 80" },
        "humidity": { ".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 100" },
        "updatedAt": { ".validate": "newData.isNumber()" },
        "$other": { ".validate": false }
      }
    }
  }
}
```
Ý nghĩa:
- Mọi thứ đóng, **chỉ nhánh `/sensors` cho đọc công khai** (web cần đọc mà không bắt đăng nhập).
- **Ghi** chỉ cho một tài khoản "thiết bị" của ESP32 (xem F5). Người lạ có đọc được `apiKey` trên web cũng không ghi được.
- Số liệu phải hợp lý (nhiệt độ -40 đến 80, độ ẩm 0 đến 100).

### F5. Tài khoản cho ESP32 ghi dữ liệu
1. Firebase: **Build** > **Authentication** > **Get started** > thẻ **Sign-in method** > bật **Email/Password**.
2. Thẻ **Users** > **Add user**: email `thietbi@ariadne.example` (đổi cho khớp với email trong luật F4, email này không cần có thật) và một mật khẩu dài, khó đoán.
3. Ghi email, mật khẩu này vào chương trình ESP32 (xem `docs/esp32-ghi-chu.md`). Mật khẩu nằm trong mã của thiết bị, đừng đăng mã đó lên mạng công khai.

Lưu ý: nếu chưa kịp làm F5, **đừng** tạm mở `.write: true` cho cả thế giới trên bản chính thức.

### F6. Kiểm tra
Mở Realtime Database > thẻ **Data**, thấy `sensors/dht1` và `sensors/dht2` đang nhảy số là ESP32 ghi được. Mở `/lab/monitor`, thấy số cập nhật là web đọc được.

---

## G. Triển khai lên Vercel

1. Đưa mã lên GitHub (kho riêng tư cũng được). **Không** đưa `.env.local` lên (file đã nằm trong danh sách bỏ qua của git, kiểm tra lại cho chắc).
2. Vào https://vercel.com, đăng nhập bằng GitHub, bấm **Add New** > **Project**, chọn kho `bao-tang-so`, bấm **Import**.
3. Ở màn hình cấu hình, giữ nguyên Framework là **Next.js**. Mở mục **Environment Variables**, thêm từng biến (tên và giá trị lấy từ `.env.local`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_DATABASE_URL`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` (tùy chọn)
   - `NEXT_PUBLIC_CAM_IP` (tùy chọn, vô ích khi chạy trên https, xem lưu ý bên dưới)
   - **KHÔNG thêm `DEV_FAKE_ROLE`.** Không bao giờ.
4. Bấm **Deploy**, chờ xong. Vercel cho một địa chỉ dạng `https://ten-du-an.vercel.app`.
5. **Quay lại Supabase** (mục C5) thêm địa chỉ Vercel vào **Redirect URLs** (`https://ten-du-an.vercel.app/auth/callback`) và đổi **Site URL**. Nếu bỏ bước này, đăng nhập Google sẽ về lại trang đăng nhập hoặc về localhost.
6. Sửa biến môi trường sau này: Vercel > Project > **Settings** > **Environment Variables**, sửa xong phải **Redeploy** (biến chỉ có hiệu lực ở lần triển khai mới).

Lưu ý về camera: trang chạy trên **https** (Vercel) không xem được camera ESP32 vì camera chỉ có **http**. Trình duyệt chặn. Khi cần dùng camera, chạy bản tại chỗ bằng `chay-local.bat` rồi mở http://localhost:3000. Chi tiết ở `docs/esp32-ghi-chu.md`.

Kiểm tra sau triển khai:
1. Mở địa chỉ Vercel, trang giới thiệu hiện đầy đủ, ảnh không vỡ.
2. Vào `/community` khi chưa đăng nhập: phải bị chuyển về `/auth`.
3. Đăng ký, đăng nhập bằng email và bằng Google, đều phải vào được `/community`.
4. Tài khoản member vào `/lab/monitor`: phải bị chuyển về `/community`.
5. Mở `/auth` thấy bình thường; **không** có cách nào tự đăng nhập kiểu xem thử.

---

## H. Quy trình kiểm tra trước ngày 4/12

Chạy bản thật (đã nối Supabase), thử lần lượt từng vai trò. Mục nào lỗi, chụp màn hình và ghi lại cách tái hiện.

### H1. Khách (chưa đăng nhập)
- [ ] Trang `/` mở được, cuộn hết, các khung ảnh không lỗi, chữ đúng chính tả.
- [ ] Xem được mục Hướng dẫn nhanh, Đội ngũ, Đơn vị đồng hành.
- [ ] Gõ `/community`, `/profile`, `/lab/monitor` đều bị đưa về `/auth`.
- [ ] Gửi góp ý (nếu có form): nhớ form góp ý chỉ thật sự lưu khi đã nối Supabase, kiểm tra trên giao diện có đúng thông báo.
- [ ] Mở trên điện thoại, không bị vỡ giao diện hay cuộn ngang.

### H2. Thành viên (member)
- [ ] Đăng ký bằng email: nhận được email xác nhận, bấm link xong đăng nhập được.
- [ ] Đăng nhập bằng Google.
- [ ] Quên mật khẩu: gửi được email đặt lại.
- [ ] `/community`: xem danh sách, lọc, mở một hiện vật.
- [ ] Bình luận, thích, báo cáo một hiện vật.
- [ ] Chatbot ở trang hiện vật trả lời; thử hỏi lạc đề, thử hỏi hơn hạn mức trong ngày.
- [ ] Đóng góp hiện vật mới (`/community/contribute`): tải ảnh, gửi duyệt. Bài ở trạng thái chờ duyệt, người khác chưa thấy.
- [ ] `/profile`: sửa tên, giới thiệu; thử đăng ký làm nhà khảo cổ.
- [ ] Vào `/lab/...`: bị đưa về `/community`.
- [ ] Trên điện thoại: các trang trên đều dùng được.

### H3. Nhà khảo cổ (expert)
(Cấp quyền theo mục D.)
- [ ] `/lab/monitor`: số cảm biến thật hiện, đúng nhãn; tắt ESP32 một lúc thì báo mất tín hiệu.
- [ ] Camera: chạy bản tại chỗ (`chay-local.bat`), xem được luồng video.
- [ ] `/lab/capture`: chụp, AI gợi ý, lưu thành bản nháp.
- [ ] `/lab/vault`: xem, sửa, đăng một hiện vật. Kiểm tra lịch sử sửa.
- [ ] `/lab/moderation`: duyệt và từ chối một bài của member; bình luận và báo cáo bị ẩn đúng.
- [ ] Bài đã duyệt xuất hiện ở `/community` đối với member.
- [ ] `/lab/logs`: thấy nhật ký thao tác.
- [ ] `/lab/settings`: đổi ngưỡng độ ẩm, nhiệt độ, hạn mức chatbot, lưu và thấy có hiệu lực.

### H4. An toàn và cấu hình (một người làm riêng)
- [ ] Trên Vercel **không có** biến `DEV_FAKE_ROLE`.
- [ ] Không có khóa `service_role` ở bất kỳ đâu (Vercel, mã nguồn, tin nhắn nhóm).
- [ ] `GEMINI_API_KEY` không bắt đầu bằng `NEXT_PUBLIC_`.
- [ ] Luật Firebase đã dán đúng mục F4, thử ghi bằng người lạ bị từ chối.
- [ ] Supabase: các bảng đều đã bật RLS (các file SQL đã bật sẵn; xem ở **Table Editor** không có bảng nào báo "RLS disabled").
- [ ] Redirect URLs của Supabase có domain Vercel.

### H5. Nội dung (hạn chót 4/12)
- [ ] Số liệu V4 ở `lib/site-content.ts` là số minh họa hay số đo thật? Đổi cho đúng sự thật trước khi nộp.
- [ ] Tên đội, logo, ảnh đội ngũ đã đúng (xem `docs/danh-sach-anh.md`).
- [ ] Mô tả hang Thẩm Khuyên đã có nguồn khoa học, hoặc giữ cách ghi thận trọng.
- [ ] Danh sách di chỉ và tọa độ (nếu dùng) đã đúng. Tọa độ chính xác của hang chỉ nhà khảo cổ thấy.
- [ ] Mọi dòng ghi "TODO(điền)" trong `lib/site-content.ts` đã được xử lý.
