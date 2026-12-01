"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthTransition } from "@/components/auth-transition";
import { FormField } from "@/components/form-field";
import { SmartImage } from "@/components/smart-image";
import { TEAM_LOGO } from "@/lib/site-content";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import {
  PASSWORD_HINT,
  forgotSchema,
  loginSchema,
  registerSchema,
  type ForgotValues,
  type LoginValues,
  type RegisterValues,
} from "@/lib/validators";

// Kiểu dùng chung cho ô nhập và nút để cả trang đồng bộ.
const fieldClass = "h-12 bg-white/80 px-5 text-base";
const submitClass = "h-12 w-full rounded-full text-base font-bold";
// Nút tab tự có nền và bóng khi được chọn; tắt hết để chỉ còn viên trắng trượt (nền và bóng đi cùng nhau).
// Hai lớp "group-data-[variant=default]/tabs-list" là để ghi đè đúng lớp bóng gốc của component.
const tabTriggerClass =
  "z-10 rounded-full border-transparent text-sm font-bold transition-colors duration-300 data-active:bg-transparent data-active:text-primary data-active:shadow-none group-data-[variant=default]/tabs-list:data-active:shadow-none";

/** Trả về client Supabase, hoặc báo lỗi nếu chưa điền .env.local. */
function useSupabase() {
  return () => {
    if (!isSupabaseConfigured) {
      toast.error("Chưa cấu hình Supabase. Hãy điền .env.local rồi khởi động lại.");
      return null;
    }
    return createClient();
  };
}

function GoogleButton() {
  const getClient = useSupabase();
  const { play, cancel } = useAuthTransition();

  async function onClick() {
    const supabase = getClient();
    if (!supabase) return;
    // Trang sắp rời sang Google rồi quay về, nên nhớ để màn chuyển cảnh hiện tiếp khi quay lại.
    play("login", { persist: true });
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback` },
    });
    if (error) {
      cancel();
      toast.error(error.message);
    }
  }

  return (
    <Button type="button" variant="outline" className={cn(submitClass, "gap-3 bg-white/80 hover:bg-white")} size="lg" onClick={onClick}>
      <GoogleLogo /> Tiếp tục với Google
    </Button>
  );
}

/** Logo Google chính thức (4 màu). */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function LoginForm({ onForgot }: { onForgot: () => void }) {
  const router = useRouter();
  const getClient = useSupabase();
  const { play } = useAuthTransition();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values: LoginValues) {
    const supabase = getClient();
    if (!supabase) return;
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) return toast.error("Email hoặc mật khẩu không đúng.");
    play("login");
    router.replace("/community");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormField label="Email" htmlFor="login-email" error={errors.email?.message}>
        <Input id="login-email" className={fieldClass} placeholder="Ví dụ: ten@gmail.com" type="email" autoComplete="email" spellCheck={false} {...register("email")} />
      </FormField>
      <FormField label="Mật khẩu" htmlFor="login-password" error={errors.password?.message}>
        <Input id="login-password" className={fieldClass} placeholder="Nhập mật khẩu của bạn" type="password" autoComplete="current-password" {...register("password")} />
      </FormField>
      <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onForgot}>
        Quên mật khẩu?
      </Button>
      <Button type="submit" size="lg" className={submitClass} disabled={isSubmitting}>
        Đăng nhập
      </Button>
    </form>
  );
}

function RegisterForm() {
  const router = useRouter();
  const getClient = useSupabase();
  const { play } = useAuthTransition();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { wantsExpert: false },
  });

  async function onSubmit(values: RegisterValues) {
    const supabase = getClient();
    if (!supabase) return;
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        // Trigger handle_new_user trong schema.sql đọc 2 trường này để tạo profile.
        // wants_expert chỉ GHI NHẬN yêu cầu; vai trò vẫn là member cho tới khi cấp tay.
        data: { display_name: values.displayName, wants_expert: values.wantsExpert },
        emailRedirectTo: `${location.origin}/auth/callback`,
      },
    });
    if (error) return toast.error(error.message);
    if (data.session) {
      play("signup");
      router.replace("/community");
      router.refresh();
    } else {
      toast.success("Đã gửi email xác nhận. Hãy kiểm tra hộp thư rồi đăng nhập.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormField label="Tên hiển thị" htmlFor="reg-name" error={errors.displayName?.message}>
        <Input id="reg-name" className={fieldClass} placeholder="Ví dụ: Nguyễn Văn A" autoComplete="nickname" {...register("displayName")} />
      </FormField>
      <FormField label="Email" htmlFor="reg-email" error={errors.email?.message}>
        <Input id="reg-email" className={fieldClass} placeholder="Ví dụ: ten@gmail.com" type="email" autoComplete="email" spellCheck={false} {...register("email")} />
      </FormField>
      <FormField label="Mật khẩu" htmlFor="reg-password" error={errors.password?.message}>
        <Input id="reg-password" className={fieldClass} placeholder="Ví dụ: Ariadne2026" type="password" autoComplete="new-password" {...register("password")} />
        <p className="text-xs text-muted-foreground">{PASSWORD_HINT}</p>
      </FormField>
      <FormField label="Nhập lại mật khẩu" htmlFor="reg-confirm" error={errors.confirmPassword?.message}>
        <Input id="reg-confirm" className={fieldClass} placeholder="Gõ lại đúng mật khẩu ở trên" type="password" autoComplete="new-password" {...register("confirmPassword")} />
      </FormField>
      <div className="flex items-start gap-2">
        <Controller
          control={control}
          name="wantsExpert"
          render={({ field }) => (
            <Checkbox
              id="reg-expert"
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked)}
              className="mt-0.5"
            />
          )}
        />
        <Label htmlFor="reg-expert" className="leading-snug font-normal">
          Tôi là nhà khảo cổ (cần xác minh)
        </Label>
      </div>
      <p className="text-xs text-muted-foreground">
        Ô này chỉ ghi nhận yêu cầu. Quyền nhà khảo cổ sẽ được cấp sau khi dự án xác minh.
      </p>
      <Button type="submit" size="lg" className={submitClass} disabled={isSubmitting}>
        Tạo tài khoản
      </Button>
    </form>
  );
}

function ForgotForm({ onBack }: { onBack: () => void }) {
  const getClient = useSupabase();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({ resolver: zodResolver(forgotSchema) });

  async function onSubmit({ email }: ForgotValues) {
    const supabase = getClient();
    if (!supabase) return;
    // Sau khi bấm link trong email, người dùng vào /profile/edit để đặt mật khẩu mới.
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${location.origin}/auth/callback?next=/profile/edit`,
    });
    if (error) return toast.error(error.message);
    toast.success("Nếu email tồn tại, liên kết đặt lại mật khẩu đã được gửi.");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <p className="text-sm text-muted-foreground">Nhập email để nhận liên kết đặt lại mật khẩu.</p>
      <FormField label="Email" htmlFor="forgot-email" error={errors.email?.message}>
        <Input id="forgot-email" className={fieldClass} placeholder="Ví dụ: ten@gmail.com" type="email" autoComplete="email" spellCheck={false} {...register("email")} />
      </FormField>
      <Button type="submit" size="lg" className={submitClass} disabled={isSubmitting}>
        Gửi liên kết
      </Button>
      <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onBack}>
        ← Quay lại đăng nhập
      </Button>
    </form>
  );
}

const Brand = () => (
  <span translate="no" className="text-primary">
    ARIADNE
  </span>
);

export function AuthTabs({ initialTab }: { initialTab: "login" | "register" }) {
  const [tab, setTab] = useState<string>(initialTab);
  const [forgot, setForgot] = useState(false);

  // Đo chiều cao biểu mẫu để khung co giãn mượt khi đổi giữa đăng nhập và đăng ký.
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelHeight, setPanelHeight] = useState<number>();
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setPanelHeight(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const header =
    tab === "register"
      ? {
          title: (
            <>
              Chào bạn mới đến với <Brand />
            </>
          ),
          sub: "Tạo tài khoản để cùng khám phá, đóng góp và gìn giữ di sản.",
        }
      : forgot
        ? { title: <>Quên mật khẩu?</>, sub: "Đừng lo, chúng tôi sẽ gửi liên kết giúp bạn đặt lại ngay." }
        : {
            title: (
              <>
                Chào mừng trở lại với <Brand />
              </>
            ),
            sub: "Đăng nhập để tiếp tục hành trình khám phá di sản cùng chúng tôi.",
          };

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <SmartImage
          src={TEAM_LOGO} fallback="A"
          alt="Logo nhóm ARIADNE"
          fit="contain"
          compact
          className="size-20 rounded-full bg-white/70 shadow-[0_8px_24px_rgba(120,60,30,0.15)]"
        />
        {/* key đổi theo nội dung để tiêu đề hiện lại mượt mỗi lần chuyển tab */}
        <div key={`${tab}-${forgot}`} className="animate-in fade-in slide-in-from-bottom-2 space-y-1.5 duration-500 motion-reduce:animate-none">
          <h1 className="text-2xl font-extrabold text-balance sm:text-3xl">{header.title}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{header.sub}</p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => { setTab(String(v)); setForgot(false); }}>
        <TabsList className="relative grid w-full grid-cols-2 rounded-full border border-white/80 bg-white/50 p-1 group-data-horizontal/tabs:h-12">
          {/* Viên trắng trượt qua lại giữa hai tab */}
          <span
            aria-hidden
            className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-white shadow-[0_4px_14px_rgba(120,60,30,0.18)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{ transform: tab === "register" ? "translateX(100%)" : "translateX(0)" }}
          />
          <TabsTrigger
            value="login"
            className={tabTriggerClass}
          >
            Đăng nhập
          </TabsTrigger>
          <TabsTrigger
            value="register"
            className={tabTriggerClass}
          >
            Đăng ký
          </TabsTrigger>
        </TabsList>

        {/* Chiều cao khung đổi mượt theo biểu mẫu; biểu mẫu mới trượt vào từ phía của tab vừa chọn */}
        <div
          style={{ height: panelHeight }}
          className="-mx-1 -my-1 overflow-hidden px-1 py-1 transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        >
          <div ref={panelRef}>
            <TabsContent
              key={`${tab}-${forgot}`}
              value={tab}
              className={cn(
                "animate-in fade-in pt-4 duration-500 motion-reduce:animate-none",
                tab === "register" ? "slide-in-from-right-8" : "slide-in-from-left-8",
              )}
            >
              {tab === "register" ? (
                <RegisterForm />
              ) : forgot ? (
                <ForgotForm onBack={() => setForgot(false)} />
              ) : (
                <LoginForm onForgot={() => setForgot(true)} />
              )}
            </TabsContent>
          </div>
        </div>
      </Tabs>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> hoặc <span className="h-px flex-1 bg-border" />
      </div>
      <GoogleButton />
    </div>
  );
}
