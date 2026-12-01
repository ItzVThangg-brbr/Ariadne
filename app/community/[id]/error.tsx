"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";

// Lỗi khi tải hiện vật (mạng, CSDL...): báo thân thiện và cho thử lại.
export default function Error({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="glass-strong mx-auto max-w-md space-y-3 rounded-2xl p-6 text-center">
      <h1 className="text-2xl font-bold">Không tải được hiện vật</h1>
      <p className="text-muted-foreground">Có lỗi khi tải trang. Vui lòng kiểm tra kết nối và thử lại.</p>
      <div className="flex justify-center gap-2">
        <Button size="lg" onClick={() => unstable_retry()}>
          Thử lại
        </Button>
        <Link href="/community" className={buttonVariants({ variant: "outline", size: "lg" })}>
          Về cộng đồng
        </Link>
      </div>
    </div>
  );
}
