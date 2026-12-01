"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Trang lỗi của kho riêng: cho thử lại. */
export default function VaultError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[vault]", error);
  }, [error]);

  return (
    <div className="glass mx-auto max-w-md space-y-3 rounded-2xl p-6 text-center" role="alert">
      <h2 className="font-heading text-lg font-semibold">Không tải được kho riêng</h2>
      <p className="text-sm text-muted-foreground">Có lỗi xảy ra khi tải dữ liệu. Bạn hãy thử lại sau ít giây.</p>
      <Button type="button" onClick={reset}>
        <RefreshCw aria-hidden />
        Thử lại
      </Button>
    </div>
  );
}
