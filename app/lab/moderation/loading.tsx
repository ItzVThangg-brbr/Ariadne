import { Skeleton } from "@/components/ui/skeleton";

// Khung chờ khi đang tải dữ liệu kiểm duyệt.
export default function Loading() {
  return (
    <div className="space-y-4" role="status" aria-label="Đang tải">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <Skeleton className="h-9 w-80 max-w-full" />
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-36 w-full rounded-2xl" />
      ))}
    </div>
  );
}
