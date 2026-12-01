"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/form-field";
import { UserAvatar } from "@/components/user-avatar";
import { updateProfileAction } from "@/lib/actions/profile";
import { resizeImage } from "@/lib/image-resize";
import { uploadImages } from "@/lib/image-upload";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { passwordSchema, profileSchema, type PasswordValues, type ProfileValues } from "@/lib/validators";

/**
 * Sửa hồ sơ: ảnh đại diện, tên hiển thị, giới thiệu và thông tin thêm.
 * Lưu qua Server Action (server tự biết người dùng, không đụng vai trò). Ảnh đại diện được thu nhỏ rồi tải lên
 * kho ảnh (thư mục của chính người dùng) trước, sau đó địa chỉ ảnh mới được lưu cùng hồ sơ.
 */
export function ProfileForm({ defaults, userId, mockMode }: { defaults: ProfileValues; userId: string; mockMode: boolean }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileValues>({ resolver: zodResolver(profileSchema), defaultValues: defaults });
  const avatarUrl = useWatch({ control, name: "avatarUrl" });
  const displayName = useWatch({ control, name: "displayName" });

  async function onSubmit(values: ProfileValues) {
    const result = await updateProfileAction(values);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Đã lưu hồ sơ");
    reset(values);
    router.refresh();
  }

  async function onPickAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // cho phép chọn lại đúng file đó lần sau
    if (!file) return;
    setUploading(true);
    try {
      const small = await resizeImage(file, { maxSize: 256, quality: 0.85 });
      const [uploaded] = await uploadImages([small], { userId, mockMode });
      setValue("avatarUrl", uploaded.url, { shouldDirty: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không tải được ảnh đại diện.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      {/* Ảnh đại diện */}
      <div className="flex items-center gap-4">
        <UserAvatar name={displayName} src={avatarUrl} className="size-20 text-3xl" />
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
              {uploading ? <Loader2 className="animate-spin" aria-hidden /> : <Camera aria-hidden />}
              {avatarUrl ? "Đổi ảnh" : "Tải ảnh lên"}
            </Button>
            {avatarUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={uploading}
                onClick={() => setValue("avatarUrl", "", { shouldDirty: true })}
              >
                <Trash2 aria-hidden /> Xóa ảnh
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Ảnh JPG, PNG hoặc WebP; tự thu nhỏ. Nhớ bấm “Lưu hồ sơ” bên dưới.</p>
        </div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={onPickAvatar} />
      </div>

      <FormField label="Tên hiển thị" htmlFor="display-name" error={errors.displayName?.message}>
        <Input
          id="display-name"
          autoComplete="nickname"
          aria-invalid={errors.displayName ? true : undefined}
          {...register("displayName")}
        />
      </FormField>
      <FormField label="Giới thiệu (tối đa 300 ký tự)" htmlFor="bio" error={errors.bio?.message}>
        <Textarea
          id="bio"
          rows={3}
          placeholder="Vài dòng về bạn và niềm yêu thích khảo cổ."
          aria-invalid={errors.bio ? true : undefined}
          {...register("bio")}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Đơn vị, trường" htmlFor="organization" error={errors.organization?.message}>
          <Input id="organization" placeholder="Ví dụ: Trường Ngôi Sao Hoàng Mai" autoComplete="organization" {...register("organization")} />
        </FormField>
        <FormField label="Chức vụ, lớp" htmlFor="position" error={errors.position?.message}>
          <Input id="position" placeholder="Ví dụ: Học sinh lớp 11" autoComplete="organization-title" {...register("position")} />
        </FormField>
        <FormField label="Lĩnh vực quan tâm, chuyên môn" htmlFor="expertise" error={errors.expertise?.message}>
          <Input id="expertise" placeholder="Ví dụ: Khảo cổ học, hóa thạch" {...register("expertise")} />
        </FormField>
        <FormField label="Nơi ở (tỉnh, thành)" htmlFor="location" error={errors.location?.message}>
          <Input id="location" placeholder="Ví dụ: Hà Nội" autoComplete="address-level1" {...register("location")} />
        </FormField>
      </div>
      <FormField label="Website hoặc liên kết" htmlFor="website" error={errors.website?.message}>
        <Input id="website" type="url" inputMode="url" placeholder="https://..." spellCheck={false} {...register("website")} />
      </FormField>
      <p className="text-xs text-muted-foreground">
        Thông tin hồ sơ có thể được người dùng đã đăng nhập xem, nên đừng nhập số điện thoại hay thông tin riêng tư.
      </p>

      <Button type="submit" disabled={isSubmitting || uploading || !isDirty} aria-busy={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
        {isSubmitting ? "Đang lưu..." : "Lưu hồ sơ"}
      </Button>
    </form>
  );
}

/** Đổi mật khẩu bằng Supabase Auth phía client. Chế độ xem thử không có tài khoản thật nên không đổi được. */
export function PasswordForm({ mockMode }: { mockMode: boolean }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema) });

  async function onSubmit({ password }: PasswordValues) {
    if (mockMode) {
      toast.info("Chế độ xem thử: chưa đổi mật khẩu được.");
      return;
    }
    if (!isSupabaseConfigured) {
      toast.error("Chưa kết nối Supabase.");
      return;
    }
    const { error } = await createClient().auth.updateUser({ password });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Đã đổi mật khẩu");
    reset();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormField label="Mật khẩu mới" htmlFor="new-password" error={errors.password?.message}>
        <Input
          id="new-password"
          type="password"
          autoComplete="new-password"
          aria-invalid={errors.password ? true : undefined}
          {...register("password")}
        />
      </FormField>
      <Button type="submit" variant="outline" disabled={isSubmitting} aria-busy={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
        Đổi mật khẩu
      </Button>
      {mockMode && (
        <p className="text-xs text-muted-foreground">Chế độ xem thử: nút này chỉ để xem giao diện, chưa đổi mật khẩu thật.</p>
      )}
    </form>
  );
}
