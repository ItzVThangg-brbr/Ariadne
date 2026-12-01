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
