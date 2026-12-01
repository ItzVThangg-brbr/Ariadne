"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Khối báo lỗi tải dữ liệu, có nút thử lại (tải lại phần dữ liệu của trang). */
export function ErrorPanel({ message }: { message: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div role="alert" className="glass flex flex-col items-center gap-3 p-8 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
      <Button variant="outline" size="lg" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
        <RefreshCw className={pending ? "animate-spin" : undefined} /> Thử lại
      </Button>
    </div>
  );
}
