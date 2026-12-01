import { Skeleton } from "@/components/ui/skeleton";

// Khung chờ khi tải trang đóng góp.
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5" aria-busy="true" aria-label="Đang tải form đóng góp">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-4 w-full max-w-md" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-56 w-full rounded-2xl" />
      <Skeleton className="h-56 w-full rounded-2xl" />
    </div>
  );
}
