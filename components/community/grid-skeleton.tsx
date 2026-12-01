import { Skeleton } from "@/components/ui/skeleton";

/** Khung chờ khi đang tải lưới hiện vật. */
export function GridSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải hiện vật"
      className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="glass space-y-2 overflow-hidden pb-3">
          <Skeleton className="aspect-[4/3] w-full rounded-none" />
          <Skeleton className="mx-3.5 h-4 w-3/4" />
          <Skeleton className="mx-3.5 h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}
