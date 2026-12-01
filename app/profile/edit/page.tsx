import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DangerZone } from "@/components/profile/danger-zone";
import { PasswordForm, ProfileForm } from "@/components/profile/profile-forms";
import { isMock } from "@/lib/data/db";
import { getOwnProfile } from "../data";

export const metadata: Metadata = { title: "Chỉnh sửa hồ sơ" };

export default async function EditProfilePage() {
  const { actor, displayName, bio, avatarUrl, extra } = await getOwnProfile();
  const mockMode = isMock();

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div className="space-y-2">
        <Link href="/profile" className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Về hồ sơ của tôi
        </Link>
        <h1 className="text-2xl font-bold sm:text-3xl">Chỉnh sửa hồ sơ</h1>
      </div>

      {mockMode && (
        <p className="glass rounded-xl px-4 py-2 text-sm text-muted-foreground">
          Chế độ xem thử: dữ liệu là dữ liệu giả trong bộ nhớ, sẽ mất khi khởi động lại máy chủ.
        </p>
      )}

      <section aria-label="Thông tin hồ sơ" className="glass-strong rounded-2xl p-4 sm:p-6">
        <ProfileForm
          key={[displayName, bio, avatarUrl, ...Object.values(extra)].join("|")}
          defaults={{ displayName, bio, avatarUrl, ...extra }}
          userId={actor.id}
          mockMode={mockMode}
        />
      </section>

      <section aria-labelledby="mat-khau" className="glass space-y-4 rounded-2xl p-4 sm:p-6">
        <h2 id="mat-khau" className="font-heading text-lg font-semibold">
          Đổi mật khẩu
        </h2>
        <PasswordForm mockMode={mockMode} />
      </section>

      <section
        aria-labelledby="vung-nguy-hiem"
        className="space-y-4 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 sm:p-6"
      >
        <h2 id="vung-nguy-hiem" className="font-heading text-lg font-semibold text-destructive">
          Vùng nguy hiểm
        </h2>
        <DangerZone mockMode={mockMode} />
      </section>
    </div>
  );
}
