"use client";

import { usePathname } from "next/navigation";

/**
 * Hiệu ứng hiện dần, trượt nhẹ lên mỗi khi chuyển trang.
 * `key` theo đường dẫn để khối được dựng lại và chạy hiệu ứng lần nữa.
 * Không giữ transform sau khi chạy xong, nên các phần tử fixed/sticky bên trong vẫn đúng vị trí.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out motion-reduce:animate-none">
      {children}
    </div>
  );
}
