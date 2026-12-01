import { Skeleton } from "@/components/ui/skeleton";

/** Khung chờ cho kho riêng và trang sửa hiện vật. */
export default function VaultLoading() {
  return (
    <div className="space-y-4" role="status" aria-label="Đang tải kho riêng">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-9 w-72 max-w-full" />
      <div className="flex gap-2">
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-8 w-20" />
      </div>
      <div className="glass space-y-3 rounded-2xl p-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}
