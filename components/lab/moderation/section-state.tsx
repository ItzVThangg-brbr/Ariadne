"use client";

import { useRouter } from "next/navigation";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Trạng thái trống của một danh sách. */
export function EmptyState({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="glass flex flex-col items-center gap-2 p-8 text-center">
      <div className="text-muted-foreground [&_svg]:size-8" aria-hidden>
        {icon}
      </div>
      <p className="font-medium">{title}</p>
      {hint && <p className="max-w-md text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Lỗi tải một danh sách, kèm nút thử lại (tải lại dữ liệu từ server). */
export function ErrorState({ message }: { message: string }) {
  const router = useRouter();
  return (
    <div role="alert" className="glass flex flex-col items-center gap-3 p-8 text-center">
      <AlertTriangle className="size-8 text-destructive" aria-hidden />
      <p className="font-medium">Không tải được dữ liệu</p>
      <p className="max-w-md text-sm text-muted-foreground">{message}</p>
      <Button variant="outline" onClick={() => router.refresh()}>
        <RefreshCw /> Thử lại
      </Button>
    </div>
  );
}
