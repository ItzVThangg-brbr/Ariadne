-- ARIADNE: BẢN GỘP tất cả phần SQL (00 + 10 + 20 + 30) để dán một lần vào Supabase > SQL Editor.
-- File này được GHÉP TỰ ĐỘNG từ supabase/sql/*.sql. Sửa ở các file trong sql/ rồi ghép lại, đừng sửa tay ở đây.
-- Chạy lại nhiều lần được.

-- ============================================================
-- PHẦN 00: hồ sơ người dùng (profiles)
-- ============================================================

-- ARIADNE: bảng profiles (hồ sơ người dùng). Chạy ĐẦU TIÊN. Chạy lại nhiều lần được.
-- Chạy file này trong Supabase > SQL Editor.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  bio text,
  role text not null default 'member' check (role in ('member','expert')),
  wants_expert boolean not null default false,
  created_at timestamptz default now()
);

-- Giới hạn độ dài (display_name được sao chép sang tên tác giả, người báo cáo, nhật ký nên không được quá dài).
-- Thêm bằng do-block để chạy lại được; "not valid" để không vướng dữ liệu cũ.
do $$ begin
  alter table public.profiles add constraint profiles_display_name_len
    check (display_name is null or char_length(display_name) between 1 and 60) not valid;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.profiles add constraint profiles_bio_len
    check (bio is null or char_length(bio) <= 500) not valid;
exception when duplicate_object then null; end $$;

alter table public.profiles enable row level security;

-- TODO(nối thật): wants_expert và bio hiện lộ cho mọi người đã đăng nhập. Muốn kín hơn thì tạo view
-- public_profiles (id, display_name, avatar_url) và giới hạn select ở bảng gốc: id = auth.uid() or is_expert().
drop policy if exists "doc profile cua dang nhap" on public.profiles;
create policy "doc profile cua dang nhap" on public.profiles
  for select to authenticated using (true);

drop policy if exists "sua profile cua minh" on public.profiles;
create policy "sua profile cua minh" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

-- Tự tạo profile khi đăng ký. Tên lấy từ metadata do người đăng ký tự gửi nên phải cắt độ dài.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, wants_expert)
  values (
    new.id,
    nullif(left(btrim(coalesce(nullif(btrim(new.raw_user_meta_data->>'display_name'), ''), split_part(new.email, '@', 1))), 60), ''),
    coalesce(new.raw_user_meta_data->>'wants_expert', 'false') = 'true'
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Cấp quyền nhà khảo cổ BẰNG TAY (không có giao diện tự cấp):
-- update public.profiles set role = 'expert' where id = '<uuid-người-dùng>';

-- ============================================================
-- PHẦN 10: lõi (di chỉ, hiện vật, ảnh, lịch sử sửa)
-- ============================================================

-- ARIADNE: phần lõi (di chỉ, hiện vật, ảnh, lịch sử sửa).
-- Chạy SAU phần profiles (00-profiles.sql). Chạy lại nhiều lần được.
-- Nguyên tắc: RLS là lớp bảo vệ chính, trigger chặn các thay đổi mà RLS không diễn đạt được
-- (đổi trạng thái, đổi tác giả, tự duyệt bài...). Phía ứng dụng còn kiểm tra thêm một lớp nữa.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Hàm dùng chung
-- ---------------------------------------------------------------------------

-- Người đang đăng nhập có phải nhà khảo cổ không. security definer để đọc được profiles
-- mà không bị RLS của chính bảng đó cản (tránh đệ quy chính sách).
create or replace function public.is_expert()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'expert'
  );
$$;

revoke all on function public.is_expert() from public, anon;
grant execute on function public.is_expert() to authenticated, service_role;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Di chỉ / hang động
-- ---------------------------------------------------------------------------

create table if not exists public.sites (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null check (char_length(name) between 1 and 200),
  province text check (province is null or char_length(province) <= 100),
  description text check (description is null or char_length(description) <= 4000),
  lat double precision check (lat is null or lat between -90 and 90),
  lng double precision check (lng is null or lng between -180 and 180),
  location_known boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- chưa rõ vị trí thì không được có tọa độ; đã rõ thì phải có đủ cặp tọa độ
  constraint sites_coords_consistent check (
    (location_known and lat is not null and lng is not null)
    or (not location_known and lat is null and lng is null)
  )
);

drop trigger if exists sites_set_updated_at on public.sites;
create trigger sites_set_updated_at before update on public.sites
  for each row execute function public.set_updated_at();

alter table public.sites enable row level security;

-- Bảng gốc (có tọa độ chính xác) chỉ nhà khảo cổ đụng vào được.
drop policy if exists "sites: expert doc" on public.sites;
create policy "sites: expert doc" on public.sites
  for select to authenticated using (public.is_expert());

drop policy if exists "sites: expert them" on public.sites;
create policy "sites: expert them" on public.sites
  for insert to authenticated with check (public.is_expert());

drop policy if exists "sites: expert sua" on public.sites;
create policy "sites: expert sua" on public.sites
  for update to authenticated using (public.is_expert()) with check (public.is_expert());

drop policy if exists "sites: expert xoa" on public.sites;
create policy "sites: expert xoa" on public.sites
  for delete to authenticated using (public.is_expert());

-- ---------------------------------------------------------------------------
-- Hiện vật
-- ---------------------------------------------------------------------------

-- Bộ đếm mã kiểm kê theo năm. Bảng này không có chính sách nào: chỉ hàm security definer đụng được.
create table if not exists public.specimen_code_counters (
  year integer primary key,
  last_value integer not null default 0
);
alter table public.specimen_code_counters enable row level security;

-- Sinh mã ARI-YYYY-NNNN an toàn khi nhiều người ghi đồng thời (upsert nguyên tử trên một dòng).
create or replace function public.next_specimen_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  y integer := extract(year from (now() at time zone 'Asia/Ho_Chi_Minh'))::integer;
  n integer;
begin
  insert into public.specimen_code_counters as c (year, last_value)
  values (y, 1)
  on conflict (year) do update set last_value = c.last_value + 1
  returning c.last_value into n;
  return 'ARI-' || y::text || '-' || lpad(n::text, 4, '0');
end;
$$;

revoke all on function public.next_specimen_code() from public, anon, authenticated;

create table if not exists public.specimens (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default '',
  name text not null check (char_length(name) between 1 and 200),
  other_names text check (other_names is null or char_length(other_names) <= 300),
  category text check (category is null or char_length(category) <= 100),
  material text check (material is null or char_length(material) <= 100),
  period text check (period is null or char_length(period) <= 100),
  age_estimate text check (age_estimate is null or char_length(age_estimate) <= 200),
  site_id uuid references public.sites(id) on delete set null,
  location_note text check (location_note is null or char_length(location_note) <= 500),
  dimensions jsonb not null default '{}'::jsonb,
  condition text check (condition is null or char_length(condition) <= 100),
  decoration text check (decoration is null or char_length(decoration) <= 2000),
  function_desc text check (function_desc is null or char_length(function_desc) <= 2000),
  provenance text check (provenance is null or char_length(provenance) <= 4000),
  description text check (description is null or char_length(description) <= 4000),
  temperature numeric check (temperature is null or temperature between -50 and 100),
  humidity numeric check (humidity is null or humidity between 0 and 100),
  ai jsonb check (ai is null or pg_column_size(ai) < 20000),
  status text not null default 'draft' check (status in ('draft','pending','approved','rejected')),
  rejected_reason text check (rejected_reason is null or char_length(rejected_reason) <= 1000),
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null default 'Ẩn danh',
  -- tên không dấu đã chuẩn hóa để tìm kiếm (ứng dụng cập nhật mỗi lần ghi)
  search_text text not null default '',
  like_count integer not null default 0,
  comment_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  -- bài đã duyệt thì phải có ngày đăng
  constraint specimens_published_consistent check (status <> 'approved' or published_at is not null)
);

create index if not exists specimens_published_idx
  on public.specimens (published_at desc, id desc) where status = 'approved';
create index if not exists specimens_author_idx on public.specimens (author_id, updated_at desc);
create index if not exists specimens_status_idx on public.specimens (status);
create index if not exists specimens_site_idx on public.specimens (site_id);

-- Ràng buộc bổ sung (thêm bằng do-block để chạy lại được trên CSDL đã có bảng; "not valid" để không
-- vướng dữ liệu cũ, dòng mới và dòng được sửa vẫn bị kiểm).
do $$ begin
  alter table public.specimens add constraint specimens_dimensions_shape
    check (jsonb_typeof(dimensions) = 'object' and pg_column_size(dimensions) < 2000) not valid;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.specimens add constraint specimens_ai_shape
    check (ai is null or jsonb_typeof(ai) = 'object') not valid;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.specimens add constraint specimens_search_text_len
    check (char_length(search_text) <= 8000) not valid;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.specimens add constraint specimens_author_name_len
    check (char_length(author_name) <= 60) not valid;
exception when duplicate_object then null; end $$;

-- Trigger bắt buộc luật nghiệp vụ. Lưu ý:
--  * auth.uid() là null khi chạy từ SQL Editor / service role: cho qua (người quản trị CSDL).
--  * pg_trigger_depth() > 1 nghĩa là bản ghi bị sửa bởi trigger khác (đếm like/bình luận,
--    ON DELETE SET NULL khi xóa tài khoản): các thao tác đó do hệ thống làm, cho qua.
create or replace function public.enforce_specimen_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  expert boolean;
  prof_name text;
begin
  -- cập nhật lồng nhau do trigger khác: giữ nguyên updated_at, không kiểm tra thêm.
  -- Ngoại lệ: trigger của specimen_images đặt cờ ariadne.touch để báo "ảnh vừa đổi", khi đó updated_at
  -- được đẩy lên (nhờ vậy nhà khảo cổ biết bài đã đổi sau khi mình mở ra duyệt).
  if tg_op = 'UPDATE' and pg_trigger_depth() > 1 then
    if coalesce(current_setting('ariadne.touch', true), '') = '1' then
      new.updated_at := now();
    else
      new.updated_at := old.updated_at;
    end if;
    return new;
  end if;

  -- người quản trị CSDL (không có phiên đăng nhập)
  if uid is null then
    if tg_op = 'INSERT' then
      if new.code is null or new.code = '' then
        new.code := public.next_specimen_code();
      end if;
      if new.status = 'approved' and new.published_at is null then
        new.published_at := now();
      end if;
    end if;
    return new;
  end if;

  expert := public.is_expert();

  -- Cờ "nhà khảo cổ đã xác nhận" trong cột ai chỉ nhà khảo cổ được bật. Người thường: ép về false khi tạo,
  -- giữ nguyên giá trị cũ khi sửa (jsonb_set chỉ chạy khi ai là object, đã có check ở bảng).
  if not expert and new.ai is not null and jsonb_typeof(new.ai) = 'object' then
    if tg_op = 'INSERT' then
      new.ai := jsonb_set(new.ai, '{verified}', 'false'::jsonb);
    else
      new.ai := jsonb_set(new.ai, '{verified}', coalesce(old.ai -> 'verified', 'false'::jsonb));
    end if;
  end if;

  if tg_op = 'INSERT' then
    if new.author_id is distinct from uid then
      raise exception 'Bạn chỉ được tạo hiện vật dưới tên của mình.';
    end if;
    if new.status not in ('draft', 'pending') and not (expert and new.status = 'approved') then
      raise exception 'Chỉ nhà khảo cổ mới được đăng trực tiếp hiện vật.';
    end if;

    new.code := public.next_specimen_code();
    -- tên tác giả lấy từ hồ sơ, không tin giá trị client gửi lên (nếu hồ sơ có tên)
    select nullif(btrim(p.display_name), '') into prof_name from public.profiles p where p.id = uid;
    new.author_name := left(coalesce(prof_name, nullif(btrim(new.author_name), ''), 'Ẩn danh'), 60);
    new.rejected_reason := null;
    new.like_count := 0;
    new.comment_count := 0;
    new.created_at := now();
    new.updated_at := now();
    new.published_at := case when new.status = 'approved' then now() else null end;
    return new;
  end if;

  -- ---- UPDATE do người dùng thật ----
  if new.author_id is distinct from old.author_id then
    raise exception 'Không được đổi tác giả của hiện vật.';
  end if;
  if new.code is distinct from old.code then
    raise exception 'Không được sửa mã kiểm kê.';
  end if;
  if new.like_count is distinct from old.like_count or new.comment_count is distinct from old.comment_count then
    raise exception 'Không được sửa số lượt thích hoặc bình luận.';
  end if;
  new.author_name := old.author_name;
  new.created_at := old.created_at;
  new.updated_at := now();

  if new.status = old.status then
    -- sửa nội dung, giữ nguyên trạng thái
    if not expert then
      if old.author_id is distinct from uid then
        raise exception 'Bạn không có quyền sửa hiện vật này.';
      end if;
      if old.status = 'approved' then
        raise exception 'Bài đã đăng chỉ nhà khảo cổ được sửa.';
      end if;
    end if;
    new.published_at := old.published_at;
    new.rejected_reason := old.rejected_reason;
    return new;
  end if;

  -- đổi trạng thái
  if old.status in ('draft', 'rejected') and new.status = 'pending' then
    if old.author_id is distinct from uid then
      raise exception 'Chỉ tác giả mới được gửi duyệt hiện vật.';
    end if;
    new.rejected_reason := null;
    new.published_at := null;
  elsif old.status in ('draft', 'rejected') and new.status = 'approved' then
    if not expert or old.author_id is distinct from uid then
      raise exception 'Chỉ nhà khảo cổ mới được đăng bài của chính mình.';
    end if;
    new.rejected_reason := null;
    new.published_at := now();
  elsif old.status = 'pending' and new.status = 'approved' then
    if not expert then
      raise exception 'Chỉ nhà khảo cổ mới được duyệt bài.';
    end if;
    new.rejected_reason := null;
    new.published_at := now();
  elsif old.status = 'pending' and new.status = 'rejected' then
    if not expert then
      raise exception 'Chỉ nhà khảo cổ mới được từ chối bài.';
    end if;
    if nullif(btrim(coalesce(new.rejected_reason, '')), '') is null then
      raise exception 'Cần ghi lý do khi từ chối.';
    end if;
    new.published_at := null;
  elsif old.status = 'approved' and new.status = 'draft' then
    if not expert then
      raise exception 'Chỉ nhà khảo cổ mới được gỡ bài.';
    end if;
    new.rejected_reason := null;
    new.published_at := null;
  else
    raise exception 'Không thể chuyển trạng thái từ % sang %.', old.status, new.status;
  end if;

  return new;
end;
$$;

drop trigger if exists specimens_enforce_rules on public.specimens;
create trigger specimens_enforce_rules
  before insert or update on public.specimens
  for each row execute function public.enforce_specimen_rules();

alter table public.specimens enable row level security;

drop policy if exists "specimens: doc" on public.specimens;
create policy "specimens: doc" on public.specimens
  for select to authenticated
  using (status = 'approved' or author_id = auth.uid() or public.is_expert());

drop policy if exists "specimens: them" on public.specimens;
create policy "specimens: them" on public.specimens
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and (status in ('draft', 'pending') or (status = 'approved' and public.is_expert()))
  );

drop policy if exists "specimens: sua" on public.specimens;
create policy "specimens: sua" on public.specimens
  for update to authenticated
  using (
    public.is_expert()
    or (author_id = auth.uid() and status in ('draft', 'pending', 'rejected'))
  )
  with check (
    public.is_expert()
    or (author_id = auth.uid() and status in ('draft', 'pending', 'rejected'))
  );

drop policy if exists "specimens: xoa" on public.specimens;
create policy "specimens: xoa" on public.specimens
  for delete to authenticated
  using (
    public.is_expert()
    or (author_id = auth.uid() and status in ('draft', 'rejected'))
  );

-- View di chỉ công khai: tọa độ làm tròn 1 chữ số thập phân (~11 km), chưa rõ vị trí thì null.
-- View chạy bằng quyền chủ sở hữu (bỏ qua RLS của bảng sites) có chủ ý, vì chỉ trả cột đã làm sạch.
-- specimen_count chỉ đếm hiện vật đã duyệt.
create or replace view public.sites_public as
select
  s.id,
  s.slug,
  s.name,
  s.province,
  s.description,
  case when s.location_known then round(s.lat::numeric, 1)::double precision end as lat,
  case when s.location_known then round(s.lng::numeric, 1)::double precision end as lng,
  s.location_known,
  (select count(*) from public.specimens sp where sp.site_id = s.id and sp.status = 'approved')::integer
    as specimen_count
from public.sites s;

-- QUAN TRỌNG: Supabase mặc định cấp ALL trên đối tượng mới cho anon/authenticated/service_role, và view đơn giản
-- cho phép INSERT/UPDATE/DELETE xuyên qua view (bỏ qua RLS bảng gốc). Nên phải gỡ hết quyền rồi chỉ cấp SELECT.
-- Khách (anon) không được đọc: toàn bộ ứng dụng yêu cầu đăng nhập.
-- (Cố ý không dùng "alter default privileges ... revoke" cho cả schema: nó sẽ làm các bảng tạo sau đó mất
-- quyền cơ bản mà RLS cần.)
revoke all on public.sites_public from public, anon, authenticated, service_role;
grant select on public.sites_public to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Ảnh hiện vật
-- ---------------------------------------------------------------------------

create table if not exists public.specimen_images (
  id uuid primary key default gen_random_uuid(),
  specimen_id uuid not null references public.specimens(id) on delete cascade,
  -- đường dẫn trong bucket specimen-images, dạng <uid>/<tên-file>
  path text not null check (char_length(path) between 3 and 300 and path not like '%..%'),
  url text not null check (char_length(url) <= 2000),
  alt text check (alt is null or char_length(alt) <= 300),
  position integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists specimen_images_specimen_idx on public.specimen_images (specimen_id, position);
-- mỗi hiện vật chỉ có tối đa một ảnh chính
create unique index if not exists specimen_images_one_primary
  on public.specimen_images (specimen_id) where is_primary;

-- Tối đa 8 ảnh mỗi hiện vật.
create or replace function public.enforce_image_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.specimen_images where specimen_id = new.specimen_id) >= 8 then
    raise exception 'Mỗi hiện vật tối đa 8 ảnh.';
  end if;
  return new;
end;
$$;

drop trigger if exists specimen_images_limit on public.specimen_images;
create trigger specimen_images_limit before insert on public.specimen_images
  for each row execute function public.enforce_image_limit();

-- Không tin url/path do client gửi:
--  * url luôn được tính lại từ path (dạng tương đối, ứng dụng ghép với địa chỉ Supabase khi đọc),
--    nên không thể chèn ảnh ngoài hay ảnh theo dõi;
--  * người dùng thật không được đổi path hoặc chuyển ảnh sang hiện vật khác (tránh trỏ vào file của người khác).
create or replace function public.specimen_images_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and auth.uid() is not null
     and (new.path is distinct from old.path or new.specimen_id is distinct from old.specimen_id) then
    raise exception 'Không được đổi đường dẫn hoặc hiện vật của ảnh.';
  end if;
  new.url := '/storage/v1/object/public/specimen-images/' || new.path;
  return new;
end;
$$;

drop trigger if exists specimen_images_guard on public.specimen_images;
create trigger specimen_images_guard before insert or update on public.specimen_images
  for each row execute function public.specimen_images_guard();

-- Dòng cũ lưu URL tuyệt đối: đưa về dạng tương đối (chạy bằng quyền quản trị nên không vướng trigger).
update public.specimen_images
  set url = '/storage/v1/object/public/specimen-images/' || path
  where url <> '/storage/v1/object/public/specimen-images/' || path;

-- Khi ảnh đổi thì đẩy updated_at của hiện vật lên (xem ghi chú ở enforce_specimen_rules), để nhà khảo cổ
-- phát hiện bài đã đổi trước khi bấm Duyệt.
create or replace function public.touch_specimen_on_image_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := coalesce(new.specimen_id, old.specimen_id);
begin
  perform set_config('ariadne.touch', '1', true);
  update public.specimens set updated_at = now() where id = sid;
  perform set_config('ariadne.touch', '', true);
  return null;
end;
$$;

drop trigger if exists specimen_images_touch on public.specimen_images;
create trigger specimen_images_touch after insert or update or delete on public.specimen_images
  for each row execute function public.touch_specimen_on_image_change();

-- Đặt ảnh chính nguyên tử (một giao dịch): bỏ cờ cũ rồi đặt cờ mới. security invoker nên RLS vẫn áp.
create or replace function public.set_primary_image(p_specimen_id uuid, p_image_id uuid)
returns void
language plpgsql
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.specimen_images where id = p_image_id and specimen_id = p_specimen_id
  ) then
    raise exception 'Không tìm thấy ảnh.';
  end if;
  update public.specimen_images set is_primary = false
    where specimen_id = p_specimen_id and is_primary and id <> p_image_id;
  update public.specimen_images set is_primary = true
    where id = p_image_id and specimen_id = p_specimen_id and not is_primary;
end;
$$;

revoke all on function public.set_primary_image(uuid, uuid) from public, anon;
grant execute on function public.set_primary_image(uuid, uuid) to authenticated, service_role;

alter table public.specimen_images enable row level security;

-- Thấy ảnh khi thấy được hiện vật (truy vấn con tự áp RLS của specimens).
drop policy if exists "specimen_images: doc" on public.specimen_images;
create policy "specimen_images: doc" on public.specimen_images
  for select to authenticated
  using (exists (select 1 from public.specimens s where s.id = specimen_id));

-- Ghi ảnh: nhà khảo cổ, hoặc tác giả khi bài chưa đăng. Đường dẫn phải nằm trong thư mục của người ghi.
drop policy if exists "specimen_images: them" on public.specimen_images;
create policy "specimen_images: them" on public.specimen_images
  for insert to authenticated
  with check (
    path like (auth.uid()::text || '/%')
    and exists (
      select 1 from public.specimens s
      where s.id = specimen_id
        and (public.is_expert() or (s.author_id = auth.uid() and s.status in ('draft', 'pending', 'rejected')))
    )
  );

drop policy if exists "specimen_images: sua" on public.specimen_images;
create policy "specimen_images: sua" on public.specimen_images
  for update to authenticated
  using (
    exists (
      select 1 from public.specimens s
      where s.id = specimen_id
        and (public.is_expert() or (s.author_id = auth.uid() and s.status in ('draft', 'pending', 'rejected')))
    )
  )
  with check (
    exists (
      select 1 from public.specimens s
      where s.id = specimen_id
        and (public.is_expert() or (s.author_id = auth.uid() and s.status in ('draft', 'pending', 'rejected')))
    )
  );

drop policy if exists "specimen_images: xoa" on public.specimen_images;
create policy "specimen_images: xoa" on public.specimen_images
  for delete to authenticated
  using (
    exists (
      select 1 from public.specimens s
      where s.id = specimen_id
        and (public.is_expert() or (s.author_id = auth.uid() and s.status in ('draft', 'pending', 'rejected')))
    )
  );

-- ---------------------------------------------------------------------------
-- Lịch sử sửa
-- ---------------------------------------------------------------------------

create table if not exists public.specimen_revisions (
  id uuid primary key default gen_random_uuid(),
  specimen_id uuid not null references public.specimens(id) on delete cascade,
  editor_id uuid references public.profiles(id) on delete set null,
  editor_name text not null default 'Ẩn danh',
  summary text not null check (char_length(summary) <= 1000),
  created_at timestamptz not null default now()
);

create index if not exists specimen_revisions_specimen_idx
  on public.specimen_revisions (specimen_id, created_at desc);

alter table public.specimen_revisions enable row level security;

-- Xem lịch sử: nhà khảo cổ hoặc tác giả của hiện vật.
drop policy if exists "specimen_revisions: doc" on public.specimen_revisions;
create policy "specimen_revisions: doc" on public.specimen_revisions
  for select to authenticated
  using (
    public.is_expert()
    or exists (
      select 1 from public.specimens s where s.id = specimen_id and s.author_id = auth.uid()
    )
  );

-- Tên người sửa lấy từ hồ sơ (không tin giá trị client gửi), thời gian do máy chủ đặt.
create or replace function public.fill_revision_editor()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    new.editor_name := coalesce(
      (select nullif(btrim(p.display_name), '') from public.profiles p where p.id = auth.uid()),
      'Ẩn danh'
    );
    new.created_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists specimen_revisions_fill_editor on public.specimen_revisions;
create trigger specimen_revisions_fill_editor before insert on public.specimen_revisions
  for each row execute function public.fill_revision_editor();

-- Ghi lịch sử: người sửa là chính mình và có quyền với hiện vật. Không cho sửa/xóa dòng lịch sử.
drop policy if exists "specimen_revisions: them" on public.specimen_revisions;
create policy "specimen_revisions: them" on public.specimen_revisions
  for insert to authenticated
  with check (
    editor_id = auth.uid()
    and (
      public.is_expert()
      or exists (
        select 1 from public.specimens s where s.id = specimen_id and s.author_id = auth.uid()
      )
    )
  );

-- ============================================================
-- PHẦN 20: tương tác (thích, bình luận, báo cáo, góp ý, nhật ký, cài đặt)
-- ============================================================

-- ARIADNE: phần xã hội (bình luận, lượt thích, báo cáo, góp ý, nhật ký, cài đặt).
-- Chạy SAU 10-core.sql. Chạy lại nhiều lần được.

-- ---------------------------------------------------------------------------
-- Bình luận
-- ---------------------------------------------------------------------------

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  specimen_id uuid not null references public.specimens(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null default 'Ẩn danh',
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  edited_at timestamptz
);

create index if not exists comments_specimen_idx on public.comments (specimen_id, created_at);
create index if not exists comments_author_idx on public.comments (author_id);

-- Trigger bảo vệ bình luận: tên tác giả lấy từ hồ sơ, người thường chỉ sửa được nội dung của mình,
-- chỉ nhà khảo cổ đổi được cờ hidden. pg_trigger_depth() > 1 là thao tác hệ thống (xóa tài khoản...).
create or replace function public.enforce_comment_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  prof_name text;
begin
  if uid is null or pg_trigger_depth() > 1 then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.author_id is distinct from uid then
      raise exception 'Bạn chỉ được bình luận dưới tên của mình.';
    end if;
    -- chống spam: tối đa 30 bình luận mỗi giờ cho mỗi người
    if (select count(*) from public.comments c
          where c.author_id = uid and c.created_at > now() - interval '1 hour') >= 30 then
      raise exception 'Bạn bình luận quá nhanh, hãy thử lại sau ít phút.';
    end if;
    select nullif(btrim(p.display_name), '') into prof_name from public.profiles p where p.id = uid;
    new.author_name := left(coalesce(prof_name, nullif(btrim(new.author_name), ''), 'Ẩn danh'), 60);
    new.body := btrim(new.body);
    new.hidden := false;
    new.edited_at := null;
    new.created_at := now();
    return new;
  end if;

  -- UPDATE
  new.specimen_id := old.specimen_id;
  new.author_id := old.author_id;
  new.author_name := old.author_name;
  new.created_at := old.created_at;

  if new.body is distinct from old.body then
    if old.author_id is distinct from uid then
      raise exception 'Bạn chỉ sửa được bình luận của mình.';
    end if;
    if old.hidden then
      raise exception 'Bình luận đã bị ẩn, không thể sửa.';
    end if;
    new.body := btrim(new.body);
    new.edited_at := now();
  else
    new.edited_at := old.edited_at;
  end if;

  if new.hidden is distinct from old.hidden and not public.is_expert() then
    raise exception 'Chỉ nhà khảo cổ mới được ẩn hoặc hiện bình luận.';
  end if;

  return new;
end;
$$;

drop trigger if exists comments_enforce_rules on public.comments;
create trigger comments_enforce_rules
  before insert or update on public.comments
  for each row execute function public.enforce_comment_rules();

alter table public.comments enable row level security;

-- Bảng gốc: tác giả đọc bình luận không bị ẩn của mình, nhà khảo cổ đọc tất cả.
-- Mọi người khác đọc qua view comments_public (che nội dung bình luận bị ẩn).
drop policy if exists "comments: doc" on public.comments;
create policy "comments: doc" on public.comments
  for select to authenticated
  using (public.is_expert() or (author_id = auth.uid() and not hidden));

-- Chỉ bình luận trên hiện vật xem được (truy vấn con tự áp RLS của specimens).
drop policy if exists "comments: them" on public.comments;
create policy "comments: them" on public.comments
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (select 1 from public.specimens s where s.id = specimen_id)
  );

drop policy if exists "comments: sua" on public.comments;
create policy "comments: sua" on public.comments
  for update to authenticated
  using (author_id = auth.uid() or public.is_expert())
  with check (author_id = auth.uid() or public.is_expert());

drop policy if exists "comments: xoa" on public.comments;
create policy "comments: xoa" on public.comments
  for delete to authenticated
  using (author_id = auth.uid() or public.is_expert());

-- View che nội dung bình luận bị ẩn với người không phải nhà khảo cổ. View chạy bằng quyền chủ sở hữu,
-- nên tự lặp lại điều kiện nhìn thấy hiện vật (đã duyệt, hoặc là tác giả, hoặc nhà khảo cổ).
create or replace view public.comments_public as
select
  c.id,
  c.specimen_id,
  c.author_id,
  c.author_name,
  case
    when c.hidden and not public.is_expert()
      then 'Bình luận đã bị ẩn vì vi phạm quy tắc cộng đồng.'
    else c.body
  end as body,
  c.hidden,
  c.created_at,
  c.edited_at
from public.comments c
where exists (
  select 1 from public.specimens s
  where s.id = c.specimen_id
    and (s.status = 'approved' or s.author_id = auth.uid() or public.is_expert())
);

-- Gỡ HẾT quyền (kể cả quyền ghi mà Supabase cấp mặc định cho anon/authenticated/service_role, nếu không
-- thì DELETE/UPDATE xuyên qua view sẽ bỏ qua RLS của bảng comments), rồi chỉ cấp SELECT.
revoke all on public.comments_public from public, anon, authenticated, service_role;
grant select on public.comments_public to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Lượt thích
-- ---------------------------------------------------------------------------

create table if not exists public.likes (
  specimen_id uuid not null references public.specimens(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (specimen_id, user_id)
);

create index if not exists likes_user_idx on public.likes (user_id);

alter table public.likes enable row level security;

drop policy if exists "likes: doc cua minh" on public.likes;
create policy "likes: doc cua minh" on public.likes
  for select to authenticated using (user_id = auth.uid());

-- Chỉ thích được hiện vật đã đăng.
drop policy if exists "likes: them" on public.likes;
create policy "likes: them" on public.likes
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.specimens s where s.id = specimen_id and s.status = 'approved')
  );

drop policy if exists "likes: xoa" on public.likes;
create policy "likes: xoa" on public.likes
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Đếm like / bình luận (tính lại từ bảng gốc nên luôn đúng)
-- ---------------------------------------------------------------------------

create or replace function public.refresh_like_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := coalesce(new.specimen_id, old.specimen_id);
begin
  update public.specimens
    set like_count = (select count(*) from public.likes where specimen_id = sid)
    where id = sid;
  return null;
end;
$$;

drop trigger if exists likes_refresh_count on public.likes;
create trigger likes_refresh_count after insert or delete on public.likes
  for each row execute function public.refresh_like_count();

create or replace function public.refresh_comment_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := coalesce(new.specimen_id, old.specimen_id);
begin
  update public.specimens
    set comment_count = (select count(*) from public.comments where specimen_id = sid)
    where id = sid;
  return null;
end;
$$;

drop trigger if exists comments_refresh_count on public.comments;
create trigger comments_refresh_count after insert or delete on public.comments
  for each row execute function public.refresh_comment_count();

-- ---------------------------------------------------------------------------
-- Báo cáo vi phạm
-- ---------------------------------------------------------------------------

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('specimen', 'comment')),
  target_id uuid not null,
  reason text not null check (char_length(btrim(reason)) between 1 and 200),
  note text check (note is null or char_length(note) <= 1000),
  reporter_id uuid references public.profiles(id) on delete set null,
  reporter_name text not null default 'Ẩn danh',
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists reports_status_idx on public.reports (status, created_at desc);
-- chặn báo cáo trùng: cùng người, cùng đối tượng, đang mở
create unique index if not exists reports_one_open_per_reporter
  on public.reports (reporter_id, target_type, target_id) where status = 'open';

create or replace function public.enforce_report_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  prof_name text;
begin
  if uid is null or pg_trigger_depth() > 1 then
    return new;
  end if;
  if tg_op = 'INSERT' then
    -- đối tượng bị báo cáo phải có thật
    if new.target_type = 'specimen' and not exists (select 1 from public.specimens where id = new.target_id) then
      raise exception 'Không tìm thấy hiện vật cần báo cáo.';
    elsif new.target_type = 'comment' and not exists (select 1 from public.comments where id = new.target_id) then
      raise exception 'Không tìm thấy bình luận cần báo cáo.';
    end if;
    -- chống làm ngập hàng đợi kiểm duyệt: tối đa 20 báo cáo đang mở cho mỗi người
    if (select count(*) from public.reports r where r.reporter_id = uid and r.status = 'open') >= 20 then
      raise exception 'Bạn đang có quá nhiều báo cáo chờ xử lý.';
    end if;
    select nullif(btrim(p.display_name), '') into prof_name from public.profiles p where p.id = uid;
    new.reporter_name := left(coalesce(prof_name, 'Ẩn danh'), 60);
    new.status := 'open';
    new.resolved_by := null;
    new.resolved_at := null;
    new.created_at := now();
  else
    -- chỉ được đổi trạng thái xử lý, các cột khác giữ nguyên
    new.target_type := old.target_type;
    new.target_id := old.target_id;
    new.reason := old.reason;
    new.note := old.note;
    new.reporter_id := old.reporter_id;
    new.reporter_name := old.reporter_name;
    new.created_at := old.created_at;
    if new.status is distinct from old.status then
      new.resolved_by := uid;
      new.resolved_at := now();
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists reports_enforce_rules on public.reports;
create trigger reports_enforce_rules
  before insert or update on public.reports
  for each row execute function public.enforce_report_rules();

alter table public.reports enable row level security;

drop policy if exists "reports: them" on public.reports;
create policy "reports: them" on public.reports
  for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'open');

drop policy if exists "reports: expert doc" on public.reports;
create policy "reports: expert doc" on public.reports
  for select to authenticated using (public.is_expert());

drop policy if exists "reports: expert sua" on public.reports;
create policy "reports: expert sua" on public.reports
  for update to authenticated using (public.is_expert()) with check (public.is_expert());

-- ---------------------------------------------------------------------------
-- Góp ý (khách cũng gửi được)
-- ---------------------------------------------------------------------------

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  name text check (name is null or char_length(name) <= 100),
  email text check (email is null or char_length(email) <= 200),
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists feedback_created_idx on public.feedback (created_at desc, id desc);

alter table public.feedback enable row level security;

drop policy if exists "feedback: gui" on public.feedback;
create policy "feedback: gui" on public.feedback
  for insert to anon, authenticated
  with check (
    char_length(btrim(message)) between 1 and 2000
    and (name is null or char_length(name) <= 100)
    and (email is null or char_length(email) <= 200)
  );

do $$ begin
  alter table public.feedback add constraint feedback_email_format
    check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$') not valid;
exception when duplicate_object then null; end $$;

-- Khách gửi bằng khóa anon công khai nên không định danh được từng người. Dùng trần toàn hệ thống để chống
-- làm ngập: tối đa 20 góp ý mỗi phút, 300 mỗi giờ.
-- TODO(nối thật): nếu bị spam thật, thêm Cloudflare Turnstile hoặc giới hạn theo IP ở Server Action.
create or replace function public.throttle_feedback()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- không bỏ qua khi auth.uid() null: khách (anon) chính là đối tượng cần chặn
  if (select count(*) from public.feedback where created_at > now() - interval '1 minute') >= 20
     or (select count(*) from public.feedback where created_at > now() - interval '1 hour') >= 300 then
    raise exception 'Hệ thống đang nhận quá nhiều góp ý, hãy thử lại sau ít phút.';
  end if;
  return new;
end;
$$;

drop trigger if exists feedback_throttle on public.feedback;
create trigger feedback_throttle before insert on public.feedback
  for each row execute function public.throttle_feedback();

drop policy if exists "feedback: expert doc" on public.feedback;
create policy "feedback: expert doc" on public.feedback
  for select to authenticated using (public.is_expert());

-- ---------------------------------------------------------------------------
-- Nhật ký hoạt động
-- ---------------------------------------------------------------------------

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text,
  action text not null check (char_length(action) between 1 and 100),
  target_type text check (target_type is null or char_length(target_type) <= 50),
  target_id text check (target_id is null or char_length(target_id) <= 100),
  meta jsonb not null default '{}'::jsonb check (pg_column_size(meta) < 8000),
  created_at timestamptz not null default now()
);

create index if not exists activity_logs_created_idx on public.activity_logs (created_at desc, id desc);
create index if not exists activity_logs_action_idx on public.activity_logs (action, created_at desc);
create index if not exists activity_logs_actor_idx on public.activity_logs (actor_id, action, created_at desc);

-- Tên người thực hiện lấy từ hồ sơ để không bị giả mạo.
create or replace function public.fill_log_actor()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- tên luôn lấy từ hồ sơ; không có người thực hiện thì không có tên (không cho tự khai tên)
  if new.actor_id is not null then
    select left(p.display_name, 60) into new.actor_name from public.profiles p where p.id = new.actor_id;
  else
    new.actor_name := null;
  end if;
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists activity_logs_fill_actor on public.activity_logs;
create trigger activity_logs_fill_actor before insert on public.activity_logs
  for each row execute function public.fill_log_actor();

alter table public.activity_logs enable row level security;

-- Ghi trực tiếp: phải đúng là mình, và hành động nằm trong danh sách cho phép (khớp LOG_ACTION_LABELS ở
-- lib/taxonomy.ts). "chat.message" cố ý KHÔNG có ở đây: chỉ hàm reserve_chat_quota (security definer) được ghi,
-- để người dùng không tự làm đầy hạn mức hay giả lượt dùng. Thêm hành động mới thì thêm vào danh sách này.
drop policy if exists "activity_logs: ghi" on public.activity_logs;
create policy "activity_logs: ghi" on public.activity_logs
  for insert to authenticated
  with check (
    actor_id = auth.uid()
    and action in (
      'auth.login', 'specimen.create', 'specimen.update', 'specimen.submit', 'specimen.publish',
      'specimen.unpublish', 'specimen.approve', 'specimen.reject', 'specimen.delete',
      'comment.create', 'comment.edit', 'comment.delete', 'comment.hide',
      'report.create', 'report.resolve', 'ai.analyze', 'sensor.alert', 'camera.status',
      'settings.update', 'site.save', 'profile.update', 'account.delete'
    )
  );

do $$ begin
  alter table public.activity_logs add constraint activity_logs_actor_name_len
    check (actor_name is null or char_length(actor_name) <= 60) not valid;
exception when duplicate_object then null; end $$;

drop policy if exists "activity_logs: expert doc" on public.activity_logs;
create policy "activity_logs: expert doc" on public.activity_logs
  for select to authenticated using (public.is_expert());

-- Đếm số lần người đang đăng nhập đã làm một hành động trong ngày (giờ Việt Nam).
-- Dùng cho hạn mức chatbot: thành viên không đọc được bảng nhật ký nên cần hàm này.
create or replace function public.count_my_actions_today(p_action text)
returns integer
language sql
security definer
stable
set search_path = public
as $$
  select count(*)::integer
  from public.activity_logs l
  where l.actor_id = auth.uid()
    and l.action = p_action
    and l.created_at >= (date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh');
$$;

revoke all on function public.count_my_actions_today(text) from public, anon;
grant execute on function public.count_my_actions_today(text) to authenticated, service_role;

-- Giữ chỗ một lượt chatbot NGUYÊN TỬ: khóa theo người dùng, đếm và ghi nhật ký trong cùng giao dịch,
-- nên gọi song song không vượt được hạn mức. Có thêm trần toàn hệ thống và giới hạn theo phút.
-- Trả về jsonb: { ok, reason ('user' | 'global' | 'rate'), used, id }.
create or replace function public.reserve_chat_quota(
  p_limit integer,
  p_global_limit integer,
  p_per_minute integer,
  p_target_id text,
  p_mock boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_start timestamptz := (date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh');
  v_used integer;
  v_global integer;
  v_recent integer;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Cần đăng nhập';
  end if;

  perform pg_advisory_xact_lock(hashtext('chat.message:' || v_uid::text));

  select count(*)::integer into v_used
  from public.activity_logs
  where actor_id = v_uid and action = 'chat.message' and created_at >= v_start;
  if v_used >= p_limit then
    return jsonb_build_object('ok', false, 'reason', 'user', 'used', v_used);
  end if;

  select count(*)::integer into v_recent
  from public.activity_logs
  where actor_id = v_uid and action = 'chat.message' and created_at >= now() - interval '1 minute';
  if v_recent >= p_per_minute then
    return jsonb_build_object('ok', false, 'reason', 'rate', 'used', v_used);
  end if;

  -- Trần toàn hệ thống (gần đúng, không khóa toàn cục để khỏi nghẽn).
  select count(*)::integer into v_global
  from public.activity_logs
  where action = 'chat.message' and created_at >= v_start;
  if v_global >= p_global_limit then
    return jsonb_build_object('ok', false, 'reason', 'global', 'used', v_used);
  end if;

  insert into public.activity_logs (actor_id, action, target_type, target_id, meta)
  values (v_uid, 'chat.message', 'specimen', left(p_target_id, 100), jsonb_build_object('mock', p_mock))
  returning id into v_id;

  return jsonb_build_object('ok', true, 'used', v_used + 1, 'id', v_id);
end;
$$;

revoke all on function public.reserve_chat_quota(integer, integer, integer, text, boolean) from public, anon;
grant execute on function public.reserve_chat_quota(integer, integer, integer, text, boolean) to authenticated, service_role;

-- Hoàn lại lượt đã giữ khi Gemini lỗi (chỉ xóa dòng của chính mình, trong vòng 5 phút).
create or replace function public.release_chat_quota(p_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.activity_logs
  where id = p_id and actor_id = auth.uid() and action = 'chat.message'
    and created_at >= now() - interval '5 minutes';
$$;

revoke all on function public.release_chat_quota(uuid) from public, anon;
grant execute on function public.release_chat_quota(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Cài đặt (một dòng duy nhất, id = 1)
-- ---------------------------------------------------------------------------

create table if not exists public.settings (
  id integer primary key default 1 check (id = 1),
  humidity_min numeric not null default 40,
  humidity_max numeric not null default 70,
  temp_min numeric not null default 15,
  temp_max numeric not null default 30,
  stale_seconds integer not null default 15 check (stale_seconds between 1 and 3600),
  chat_daily_limit integer not null default 30 check (chat_daily_limit between 0 and 1000),
  -- chỉ lưu các prompt đã chỉnh; ứng dụng gộp với mặc định
  ai_prompts jsonb not null default '{}'::jsonb check (pg_column_size(ai_prompts) < 40000),
  updated_at timestamptz not null default now(),
  constraint settings_humidity_range check (humidity_min < humidity_max),
  constraint settings_temp_range check (temp_min < temp_max)
);

drop trigger if exists settings_set_updated_at on public.settings;
create trigger settings_set_updated_at before update on public.settings
  for each row execute function public.set_updated_at();

insert into public.settings (id) values (1) on conflict (id) do nothing;

alter table public.settings enable row level security;

-- Bảng gốc (có ai_prompts) chỉ nhà khảo cổ đọc. Người khác lấy phần an toàn qua get_public_settings().
drop policy if exists "settings: doc" on public.settings;
create policy "settings: doc" on public.settings
  for select to authenticated using (public.is_expert());

create or replace function public.get_public_settings()
returns table (
  humidity_min numeric,
  humidity_max numeric,
  temp_min numeric,
  temp_max numeric,
  stale_seconds integer,
  chat_daily_limit integer
)
language sql
security definer
stable
set search_path = public
as $$
  select s.humidity_min, s.humidity_max, s.temp_min, s.temp_max, s.stale_seconds, s.chat_daily_limit
  from public.settings s
  where s.id = 1;
$$;

revoke all on function public.get_public_settings() from public, anon;
grant execute on function public.get_public_settings() to authenticated, service_role;

drop policy if exists "settings: expert them" on public.settings;
create policy "settings: expert them" on public.settings
  for insert to authenticated with check (public.is_expert());

drop policy if exists "settings: expert sua" on public.settings;
create policy "settings: expert sua" on public.settings
  for update to authenticated using (public.is_expert()) with check (public.is_expert());

-- ---------------------------------------------------------------------------
-- Xóa tài khoản của chính mình
-- ---------------------------------------------------------------------------

-- Xóa bài chưa đăng (nháp, chờ duyệt, bị từ chối) của người đó, rồi xóa tài khoản.
-- Bài đã đăng được giữ lại (author_id về null, tên tác giả đã lưu sẵn trong author_name).
-- Bình luận giữ lại tương tự; lượt thích, hồ sơ bị xóa theo. File ảnh trong Storage do ứng dụng xóa trước.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Bạn cần đăng nhập.';
  end if;

  delete from public.specimens
    where author_id = uid and status in ('draft', 'pending', 'rejected');

  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated, service_role;

-- ============================================================
-- PHẦN 30: kho ảnh Storage
-- ============================================================

-- ARIADNE: kho ảnh hiện vật (Supabase Storage).
-- Chạy SAU 10-core.sql (cần hàm public.is_expert()). Chạy lại nhiều lần được.

-- Bucket công khai: ai có đường dẫn đều xem được ảnh (ảnh chỉ gắn vào hiện vật đã đăng mới lộ ra ngoài
-- qua giao diện). Giới hạn 5 MB mỗi file và chỉ nhận JPEG, PNG, WebP.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'specimen-images',
  'specimen-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Chính sách trên storage.objects (RLS đã được Supabase bật sẵn).

-- Chỉ tải lên vào thư mục mang tên uid của chính mình: <uid>/<tên-file>.
drop policy if exists "specimen-images: tai len thu muc cua minh" on storage.objects;
create policy "specimen-images: tai len thu muc cua minh" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'specimen-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    -- hạn mức: tối đa 100 file trong thư mục của mỗi người (chống làm đầy dung lượng bằng tài khoản tự đăng ký)
    and (
      select count(*) from storage.objects o
      where o.bucket_id = 'specimen-images'
        and (storage.foldername(o.name))[1] = auth.uid()::text
    ) < 100
  );

-- Xóa file của mình, hoặc nhà khảo cổ xóa bất kỳ file nào.
drop policy if exists "specimen-images: xoa file cua minh hoac expert" on storage.objects;
create policy "specimen-images: xoa file cua minh hoac expert" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'specimen-images'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_expert()
    )
  );

-- Đọc/liệt kê qua API: chỉ chủ thư mục hoặc nhà khảo cổ. Trước đây mọi người đăng nhập đều liệt kê được cả bucket,
-- tức là thấy ảnh của bài nháp/chờ duyệt/bị từ chối của người khác. URL công khai vẫn mở được (bucket public)
-- nên chính sách này chưa chặn được người đã biết đúng URL; tên file là UUID nên khó đoán.
-- TODO(nối thật): muốn kín hẳn thì đặt public=false và cấp signed URL ở server sau khi kiểm quyền xem hiện vật,
-- hoặc tách bucket riêng cho ảnh bài nháp.
drop policy if exists "specimen-images: doc" on storage.objects;
create policy "specimen-images: doc" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'specimen-images'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_expert())
  );

-- Cố ý KHÔNG có chính sách update: không cho ghi đè file đã có (đổi ảnh = tải file mới).

