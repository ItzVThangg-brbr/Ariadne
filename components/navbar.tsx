"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, LogIn, LogOut, Menu, Pencil } from "lucide-react";
import { useAuthTransition } from "@/components/auth-transition";
import { SmartImage } from "@/components/smart-image";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserAvatar } from "@/components/user-avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { signOut } from "@/lib/actions";
import { LAB_NAV, MAIN_NAV, ROLE_LABEL, hasRole, type NavItem, type Role } from "@/lib/roles";
import { TEAM_LOGO } from "@/lib/site-content";
import { cn } from "@/lib/utils";

// Các phần chính của trang chủ hiện trên thanh (id khớp với id của từng <section>).
const HOME_SECTIONS = [
  { id: "van-de", label: "Vấn đề" },
  { id: "y-tuong", label: "Ý tưởng" },
  { id: "cach-hoat-dong", label: "Cách hoạt động" },
  { id: "hanh-trinh", label: "Hành trình" },
  { id: "tac-dong", label: "Tác động" },
  { id: "huong-di-tiep", label: "Hướng đi" },
  { id: "huong-dan", label: "Hướng dẫn" },
];

// Mọi phần của trang chủ đều được theo dõi để biết đang xem phần nào (phần không có trên thanh thì không mục nào sáng).
const SPY_IDS = ["du-an", "doi-ngu", "don-vi", ...HOME_SECTIONS.map((s) => s.id), "gop-y"];

interface Pill {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Nền kính lướt theo con trỏ giữa các mục (phần tử có data-nav-item); thả chuột ra thì lướt về mục
 * đang chọn (phần tử có aria-current). `restKey` đổi thì đo lại vị trí nghỉ.
 */
function useGlide(restKey: string) {
  const ref = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<Pill | null>(null);
  const lastEl = useRef<HTMLElement | null>(null); // mục mà viên kính đang đứng (hoặc đang lướt tới)

  // Viên thuốc lớn hơn mục một chút (PAD_X, PAD_Y mỗi phía) để thoáng chữ; chỉnh hai số này để to/nhỏ hơn.
  const PAD_X = 4;
  const PAD_Y = 3;
  const measure = (el: HTMLElement | null | undefined) => {
    lastEl.current = el ?? null;
    if (!el) return setPill(null);
    setPill({
      x: el.offsetLeft - PAD_X,
      y: el.offsetTop - PAD_Y,
      w: el.offsetWidth + PAD_X * 2,
      h: el.offsetHeight + PAD_Y * 2,
    });
  };

  const rest = useCallback(() => {
    // Phần đang xem (location) ưu tiên hơn trang hiện tại (page).
    measure(
      ref.current?.querySelector<HTMLElement>("[aria-current='location']") ??
        ref.current?.querySelector<HTMLElement>("[aria-current]"),
    );
  }, []);

  useLayoutEffect(() => {
    rest();
  }, [restKey, rest]);

  useEffect(() => {
    window.addEventListener("resize", rest);
    return () => window.removeEventListener("resize", rest);
  }, [rest]);

  const hover = (target: EventTarget) => {
    const el = (target as HTMLElement).closest<HTMLElement>("[data-nav-item]");
    if (el && ref.current?.contains(el)) measure(el);
  };

  return {
    /** Viên kính đã ở (hoặc đang lướt tới) mục này chưa. */
    at: (el: HTMLElement) => lastEl.current === el,
    props: {
      ref,
      onPointerOver: (e: React.PointerEvent) => hover(e.target),
      onFocus: (e: React.FocusEvent) => hover(e.target),
      onPointerLeave: rest,
      onBlur: rest,
    },
    pillEl: (
      <span
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 rounded-full border border-white/90 bg-white/80 shadow-[0_6px_18px_rgba(120,60,30,0.14),inset_0_1px_0_rgba(255,255,255,1)] transition-[transform,width,height,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        style={{
          width: pill?.w ?? 0,
          height: pill?.h ?? 0,
          opacity: pill ? 1 : 0,
          transform: `translate(${pill?.x ?? 0}px, ${pill?.y ?? 0}px)`,
        }}
      />
    ),
  };
}

export interface NavUser {
  name: string;
  email: string | null;
  avatarUrl: string | null;
}

// Mỗi mục trong menu người dùng trễ theo --d khi hiện ra (trượt nhẹ từ trên xuống), khi đóng thì mờ đi ngay.
const menuItem =
  "transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [transition-delay:var(--d)] group-data-[starting-style]:-translate-y-2 group-data-[starting-style]:opacity-0 group-data-[ending-style]:opacity-0 group-data-[ending-style]:[transition-delay:0ms] group-data-[ending-style]:duration-150 motion-reduce:transition-none";

/** Khung người dùng: ảnh, tên, vai trò; bấm vào hiện menu Chỉnh sửa hồ sơ và Đăng xuất. */
function UserMenu({ user, role }: { user: NavUser; role: Role }) {
  const { play } = useAuthTransition();
  const [open, setOpen] = useState(false);

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger
        aria-label={`Tài khoản của ${user.name}`}
        // Không dùng .glass (backdrop-filter): nút này nằm trên thanh đã mờ sẵn và liên tục chuyển động khi rê chuột/mở menu,
        // thêm một lớp làm mờ nền nữa sẽ gây giật. Dùng nền trắng bán trong suốt thay thế.
        className="group flex max-w-60 items-center gap-2.5 rounded-full border border-white/90 bg-white/65 py-1 pr-3 pl-1 text-left shadow-[0_4px_14px_rgba(120,60,30,0.12)] transition-[transform,box-shadow,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none hover:-translate-y-0.5 hover:bg-white/85 hover:shadow-[0_8px_20px_rgba(120,60,30,0.18)] focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-white/90 data-popup-open:shadow-[0_8px_20px_rgba(120,60,30,0.18)] motion-reduce:transition-none"
      >
        <UserAvatar name={user.name} src={user.avatarUrl} className="size-9 text-base" />
        <span className="hidden min-w-0 flex-col leading-tight sm:flex">
          <span className="truncate text-sm font-bold">{user.name}</span>
          <span className="truncate text-xs text-muted-foreground">{ROLE_LABEL[role]}</span>
        </span>
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-popup-open:rotate-180 motion-reduce:transition-none"
          aria-hidden
        />
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner align="end" side="bottom" sideOffset={12} className="isolate z-50">
          {/* Chuyển động tự viết (thay cho animation mặc định 0,1 giây): mở ra từ góc phải trên, êm và hơi đàn hồi. */}
          <PopoverPrimitive.Popup
            className={cn(
              // Gần như đặc, không backdrop-filter: popup đang chuyển động đè lên trang có rất nhiều ô kính mờ.
              "group flex w-72 origin-(--transform-origin) flex-col gap-1 rounded-3xl p-2 text-sm outline-none will-change-[transform,opacity]",
              "surface-pop border border-white/80 shadow-[0_20px_50px_rgba(60,30,15,0.25)]",
              "transition-[opacity,transform] duration-[450ms] ease-[cubic-bezier(0.34,1.4,0.64,1)]",
              "data-[starting-style]:-translate-y-3 data-[starting-style]:scale-[0.88] data-[starting-style]:opacity-0",
              "data-[ending-style]:-translate-y-1 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[ending-style]:duration-200 data-[ending-style]:ease-out",
              "motion-reduce:transition-none",
            )}
          >
            {/* Từng mục hiện lần lượt, trượt nhẹ từ trên xuống */}
            {/* Bấm vào khối thông tin này để xem hồ sơ của mình */}
            <Link
              href="/profile"
              aria-label="Xem hồ sơ của tôi"
              onClick={() => setOpen(false)}
              style={{ ["--d" as string]: "60ms" }}
              className={cn("group/profile flex items-center gap-3 rounded-2xl p-2 hover:bg-white/80", menuItem)}
            >
              <UserAvatar name={user.name} src={user.avatarUrl} className="size-12 text-xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{user.name}</p>
                {user.email && <p className="truncate text-xs text-muted-foreground">{user.email}</p>}
                <p className="mt-0.5 text-xs font-semibold text-primary">{ROLE_LABEL[role]}</p>
              </div>
              <ChevronRight
                className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-hover/profile:translate-x-0.5"
                aria-hidden
              />
            </Link>
            <div style={{ ["--d" as string]: "100ms" }} className={cn("my-1 h-px bg-border", menuItem)} />
            <Link
              href="/profile/edit"
              onClick={() => setOpen(false)}
              style={{ ["--d" as string]: "140ms" }}
              className={cn(
                "flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-[background-color,opacity,transform] hover:bg-white/80",
                menuItem,
              )}
            >
              <Pencil className="size-4 text-primary" aria-hidden /> Chỉnh sửa hồ sơ
            </Link>
            <form action={signOut} onSubmit={() => play("logout")} style={{ ["--d" as string]: "180ms" }} className={menuItem}>
              <button
                type="submit"
                className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold transition-colors hover:bg-white/80"
              >
                <LogOut className="size-4 text-primary" aria-hidden /> Đăng xuất
              </button>
            </form>
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

export function Navbar({ role, user }: { role: Role; user: NavUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const { play } = useAuthTransition();
  const [open, setOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("du-an");

  // Mục vừa bấm trong lúc trang mới còn đang tải: sáng ngay mục đó, viên kính ở lại đó thay vì quay về mục cũ.
  // Chỉ có hiệu lực khi đường dẫn còn là trang lúc bấm (`from`); trang mới tải xong, hoặc bị chuyển hướng sang
  // nơi khác, thì tự hết hiệu lực và mục đang chọn tính theo pathname như thường.
  const [pending, setPending] = useState<{ href: string; from: string } | null>(null);
  const pendingTimer = useRef(0);
  const pendingHref = pending && pending.from === pathname ? pending.href : null;

  const onHome = pathname === "/";
  // Menu nhà khảo cổ đã dài nên không thêm các mục trang chủ vào.
  const showSections = onHome && role !== "expert";
  const glide = useGlide(`${pathname}|${pendingHref ?? ""}|${role}|${showSections ? activeSection : ""}`);

  // Menu chỉ hiện mục mà vai trò hiện tại được vào (chặn thật nằm ở middleware + từng trang).
  const main = MAIN_NAV.filter((i) => hasRole(role, i.min));
  const lab = LAB_NAV.filter((i) => hasRole(role, i.min));

  const current = pendingHref ?? pathname;
  const isActive = (href: string) => (href === "/" ? current === "/" : current.startsWith(href));

  // Bấm một mục trang: viên kính lướt tới mục đó TRƯỚC, đợi lướt xong rồi mới chuyển trang.
  // Viên kính đã nằm sẵn ở mục đó (do rê chuột), menu điện thoại (không có viên kính) hoặc người dùng
  // bật giảm chuyển động thì chuyển ngay. Bấm kèm Ctrl/Cmd/Shift (mở tab mới) thì để trình duyệt tự xử lý.
  const GLIDE_WAIT_MS = 320; // viên kính chạy 500ms nhưng đã gần tới đích sau chừng này
  const navTimer = useRef(0);
  const startNav = (href: string, e: React.MouseEvent<HTMLAnchorElement>, mobile: boolean) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (href === pathname) {
      setPending(null);
      return;
    }
    e.preventDefault();
    setPending({ href, from: pathname });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wait = mobile || reduce || glide.at(e.currentTarget) ? 0 : GLIDE_WAIT_MS;
    window.clearTimeout(navTimer.current);
    navTimer.current = window.setTimeout(() => router.push(href), wait);
    // Phòng khi trang không bao giờ tải xong (lỗi mạng): sau 10 giây trả viên kính về mục thật.
    window.clearTimeout(pendingTimer.current);
    pendingTimer.current = window.setTimeout(() => setPending(null), 10000 + wait);
  };
  useEffect(
    () => () => {
      window.clearTimeout(pendingTimer.current);
      window.clearTimeout(navTimer.current);
    },
    [],
  );

  // Bấm một mục: sáng ngay mục đó và tạm dừng theo dõi cuộn cho tới khi trang cuộn xong,
  // nếu không nền kính sẽ nhảy qua từng phần trên đường cuộn.
  const spyLock = useRef(false);
  const unlockTimer = useRef(0);
  const unlockSoon = (ms: number) => {
    window.clearTimeout(unlockTimer.current);
    unlockTimer.current = window.setTimeout(() => {
      spyLock.current = false;
    }, ms);
  };
  const goSection = (id: string) => {
    setActiveSection(id);
    spyLock.current = true;
    unlockSoon(1200); // phòng khi không có cuộn nào xảy ra
  };

  // Theo dõi phần đang nằm giữa màn hình để sáng đúng mục trên thanh.
  useEffect(() => {
    if (!onHome) return;
    const els = SPY_IDS.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        if (spyLock.current) return;
        for (const e of entries) if (e.isIntersecting) setActiveSection(e.target.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    els.forEach((el) => observer.observe(el));
    // Còn đang cuộn thì giữ khóa; ngừng cuộn 150ms mới mở lại.
    const onScroll = () => {
      if (spyLock.current) unlockSoon(150);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(unlockTimer.current);
    };
  }, [onHome]);

  const link = (item: NavItem, onClick?: () => void, mobile = false) => (
    <Link
      key={item.href}
      href={item.href}
      onClick={(e) => {
        startNav(item.href, e, mobile);
        onClick?.();
      }}
      data-nav-item
      aria-current={isActive(item.href) ? "page" : undefined}
      className={cn(
        "relative z-10 rounded-full px-2.5 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors duration-300 hover:text-accent-foreground",
        isActive(item.href) && "text-accent-foreground",
        mobile && "hover:bg-white/70",
        mobile && isActive(item.href) && "bg-white/80 shadow-sm",
      )}
    >
      {item.label}
    </Link>
  );

  const section = (s: { id: string; label: string }, onClick?: () => void, mobile = false) => (
    <a
      key={s.id}
      href={`/#${s.id}`}
      onClick={() => {
        goSection(s.id);
        onClick?.();
      }}
      data-nav-item
      // Đang chờ sang trang khác thì mục phần trang chủ không sáng, nhường viên kính cho mục vừa bấm.
      aria-current={activeSection === s.id && !pendingHref ? "location" : undefined}
      className={cn(
        "relative z-10 rounded-full px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-colors duration-300 hover:text-accent-foreground",
        activeSection === s.id && !pendingHref && "text-accent-foreground",
        mobile && "hover:bg-white/70",
        mobile && activeSection === s.id && !pendingHref && "bg-white/80 shadow-sm",
      )}
    >
      {s.label}
    </a>
  );

  // Nhà khảo cổ có tới 10 mục nên chỉ hiện menu đầy đủ từ màn hình rộng (xl); vai trò khác từ lg. Nhỏ hơn thì dùng menu bấm mở.
  const bp =
    role === "expert"
      ? { nav: "xl:flex", auth: "xl:block", burger: "xl:hidden", reset: "xl:ml-0" }
      : { nav: "lg:flex", auth: "lg:block", burger: "lg:hidden", reset: "lg:ml-0" };

  // Khách: nút Đăng nhập. Đã đăng nhập: khung người dùng (máy tính) hoặc khối thông tin + 2 nút (menu điện thoại).
  const loginButton = (
    <Link
      href="/auth"
      className={cn(
        "group inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-white/40 px-5 text-sm font-bold whitespace-nowrap text-primary-foreground outline-none",
        "bg-linear-to-b from-primary to-[color-mix(in_oklab,var(--primary)_80%,black)]",
        "shadow-[0_6px_18px_-4px_color-mix(in_oklab,var(--primary)_60%,transparent),inset_0_1px_0_rgba(255,255,255,0.35)]",
        "transition-[transform,box-shadow,filter] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_10px_24px_-4px_color-mix(in_oklab,var(--primary)_70%,transparent),inset_0_1px_0_rgba(255,255,255,0.4)]",
        "focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 motion-reduce:transition-none",
      )}
    >
      <LogIn className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden /> Đăng nhập
    </Link>
  );
  const desktopAuth = role === "guest" || !user ? loginButton : <UserMenu user={user} role={role} />;
  const mobileAuth =
    role === "guest" || !user ? (
      loginButton
    ) : (
      <div className="space-y-2">
        <Link
          href="/profile"
          aria-label="Xem hồ sơ của tôi"
          onClick={() => setOpen(false)}
          className="glass flex items-center gap-3 rounded-2xl p-3"
        >
          <UserAvatar name={user.name} src={user.avatarUrl} className="size-11 text-lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{user.name}</p>
            <p className="text-xs font-semibold text-primary">{ROLE_LABEL[role]}</p>
          </div>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
        <Link
          href="/profile/edit"
          onClick={() => setOpen(false)}
          className={cn(buttonVariants({ variant: "outline" }), "w-full justify-start rounded-full bg-white/60")}
        >
          <Pencil /> Chỉnh sửa hồ sơ
        </Link>
        <form action={signOut} onSubmit={() => play("logout")}>
          <Button type="submit" variant="outline" className="w-full justify-start rounded-full bg-white/60">
            <LogOut /> Đăng xuất
          </Button>
        </form>
      </div>
    );

  return (
    <header className="sticky top-[calc(env(safe-area-inset-top)+0.5rem)] z-40 px-3 pt-2">
      <div className="glass-strong mx-auto flex h-16 max-w-7xl items-center gap-3 rounded-full px-4 sm:px-5">
        {/* Logo nhóm thay cho chữ ARIADNE */}
        <Link href="/" aria-label="ARIADNE, về trang chủ" className="shrink-0 transition-transform duration-500 hover:scale-105">
          <SmartImage src={TEAM_LOGO} fallback="A" alt="Logo nhóm ARIADNE" fit="contain" compact className="size-11 rounded-full bg-white/70" />
        </Link>

        {/* Menu máy tính */}
        <nav {...glide.props} className={cn("relative hidden flex-1 items-center gap-1", bp.nav)} aria-label="Điều hướng chính">
          {glide.pillEl}
          {main.map((i) => link(i))}
          {showSections && (
            <>
              <span className="mx-1 h-4 border-l border-border" aria-hidden />
              {HOME_SECTIONS.map((s) => section(s))}
            </>
          )}
          {lab.length > 0 && (
            <>
              {/* Chỉ còn vạch ngăn giữa các mục chung và các mục của khu khảo cổ (không còn nhãn chữ). */}
              <span className="mx-1 h-4 border-l border-border" aria-hidden />
              {lab.map((i) => link(i))}
            </>
          )}
        </nav>

        <div className={cn("ml-auto flex items-center gap-2", bp.reset)}>
          <ThemeToggle />
          <div className={cn("hidden", bp.auth)}>{desktopAuth}</div>

          {/* Menu điện thoại */}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              aria-label="Mở menu"
              className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "rounded-full", bp.burger)}
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="right" className="glass-strong overscroll-contain rounded-none">
              <SheetHeader>
                <SheetTitle>ARIADNE</SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1 px-4" aria-label="Điều hướng điện thoại">
                {main.map((i) => link(i, () => setOpen(false), true))}
                {showSections && (
                  <>
                    <span className="mt-3 px-3 text-xs font-medium text-muted-foreground">Trên trang chủ</span>
                    {HOME_SECTIONS.map((s) => section(s, () => setOpen(false), true))}
                  </>
                )}
                {lab.length > 0 && (
                  <>
                    <span className="mt-3 px-3 text-xs font-medium text-muted-foreground">🔬 Khu khảo cổ</span>
                    {lab.map((i) => link(i, () => setOpen(false), true))}
                  </>
                )}
                <div className="mt-4">{mobileAuth}</div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
