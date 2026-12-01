# Hướng dẫn Supabase cho ARIADNE (từ A đến Z)

Tài liệu này gom **mọi thứ liên quan Supabase** vào một chỗ: tạo bảng (SQL), đăng nhập bằng email, đăng nhập bằng Google, lấy khóa nào và dán vào đâu, cấp quyền nhà khảo cổ, kiểm tra và xử lý lỗi.

> Lưu ý: Supabase và Google hay đổi giao diện. Tên nút/mục dưới đây là tên tại thời điểm viết (tháng 11/2026), nếu hơi khác thì tìm mục có ý nghĩa giống.
> Làm **tuần tự từng phần**. Mỗi phần có mục "Kiểm tra đúng chưa" để biết đã xong chưa.

---

## 0. Tổng quan: lấy gì, dán đâu

| # | Lấy cái gì | Lấy ở đâu | Dán vào đâu |
|---|---|---|---|
| 1 | **Project URL** (dạng `https://xxxx.supabase.co`) | Supabase: nút **Connect** hoặc Project Settings → API | File `.env.local`, dòng `NEXT_PUBLIC_SUPABASE_URL=` |
| 2 | **Publishable key** (dạng `sb_publishable_...`) | Supabase: cùng chỗ trên (trước đây gọi là "anon key") | File `.env.local`, dòng `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=` |
| 3 | Nội dung file **schema.sql** | File `supabase/schema.sql` trong dự án | Supabase → SQL Editor → dán → Run |
| 4 | **Callback URL** của Supabase (`https://xxxx.supabase.co/auth/v1/callback`) | Supabase → Authentication → Sign In / Providers → Google | Google Cloud → OAuth client → **Authorized redirect URIs** |
| 5 | **Client ID** và **Client secret** | Google Cloud → Credentials → OAuth client vừa tạo | Supabase → Authentication → Providers → Google (2 ô tương ứng) |
| 6 | Địa chỉ web (`http://localhost:3000`, sau này là địa chỉ Vercel) | Tự biết | Supabase → Authentication → URL Configuration (Site URL, Redirect URLs) |

**Quy tắc an toàn (rất quan trọng):**
- Chỉ dùng khóa **publishable** (hoặc **anon**). Đây là khóa công khai, được phép nằm trong web.
- **Tuyệt đối không dùng, không gửi, không lưu trong web** các khóa: `sb_secret_...`, `service_role`, và **mật khẩu database**. Ai có chúng là có toàn quyền xóa hay đọc hết dữ liệu.
- Client secret của Google là bí mật: chỉ dán vào Supabase, không gửi vào nhóm chat.

---

## 1. Project Supabase (nếu chưa tạo)

1. Vào https://supabase.com, đăng nhập (GitHub hoặc Google đều được).
2. Nếu hỏi tạo **Organization**: đặt tên bất kỳ (ví dụ `ARIADNE`), gói **Free**.
3. Bấm **New project**:
   - **Name:** `ariadne`
   - **Database password:** bấm nút tạo mật khẩu ngẫu nhiên và **ghi lại cất riêng** (sau này khó xem lại; web không cần mật khẩu này, chỉ để dự phòng).
   - **Region:** chọn gần Việt Nam, ví dụ **Southeast Asia (Singapore)**.
4. Bấm **Create new project**, đợi 1 đến 2 phút đến khi project sẵn sàng.

**Kiểm tra đúng chưa:** vào được trang tổng quan của project, menu trái có các mục Table Editor, SQL Editor, Authentication, Storage.

---

## 2. Tạo bảng dữ liệu bằng SQL

Web cần các bảng (hồ sơ, di chỉ, hiện vật, ảnh, bình luận...) và các luật phân quyền. Tất cả nằm trong **một file duy nhất**: `supabase/schema.sql`.

### 2.1. Chạy SQL
1. Mở file `supabase/schema.sql` bằng VS Code hoặc Notepad. Bấm **Ctrl+A** (chọn hết) rồi **Ctrl+C** (sao chép).
2. Supabase → menu trái **SQL Editor** → bấm **New query**.
3. Bấm vào ô soạn thảo, **Ctrl+V** để dán.
4. Bấm nút **Run** (hoặc Ctrl+Enter).
5. Nếu hiện hộp cảnh báo về "destructive operations" hoặc RLS: chọn tiếp tục (Run anyway). File chủ yếu tạo mới.
6. Chờ chạy xong. Kết quả đúng là **Success. No rows returned** (hoặc tương tự).

Chạy lại nhiều lần cũng được (đã kiểm tra chạy lại không lỗi). Nếu báo **đỏ**: chụp toàn bộ dòng lỗi gửi người phụ trách, đừng sửa SQL tay.

### 2.2. Kiểm tra đúng chưa
Mở **SQL Editor → New query**, dán từng câu dưới đây rồi Run:

**a) Danh sách bảng**
```sql
select table_name from information_schema.tables
where table_schema = 'public' order by 1;
```
Phải thấy đủ: `activity_logs`, `comments`, `comments_public`, `feedback`, `likes`, `profiles`, `reports`, `settings`, `sites`, `sites_public`, `specimen_code_counters`, `specimen_images`, `specimen_revisions`, `specimens`.

**b) Mọi bảng đều bật bảo mật dòng (RLS)**
```sql
select tablename, rowsecurity from pg_tables
where schemaname = 'public' order by 1;
```
Cột `rowsecurity` của **tất cả** các bảng phải là `true`.

**c) Kho ảnh**
```sql
select id, public from storage.buckets;
```
Phải thấy `specimen-images` với `public = true`. Nếu **không thấy**: vào menu **Storage → New bucket**, tên đúng là `specimen-images`, bật **Public bucket**, tạo xong rồi chạy lại toàn bộ `schema.sql` (để gắn các chính sách).

Mục **Table Editor** cũng phải liệt kê các bảng trên ở thanh bên trái.

---

## 3. Đăng nhập bằng Email + mật khẩu

### 3.1. Bật và đặt luật mật khẩu
Menu trái **Authentication** → **Sign In / Providers** (hoặc Providers) → bấm vào dòng **Email**.

| Tùy chọn | Đặt thế nào | Giải thích |
|---|---|---|
| Enable Email provider | **Bật** | Cho phép đăng ký bằng email |
| **Minimum password length** | **8** | Web bắt tối thiểu 8 ký tự |
| **Password requirements** | Chọn mức có **chữ thường, chữ hoa và chữ số** | Web yêu cầu đúng như vậy; hai bên phải **khớp nhau** |
| **Confirm email** | **Tắt** khi đang thử nghiệm | Tắt thì đăng ký xong dùng ngay. Bật thì mỗi người phải bấm link trong email |
| Secure email change / các mục khác | Để mặc định | |

Bấm **Save**.

Ở trang **Sign In / Providers** (phần cài đặt chung, thường nằm phía trên danh sách provider):
- **Allow new users to sign up:** phải **Bật** (nếu tắt thì không ai đăng ký được).
- **Allow anonymous sign-ins:** **Tắt**.
- Các provider khác (Phone, GitHub, Facebook...): để **tắt**.

> Mật khẩu hợp lệ ví dụ để thử: `Ariadne2026` (có chữ hoa, chữ thường, số, đủ 8 ký tự). Web báo lỗi tiếng Việt nếu thiếu.

### 3.2. Gửi email: giới hạn cần biết
- Supabase gửi email xác nhận/đặt lại mật khẩu bằng dịch vụ mặc định có **giới hạn rất thấp** (số email mỗi giờ).
- Vì vậy khi thử nghiệm hoặc ngày trình bày: để **Confirm email = Tắt**. Tính năng "Quên mật khẩu" gửi email nên cũng có thể bị giới hạn: đừng bấm liên tục.
- Muốn bật xác nhận email cho nhiều người dùng thật: cần cấu hình SMTP riêng (**Project Settings → Authentication → SMTP Settings**). Chưa cần cho bản nộp.
- (Tùy chọn) **Authentication → Emails** cho phép sửa nội dung email (mặc định tiếng Anh). Muốn tiếng Việt thì sửa tiêu đề và nội dung ở các mẫu **Confirm signup** và **Reset password**, giữ nguyên biến `{{ .ConfirmationURL }}`.

### 3.3. Địa chỉ cho phép quay về web (URL Configuration)
**Authentication** → **URL Configuration**:

- **Site URL:** `http://localhost:3000`
- **Redirect URLs** (bấm Add URL, thêm từng dòng):
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/**`
  - Sau khi lên Vercel, thêm tiếp: `https://TEN-DU-AN.vercel.app/auth/callback` và `https://TEN-DU-AN.vercel.app/**` (thay bằng địa chỉ thật), và đổi **Site URL** thành địa chỉ Vercel.

Bấm **Save changes**.

Dòng `.../**` giúp link đặt lại mật khẩu (có kèm đường dẫn phụ) không bị từ chối.

### 3.4. Kiểm tra đúng chưa
Làm sau khi đã nối web ở **phần 5**: đăng ký một tài khoản ở `/auth`, rồi xem **Authentication → Users** có tài khoản đó, và **Table Editor → profiles** có một dòng tương ứng (cột `role` là `member`).

---

## 4. Đăng nhập bằng Google

Gồm 2 bên: Google (tạo "thẻ căn cước" ứng dụng) và Supabase (nhận thẻ đó). Làm đúng thứ tự.

### 4.1. Chép địa chỉ callback của Supabase
1. Supabase → **Authentication → Sign In / Providers → Google** (bấm vào dòng Google).
2. Tìm ô **Callback URL (for OAuth)**, dạng `https://xxxx.supabase.co/auth/v1/callback`.
3. Bấm biểu tượng sao chép, **dán tạm vào Notepad** để dùng ở bước 4.3. **Chưa bật** Google lúc này.

### 4.2. Tạo project và màn hình đồng ý bên Google
1. Vào https://console.cloud.google.com, đăng nhập Gmail.
2. Bấm chọn project ở thanh trên cùng → **New project** → tên `ariadne` → **Create**. Đảm bảo project này đang được chọn.
3. Menu trái → **APIs & Services** → **OAuth consent screen** (giao diện mới có thể tên **Google Auth Platform**, mục **Branding / Audience**).
4. Nếu được hỏi, chọn **Get started** và điền:
   - **App name:** `ARIADNE`
   - **User support email:** Gmail của bạn
   - **Audience / User type:** **External**
   - **Contact information:** Gmail của bạn
   - Đồng ý điều khoản, bấm **Create**.
5. **Thêm người được phép đăng nhập khi đang ở chế độ Testing:** mục **Audience** (hoặc OAuth consent screen → Test users) → **Add users** → nhập Gmail của cả nhóm và những người sẽ thử. Chế độ Testing **chỉ cho các Gmail này** đăng nhập.
   - Muốn mọi người dùng được: bấm **Publish app** (với quyền cơ bản email và hồ sơ thường không cần Google duyệt thêm). Có thể hiện thông báo "chưa xác minh" lúc đăng nhập, đó là bình thường với app học sinh.

### 4.3. Tạo OAuth client (lấy Client ID và Secret)
1. **APIs & Services → Credentials** (hoặc Google Auth Platform → **Clients**) → **Create credentials → OAuth client ID** (hoặc **Create client**).
2. **Application type:** **Web application**. **Name:** `ariadne-web`.
3. Mục **Authorized redirect URIs** → **Add URI** → **dán Callback URL của Supabase** (bước 4.1). Phải **khớp từng ký tự**, không thừa dấu cách hay dấu `/` ở cuối.
4. Mục **Authorized JavaScript origins**: **không cần** điền.
5. Bấm **Create**. Google hiện **Client ID** (dài, kết thúc bằng `.apps.googleusercontent.com`) và **Client secret**. **Chép cả hai** (Notepad tạm, nhớ xóa sau khi dán xong).

### 4.4. Dán vào Supabase
1. Supabase → **Authentication → Sign In / Providers → Google**.
2. Bật công tắc **Enable Sign in with Google**.
3. Dán **Client ID** và **Client Secret**.
4. **Skip nonce checks:** để **tắt**.
5. Bấm **Save**.

### 4.5. Địa chỉ quay về web
Đã làm ở **mục 3.3** (Site URL và Redirect URLs). Google đăng nhập xong sẽ đi qua Supabase rồi về `http://localhost:3000/auth/callback`.

### 4.6. Kiểm tra đúng chưa
Ở trang `/auth`, bấm **Tiếp tục với Google**, chọn Gmail trong danh sách Test users, cho phép. Sau đó phải về trang `/community`. Vào **Authentication → Users** thấy tài khoản với nhà cung cấp Google.

> Người đã đăng ký bằng email rồi sau đó đăng nhập Google **cùng địa chỉ email** thường được Supabase gộp thành một tài khoản. Nếu thấy hai tài khoản riêng, đó là do khác email.

---

## 5. Nối web với Supabase (file `.env.local`)

### 5.1. Lấy 2 giá trị
- Supabase: bấm nút **Connect** ở đầu trang (hoặc **Project Settings → API**).
- Chép **Project URL** và **Publishable key** (`sb_publishable_...`). Nếu thấy mục "anon key" (cũ) thì dùng được thay thế.

### 5.2. Tạo/sửa `.env.local`
Trong thư mục `bao-tang-so` tạo file tên đúng là `.env.local` (có dấu chấm đầu). Cách nhanh bằng PowerShell:
```powershell
cd C:\Users\bluef\Desktop\VT_File\Robotics\HNUE_STEM\PROJECT\bao-tang-so
notepad .env.local
```
Notepad hỏi tạo file mới thì chọn **Yes**. Dán nội dung (thay bằng giá trị của bạn):
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxxxxx
```
Quy tắc:
- Không dấu ngoặc kép, không khoảng trắng quanh dấu `=`, mỗi biến một dòng.
- **Không có dòng `DEV_FAKE_ROLE`** (dòng đó bật dữ liệu giả, sẽ đè lên Supabase thật).
- Các biến khác (Gemini, Firebase) thêm sau, xem `.env.example`.

Lưu file, rồi **dừng web (Ctrl+C) và chạy lại**:
```powershell
npm run dev
```
(Sửa `.env.local` xong bắt buộc chạy lại mới có hiệu lực.)

### 5.3. Kiểm tra đúng chưa
1. Mở http://localhost:3000/auth, đăng ký một tài khoản với mật khẩu hợp lệ (ví dụ `Ariadne2026`).
2. Supabase → **Authentication → Users**: thấy tài khoản.
3. **Table Editor → profiles**: thấy một dòng, cột `role = member`, `display_name` là tên bạn nhập.

Cả hai thấy là đã nối thành công.

---

## 6. Cấp quyền nhà khảo cổ (expert)

Người mới đăng ký luôn là **member**. Web **không có nút tự nâng quyền** (cố ý, để không ai tự nâng quyền). Chỉ cấp bằng SQL.

1. Người cần cấp quyền **đăng ký và đăng nhập ít nhất một lần**.
2. Supabase → **SQL Editor → New query**, dán (đổi email cho đúng) rồi **Run**:
   ```sql
   update public.profiles set role = 'expert'
   where id = (select id from auth.users where email = 'email-cua-ban@gmail.com');
   ```
   Kết quả đúng: **Success. 1 row affected** (hoặc tương tự). Nếu 0 dòng thì email gõ sai hoặc người đó chưa đăng ký.
3. Người đó **đăng xuất rồi đăng nhập lại**: sẽ thấy các mục Giám sát, Chụp mẫu, Kho riêng, Kiểm duyệt, Nhật ký, Cài đặt.

Xem ai đang có quyền:
```sql
select p.display_name, u.email, p.role, p.wants_expert
from public.profiles p join auth.users u on u.id = p.id
order by p.role, p.display_name;
```
Thu hồi quyền: chạy lại câu `update` ở trên với `role = 'member'`.

Tài khoản nào tick "Tôi là nhà khảo cổ" khi đăng ký cũng chỉ được **ghi nhận** (`wants_expert = true`). Danh sách này hiện ở **/lab/moderation → tab "Yêu cầu quyền"**.

---

## 7. Nhập dữ liệu đầu tiên

Database thật bắt đầu **trống**, bản đồ chưa có di chỉ nào.

1. Đăng nhập tài khoản expert, vào **/lab/settings → tab "Di chỉ"**, thêm từng hang: tên, tỉnh, vĩ độ, kinh độ (lấy trên Google Maps: bấm phải vào điểm, chép hai số). Nếu chưa rõ vị trí thì chọn "chưa rõ vị trí".
2. Thêm hiện vật: **/lab/capture** (chụp hoặc tải ảnh, AI gợi ý, lưu nháp) rồi **/lab/vault** bấm **Đăng**.
3. Vào **/community**: thấy di chỉ trên bản đồ, bấm vào thấy hiện vật.
4. Kiểm tra ảnh: Supabase → **Storage → specimen-images**: thấy thư mục theo mã người dùng chứa các ảnh đã tải.

---

## 8. Xử lý lỗi thường gặp

| Hiện tượng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| Web vẫn hiện dữ liệu giả sau khi điền khóa | Còn dòng `DEV_FAKE_ROLE` hoặc chưa chạy lại `npm run dev` | Xóa dòng đó, dừng và chạy lại |
| "Invalid API key" | Dán sai/thừa khoảng trắng khóa; hoặc dùng nhầm khóa của project khác | Chép lại khóa, kiểm tra `.env.local`, chạy lại |
| Đăng ký báo lỗi mật khẩu | Mật khẩu chưa đủ 8 ký tự hoặc thiếu chữ hoa/thường/số | Dùng ví dụ `Ariadne2026` |
| Đăng nhập báo sai dù đúng mật khẩu | Tài khoản chưa xác nhận email | Tắt **Confirm email** rồi đăng ký lại, hoặc xác nhận trong email |
| "Email rate limit exceeded" | Gửi email quá nhiều trong một giờ | Chờ khoảng một giờ; tắt Confirm email khi thử |
| Đăng nhập xong quay lại trang đăng nhập | Thiếu địa chỉ trong **Redirect URLs** hoặc Site URL sai | Làm lại mục 3.3 |
| Google: `redirect_uri_mismatch` | Callback URL dán ở Google khác Callback URL của Supabase | So từng ký tự, không thừa dấu cách hoặc `/` cuối |
| Google: "Access blocked / chưa xác minh" | Gmail chưa nằm trong **Test users** | Thêm Gmail vào Test users, hoặc **Publish app** |
| Vào `/lab` bị đưa về `/community` | Chưa cấp quyền expert, hoặc chưa đăng nhập lại | Làm mục 6, đăng xuất đăng nhập lại |
| SQL báo "already exists" | Chạy một phần file cũ trước đó | Chạy lại **toàn bộ** `schema.sql` (chạy lại được) |
| Tải ảnh lỗi "row-level security" | Chưa có kho `specimen-images` hoặc chưa chạy phần chính sách kho | Làm mục 2.2c, chạy lại `schema.sql` |
| Ghi nhật ký không thấy | Hành động mới chưa có trong danh sách cho phép của SQL | Báo người phụ trách (xem ghi chú trong `supabase/sql/20-social.sql`) |

---

## 9. An toàn và duy trì

- [ ] Chỉ có **publishable (anon) key** trong web. Không có `service_role`, `sb_secret_`, mật khẩu database.
- [ ] Mọi bảng `rowsecurity = true` (câu kiểm tra 2.2b).
- [ ] Gói Free **có thể bị tạm dừng nếu lâu không hoạt động**. Trước buổi trình bày vào dashboard kiểm tra; nếu thấy "Paused" thì bấm khôi phục (restore) trước khi cần dùng.
- [ ] Trước ngày 4/12 thử đủ các luồng: đăng ký email, đăng nhập Google, quên mật khẩu, member không vào được `/lab`, expert đăng và duyệt bài.
- [ ] Xóa tài khoản thử: **Authentication → Users → ⋯ → Delete user** (dữ liệu hồ sơ tự xóa theo).
- [ ] Khi triển khai Vercel: thêm đúng 2 biến Supabase vào **Environment Variables**, thêm địa chỉ Vercel vào **Redirect URLs** và đổi **Site URL** (xem `docs/huong-dan-cai-dat.md`, mục G).

---

## 10. Thứ tự làm tóm tắt

1. Tạo project (mục 1)
2. Chạy `schema.sql` và kiểm tra (mục 2)
3. Email: bật, mật khẩu 8 ký tự hoa-thường-số, tắt Confirm email, Redirect URLs (mục 3)
4. Chép URL + publishable key vào `.env.local`, chạy lại web, đăng ký thử (mục 5)
5. Cấp quyền expert cho mình (mục 6)
6. Thêm di chỉ và hiện vật đầu tiên (mục 7)
7. Google (mục 4), làm cuối vì cần nhiều bước nhất
