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
