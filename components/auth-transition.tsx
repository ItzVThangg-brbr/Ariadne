"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { SmartImage } from "@/components/smart-image";
import { TEAM_LOGO } from "@/lib/site-content";
import { cn } from "@/lib/utils";

export type TransitionKind = "login" | "signup" | "logout";

const COPY: Record<TransitionKind, { title: string; sub: string }> = {
  login: { title: "Chào mừng trở lại", sub: "Đang đưa bạn vào ARIADNE..." },
  signup: { title: "Chào mừng bạn mới", sub: "Đang chuẩn bị không gian khám phá cho bạn..." },
  logout: { title: "Hẹn gặp lại bạn", sub: "Đã đăng xuất an toàn. Di sản vẫn đang chờ bạn quay lại." },
};

// Cờ lưu trong sessionStorage để màn chuyển cảnh còn hiện sau khi trang tải lại hoàn toàn (đăng nhập Google).
const FLAG = "ariadne-auth-transition";
const MIN_MS = 1700; // hiện ít nhất chừng này để kịp đọc và thấy hiệu ứng
const MAX_MS = 8000; // chờ chuyển trang tối đa, tránh kẹt mãi
const EXIT_MS = 500;

interface AuthTransitionApi {
  /** Bật màn chuyển cảnh. `persist`: trang sắp tải lại hoàn toàn (Google), nên nhớ để hiện tiếp sau khi quay về. */
  play: (kind: TransitionKind, options?: { persist?: boolean }) => void;
  /** Chỉ ghi nhớ, chưa hiện gì: dùng khi sắp rời sang Google, màn chỉ hiện sau khi quay về đã đăng nhập xong. */
  arm: (kind: TransitionKind) => void;
  /** Tắt ngay (khi thao tác thất bại). */
  cancel: () => void;
}

const AuthTransitionContext = createContext<AuthTransitionApi>({ play: () => {}, arm: () => {}, cancel: () => {} });

export const useAuthTransition = () => useContext(AuthTransitionContext);

interface State {
  kind: TransitionKind;
  leaving: boolean;
  id: number;
}

export function AuthTransitionProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  const meta = useRef({ startAt: 0, startPath: "", waitNav: false });
  const [state, setState] = useState<State | null>(null);

  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  const begin = useCallback((kind: TransitionKind, waitNav: boolean) => {
    meta.current = { startAt: Date.now(), startPath: pathRef.current, waitNav };
    setState((s) => ({ kind, leaving: false, id: (s?.id ?? 0) + 1 }));
  }, []);

  const play = useCallback<AuthTransitionApi["play"]>(
    (kind, options) => {
      if (options?.persist) {
        try {
          sessionStorage.setItem(FLAG, kind);
        } catch {}
      }
      // Đăng xuất từ trang chủ thì không đổi đường dẫn nên không có gì để chờ.
      const waitNav = !options?.persist && (kind !== "logout" || pathRef.current !== "/");
      begin(kind, waitNav);
    },
    [begin],
  );

  const arm = useCallback<AuthTransitionApi["arm"]>((kind) => {
    try {
      sessionStorage.setItem(FLAG, kind);
    } catch {}
  }, []);

  const cancel = useCallback(() => {
    try {
      sessionStorage.removeItem(FLAG);
    } catch {}
    setState((s) => (s ? { ...s, leaving: true } : s));
  }, []);

  // Vừa quay về từ Google: hiện tiếp màn chuyển cảnh.
  useEffect(() => {
    let kind: string | null = null;
    try {
      kind = sessionStorage.getItem(FLAG);
      sessionStorage.removeItem(FLAG);
    } catch {}
    if (kind !== "login" && kind !== "signup" && kind !== "logout") return;
    // Quay về trang đăng nhập nghĩa là Google chưa cho vào (hủy hoặc lỗi): không chào mừng.
    if (kind === "login" && window.location.pathname.startsWith("/auth")) return;
    const resumed = kind;
    const timer = setTimeout(() => begin(resumed, false), 0);
    return () => clearTimeout(timer);
  }, [begin]);

  // Trang được khôi phục từ bộ nhớ đệm khi bấm Quay lại: bỏ màn đang treo.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setState(null);
      try {
        sessionStorage.removeItem(FLAG); // bấm Quay lại từ trang Google: bỏ cờ chờ
      } catch {}
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  // Tắt màn: sau MIN_MS nếu đã sang trang mới (hoặc không cần chờ), nếu chưa thì chờ tới MAX_MS.
  const id = state?.id;
  const leaving = state?.leaving;
  useEffect(() => {
    if (id === undefined || leaving) return;
    const { startAt, startPath, waitNav } = meta.current;
    const ready = !waitNav || pathname !== startPath;
    const delay = Math.max(0, (ready ? MIN_MS : MAX_MS) - (Date.now() - startAt));
    const timer = setTimeout(() => setState((s) => (s && s.id === id ? { ...s, leaving: true } : s)), delay);
    return () => clearTimeout(timer);
  }, [id, leaving, pathname]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setState(null), EXIT_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  const api = useMemo(() => ({ play, arm, cancel }), [play, arm, cancel]);
  const copy = state ? COPY[state.kind] : null;

  return (
    <AuthTransitionContext.Provider value={api}>
      {children}
      {state && copy && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "fixed inset-0 z-[100] flex items-center justify-center px-6 backdrop-blur-2xl",
            state.leaving
              ? "animate-out fade-out fill-mode-forwards duration-500"
              : "animate-in fade-in duration-500 motion-reduce:animate-none",
          )}
          style={{
            backgroundColor: "var(--overlay-wash)",
            backgroundImage:
              "radial-gradient(40rem 30rem at 15% 10%, rgba(224,123,76,0.45), transparent 65%), radial-gradient(36rem 28rem at 90% 20%, rgba(244,190,130,0.55), transparent 65%), radial-gradient(40rem 30rem at 60% 100%, rgba(180,83,42,0.3), transparent 65%)",
          }}
        >
          <div className="animate-in zoom-in-95 slide-in-from-bottom-6 flex max-w-sm flex-col items-center gap-6 text-center duration-700 motion-reduce:animate-none">
            <div className="relative size-28">
              <span aria-hidden className="auth-ring absolute inset-0 rounded-full border-2 border-primary/40" />
              <span aria-hidden className="auth-ring absolute inset-0 rounded-full border-2 border-primary/30 [animation-delay:0.9s]" />
              <SmartImage
                src={TEAM_LOGO} fallback="A"
                alt="Logo nhóm ARIADNE"
                fit="contain"
                compact
                className="relative size-28 rounded-full bg-white/80 shadow-[0_14px_40px_rgba(120,60,30,0.25)]"
              />
            </div>
            <div className="space-y-2">
              <h2 className="text-3xl font-extrabold text-balance sm:text-4xl">{copy.title}</h2>
              <p className="leading-relaxed text-muted-foreground">{copy.sub}</p>
            </div>
            <div className="h-1.5 w-56 overflow-hidden rounded-full bg-primary/15" aria-hidden>
              <div key={state.id} className="auth-progress h-full w-full rounded-full bg-primary" />
            </div>
          </div>
        </div>
      )}
    </AuthTransitionContext.Provider>
  );
}
