-- ARIADNE: thông tin bổ sung cho hồ sơ (đơn vị, chức vụ, lĩnh vực, nơi ở, liên kết web).
-- Chạy SAU 00-profiles.sql. Chạy lại nhiều lần được. Ảnh đại diện dùng cột avatar_url đã có sẵn
-- (ảnh được tải vào kho specimen-images, thư mục của chính người dùng, xem 30-storage.sql).
--
-- Lưu ý riêng tư: bảng profiles cho mọi người đã đăng nhập đọc (xem 00-profiles.sql), nên KHÔNG đặt số điện thoại
-- hay thông tin nhạy cảm ở đây.

alter table public.profiles add column if not exists organization text;
alter table public.profiles add column if not exists position text;
alter table public.profiles add column if not exists expertise text;
alter table public.profiles add column if not exists location text;
alter table public.profiles add column if not exists website text;

-- Giới hạn độ dài ("not valid" để không vướng dữ liệu cũ; do-block để chạy lại được).
do $$ begin
  alter table public.profiles add constraint profiles_organization_len
    check (organization is null or char_length(organization) <= 120) not valid;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.profiles add constraint profiles_position_len
    check (position is null or char_length(position) <= 120) not valid;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.profiles add constraint profiles_expertise_len
    check (expertise is null or char_length(expertise) <= 200) not valid;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.profiles add constraint profiles_location_len
    check (location is null or char_length(location) <= 120) not valid;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.profiles add constraint profiles_website_len
    check (website is null or char_length(website) <= 300) not valid;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.profiles add constraint profiles_avatar_len
    check (avatar_url is null or char_length(avatar_url) <= 500) not valid;
exception when duplicate_object then null; end $$;
