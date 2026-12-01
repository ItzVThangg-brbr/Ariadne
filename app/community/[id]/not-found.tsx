import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="glass-strong mx-auto max-w-md space-y-3 rounded-2xl p-6 text-center">
      <h1 className="text-2xl font-bold">Không tìm thấy hiện vật</h1>
      <p className="text-muted-foreground">
        Hiện vật này không tồn tại, đã bị gỡ hoặc bạn chưa có quyền xem.
      </p>
      <Link href="/community" className={buttonVariants({ size: "lg" })}>
        Về trang cộng đồng
      </Link>
    </div>
  );
}
