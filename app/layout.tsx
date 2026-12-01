import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";
import { AuthTransitionProvider } from "@/components/auth-transition";
import { Navbar } from "@/components/navbar";
import { PageTransition } from "@/components/page-transition";
import { SiteFooter } from "@/components/site-footer";
import { Toaster } from "@/components/ui/sonner";
import { getSession } from "@/lib/auth";
import { PROJECT, SITE_BACKGROUND, TEAM_LOGO } from "@/lib/site-content";

// Phông tròn, đậm vừa đủ, có tiếng Việt. Máy Apple dùng SF Pro Rounded (xem globals.css), máy khác dùng Nunito.
const body = Nunito({
  variable: "--font-body",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: `${PROJECT.name} · Robot khảo sát di chỉ`, template: `%s · ${PROJECT.name}` },
  description: PROJECT.description,
  // Biểu tượng tab trình duyệt = logo nhóm (file public/images/logos/logo-team.png, nên là PNG vuông).
  icons: { icon: TEAM_LOGO, apple: TEAM_LOGO },
};

export const viewport: Viewport = { viewportFit: "cover", width: "device-width", initialScale: 1, themeColor: "#fbf4ec" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { role, email, profile } = await getSession();
  // Thông tin cho khung người dùng ở thanh điều hướng (khách thì không có).
  const user =
    role === "guest"
      ? null
      : { name: profile?.display_name || email?.split("@")[0] || "Tài khoản", email, avatarUrl: profile?.avatar_url ?? null };

  return (
    <html lang="vi" className={body.variable} suppressHydrationWarning>
      <head>
        {/* Đặt giao diện đã lưu (class "dark") TRƯỚC khi trang vẽ để không bị chớp sáng rồi mới tối. Mặc định là giao diện sáng;
            muốn theo cài đặt của máy khi chưa chọn, thêm: ||(!t&&matchMedia("(prefers-color-scheme: dark)").matches). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("ariadne-theme")==="dark")document.documentElement.classList.add("dark")}catch(e){}`,
          }}
        />
      </head>
      <body
        className="flex min-h-dvh flex-col"
        // Nền ảnh: bật/tắt bằng SITE_BACKGROUND.enabled trong lib/site-content.ts (CSS ở globals.css, "body[data-bg]").
        data-bg={SITE_BACKGROUND.enabled ? "image" : undefined}
        style={
          SITE_BACKGROUND.enabled
            ? ({ "--bg-image": `url(${SITE_BACKGROUND.image})`, "--bg-wash": SITE_BACKGROUND.wash } as React.CSSProperties)
            : undefined
        }
      >
        <a
          href="#noi-dung"
          className="glass-strong sr-only rounded-full px-4 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
        >
          Bỏ qua tới nội dung chính
        </a>
        <AuthTransitionProvider>
          <Navbar role={role} user={user} />
          <main id="noi-dung" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-16">
            <PageTransition>{children}</PageTransition>
          </main>
          <SiteFooter />
        </AuthTransitionProvider>
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
