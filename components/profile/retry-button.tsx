"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Nút "Thử lại" cho vùng dữ liệu tải lỗi: tải lại dữ liệu của trang hiện tại. */
export function RetryButton({ label = "Thử lại" }: { label?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button variant="outline" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
      {pending && <Loader2 className="animate-spin" aria-hidden />}
      {label}
    </Button>
  );
}
