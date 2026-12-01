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
