import type { Metadata } from "next";
import Link from "next/link";
import { Briefcase, Building2, FlaskConical, Globe, Mail, MapPin, Pencil, Plus } from "lucide-react";
import { MyContributions } from "@/components/profile/my-contributions";
import { RetryButton } from "@/components/profile/retry-button";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { listByAuthor } from "@/lib/data";
import { isMock } from "@/lib/data/db";
import type { Specimen } from "@/lib/data/types";
import { ROLE_LABEL } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { getOwnProfile } from "./data";

export const metadata: Metadata = { title: "Hồ sơ của tôi" };

export default async function ProfilePage() {
  const { session, actor, displayName, bio, avatarUrl, extra, wantsExpert } = await getOwnProfile();

  let contributions: Specimen[] = [];
  let contributionsFailed = false;
  try {
    contributions = await listByAuthor(actor.id);
  } catch (error) {
    console.error("[profile] Không tải được đóng góp:", error);
    contributionsFailed = true;
  }

  const counts = {
    approved: contributions.filter((s) => s.status === "approved").length,
    pending: contributions.filter((s) => s.status === "pending").length,
    draft: contributions.filter((s) => s.status === "draft").length,
    rejected: contributions.filter((s) => s.status === "rejected").length,
  };

  // Chỉ hiện những thông tin đã điền.
  const safeWebsite = /^https?:\/\//i.test(extra.website) ? extra.website : "";
  const info = [
    { icon: Mail, label: "Email", value: session.email ?? "" },
    { icon: Building2, label: "Đơn vị, trường", value: extra.organization },
    { icon: Briefcase, label: "Chức vụ, lớp", value: extra.position },
    { icon: FlaskConical, label: "Lĩnh vực", value: extra.expertise },
    { icon: MapPin, label: "Nơi ở", value: extra.location },
  ].filter((r) => r.value);
  const hasExtra = Boolean(extra.organization || extra.position || extra.expertise || extra.location || safeWebsite);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      {isMock() && (
        <p className="glass rounded-xl px-4 py-2 text-sm text-muted-foreground">
          Chế độ xem thử: dữ liệu là dữ liệu giả trong bộ nhớ, sẽ mất khi khởi động lại máy chủ.
        </p>
      )}

      <section aria-labelledby="ho-so" className="glass-strong space-y-6 rounded-[2rem] p-5 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <UserAvatar name={displayName || session.email || "?"} src={avatarUrl} className="size-24 text-4xl sm:size-28 sm:text-5xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <h1 id="ho-so" className="text-2xl font-extrabold break-words sm:text-3xl">
              {displayName || "Chưa đặt tên"}
            </h1>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="secondary">{ROLE_LABEL[session.role]}</Badge>
              {session.role === "member" && wantsExpert && <Badge variant="outline">Đang chờ xác minh nhà khảo cổ</Badge>}
            </div>
            {bio ? (
              <p className="leading-relaxed whitespace-pre-line text-muted-foreground">{bio}</p>
            ) : (
              <p className="text-sm text-muted-foreground">Bạn chưa viết giới thiệu.</p>
            )}
          </div>
          <Link href="/profile/edit" className={cn(buttonVariants({ variant: "outline" }), "self-start rounded-full bg-white/60")}>
            <Pencil aria-hidden /> Chỉnh sửa hồ sơ
          </Link>
        </div>

        <dl className="grid gap-3 sm:grid-cols-2">
          {info.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-start gap-3 rounded-2xl bg-white/50 p-3">
              <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-semibold break-words">{value}</dd>
              </div>
            </div>
          ))}
          {safeWebsite && (
            <div className="flex items-start gap-3 rounded-2xl bg-white/50 p-3">
              <Globe className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Website, liên kết</dt>
                <dd className="text-sm font-semibold break-all">
                  <a href={safeWebsite} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-4 hover:underline">
                    {safeWebsite}
                  </a>
                </dd>
              </div>
            </div>
          )}
        </dl>
        {!hasExtra && (
          <p className="text-sm text-muted-foreground">
            Chưa có thông tin thêm.{" "}
            <Link href="/profile/edit" className="font-medium text-primary underline-offset-4 hover:underline">
              Bổ sung ngay
            </Link>
          </p>
        )}

        {!contributionsFailed && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Thống kê đóng góp">
            {[
              { n: counts.approved, label: "Đã đăng" },
              { n: counts.pending, label: "Chờ duyệt" },
              { n: counts.draft, label: "Nháp" },
              { n: counts.rejected, label: "Bị từ chối" },
            ].map((s) => (
              <li key={s.label} className="rounded-2xl bg-white/50 p-3 text-center">
                <p className="font-heading text-2xl font-extrabold text-primary">{s.n}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="dong-gop" aria-labelledby="dong-gop-tieu-de" className="glass scroll-mt-20 space-y-4 rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 id="dong-gop-tieu-de" className="font-heading text-lg font-semibold">
            Đóng góp của tôi
          </h2>
          <Link href="/community/contribute" className={cn(buttonVariants({ size: "sm" }))}>
            <Plus aria-hidden /> Đóng góp mới
          </Link>
        </div>

        {contributionsFailed ? (
          <div role="alert" className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/5 p-5 text-center">
            <p className="text-sm">Không tải được danh sách đóng góp của bạn.</p>
            <RetryButton />
          </div>
        ) : (
          <MyContributions items={contributions} role={session.role === "expert" ? "expert" : "member"} />
        )}
      </section>
    </div>
  );
}
