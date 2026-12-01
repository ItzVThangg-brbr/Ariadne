import { Skeleton } from "@/components/ui/skeleton";

// Khung chờ khi tải trang hồ sơ.
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5" aria-busy="true" aria-label="Đang tải hồ sơ">
      <Skeleton className="h-9 w-56" />
      <div className="glass-strong space-y-4 rounded-2xl p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <Skeleton className="size-14 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-52" />
          </div>
        </div>
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
      <div className="glass space-y-3 rounded-2xl p-4 sm:p-6">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    </div>
  );
}
