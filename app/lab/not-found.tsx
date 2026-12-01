import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

/** 404 trong khu /lab (ví dụ hiện vật trong kho riêng không tồn tại). */
export default function LabNotFound() {
  return (
    <div className="glass-strong mx-auto max-w-md space-y-3 rounded-2xl p-6 text-center">
      <h1 className="text-2xl font-bold">Không tìm thấy nội dung</h1>
      <p className="text-muted-foreground">
        Mục này không tồn tại, đã bị xóa hoặc bạn chưa có quyền xem.
      </p>
      <Link href="/lab/vault" className={buttonVariants({ size: "lg" })}>
        Về kho riêng
      </Link>
    </div>
  );
}
