import type { Metadata } from "next";
import { AuthTabs } from "@/components/auth/auth-tabs";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function AuthPage({ searchParams }: PageProps<"/auth">) {
  const { tab } = await searchParams;

  return (
    <div className="glass-strong animate-in fade-in slide-in-from-bottom-4 mx-auto mt-4 w-full max-w-md rounded-[2rem] p-6 duration-700 motion-reduce:animate-none sm:mt-8 sm:p-9">
      <AuthTabs initialTab={tab === "register" ? "register" : "login"} />
    </div>
  );
}
