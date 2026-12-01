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
