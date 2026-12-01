import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

/** Trang 404 chung cho mọi đường dẫn không tồn tại. */
export default function NotFound() {
  return (
    <div className="px-4 py-16">
      <div className="glass-strong mx-auto max-w-md space-y-3 rounded-2xl p-6 text-center">
        <h1 className="text-2xl font-bold">Không tìm thấy trang</h1>
        <p className="text-muted-foreground">Đường dẫn này không tồn tại hoặc đã được di chuyển.</p>
        <Link href="/" className={buttonVariants({ size: "lg" })}>
          Về trang chủ
        </Link>
      </div>
    </div>
  );
}
