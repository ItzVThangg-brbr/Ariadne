-- ARIADNE: lịch sử nhiệt độ, độ ẩm + thư viện ảnh robot.
-- Chạy SAU 10-core.sql (cần public.profiles và public.is_expert()). Chạy lại nhiều lần được.

-- ---------------------------------------------------------------------------
-- 1) Lịch sử cảm biến: tối đa một dòng mỗi cảm biến mỗi phút.
create table if not exists public.sensor_readings (
  sensor_id smallint not null check (sensor_id in (1, 2)),
  minute timestamptz not null default date_trunc('minute', now()),
  temperature numeric(5,2) not null check (temperature between -40 and 80),
  humidity numeric(5,2) not null check (humidity between 0 and 100),
  primary key (sensor_id, minute)
);
create index if not exists sensor_readings_minute_idx on public.sensor_readings (minute desc);
alter table public.sensor_readings enable row level security;

drop policy if exists "sensor_readings: expert doc" on public.sensor_readings;
create policy "sensor_readings: expert doc" on public.sensor_readings
  for select to authenticated using (public.is_expert());

-- Chỉ ghi được số của phút hiện tại: không chèn lùi hay chèn trước thời gian.
drop policy if exists "sensor_readings: expert them" on public.sensor_readings;
create policy "sensor_readings: expert them" on public.sensor_readings
  for insert to authenticated
  with check (public.is_expert() and minute = date_trunc('minute', now()));

grant select, insert on public.sensor_readings to authenticated;

-- Gộp trung bình theo khoảng p_bucket_seconds (tránh trả hàng chục nghìn dòng). Chạy bằng quyền người gọi nên RLS vẫn áp dụng.
create or replace function public.sensor_history(p_from timestamptz, p_bucket_seconds integer)
returns table (sensor_id smallint, bucket timestamptz, temperature numeric, humidity numeric)
language sql
stable
security invoker
set search_path = public
as $$
  select r.sensor_id,
         to_timestamp(floor(extract(epoch from r.minute) / greatest(p_bucket_seconds, 60)) * greatest(p_bucket_seconds, 60)),
         round(avg(r.temperature), 1),
         round(avg(r.humidity), 1)
  from public.sensor_readings r
  where r.minute >= p_from
  group by 1, 2
  order by 2, 1
$$;
revoke all on function public.sensor_history(timestamptz, integer) from public, anon;
grant execute on function public.sensor_history(timestamptz, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 2) Thư viện ảnh robot: mỗi nhà khảo cổ một thư viện riêng.
create table if not exists public.robot_captures (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  path text not null check (char_length(path) between 3 and 300 and path not like '%..%'),
  source text not null default 'manual' check (source in ('auto-stop', 'interval', 'manual', 'upload')),
  note text check (note is null or char_length(note) <= 500),
  temperature numeric(5,2),
  humidity numeric(5,2),
  taken_at timestamptz not null default now(),
  check (path like owner_id::text || '/%')
);
create index if not exists robot_captures_owner_idx on public.robot_captures (owner_id, taken_at desc);
alter table public.robot_captures enable row level security;

drop policy if exists "robot_captures: chu so huu" on public.robot_captures;
create policy "robot_captures: chu so huu" on public.robot_captures
  for all to authenticated
  using (owner_id = auth.uid() and public.is_expert())
  with check (owner_id = auth.uid() and public.is_expert());

grant select, insert, update, delete on public.robot_captures to authenticated;

-- Kho tệp RIÊNG TƯ (ảnh khảo sát chưa công bố), xem bằng đường dẫn ký tạm.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('robot-captures', 'robot-captures', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

drop policy if exists "robot-captures: tai len" on storage.objects;
create policy "robot-captures: tai len" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'robot-captures'
    and public.is_expert()
    and (storage.foldername(name))[1] = auth.uid()::text
    -- tối đa 500 ảnh mỗi người để không đầy dung lượng gói miễn phí
    and (
      select count(*) from storage.objects o
      where o.bucket_id = 'robot-captures' and (storage.foldername(o.name))[1] = auth.uid()::text
    ) < 500
  );

drop policy if exists "robot-captures: doc" on storage.objects;
create policy "robot-captures: doc" on storage.objects
  for select to authenticated
  using (bucket_id = 'robot-captures' and public.is_expert() and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "robot-captures: xoa" on storage.objects;
create policy "robot-captures: xoa" on storage.objects
  for delete to authenticated
  using (bucket_id = 'robot-captures' and public.is_expert() and (storage.foldername(name))[1] = auth.uid()::text);
