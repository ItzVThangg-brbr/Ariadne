"use client";

import { Button } from "@/components/ui/button";

// Hiện khi trang hồ sơ gặp lỗi bất ngờ; cho phép thử lại.
export default function ProfileError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="glass mx-auto mt-6 max-w-md space-y-3 p-6 text-center">
      <h2 className="text-lg font-semibold">Không mở được hồ sơ</h2>
      <p className="text-sm text-muted-foreground">Có lỗi xảy ra khi tải trang. Bạn thử lại giúp nhé.</p>
      <Button onClick={reset}>Thử lại</Button>
    </div>
  );
}
