import { Skeleton } from "@/components/ui/skeleton";

// Khung chờ khi đang tải hiện vật: cùng bố cục với trang thật.
export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Đang tải hiện vật">
      <Skeleton className="h-5 w-40" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-3 lg:col-start-1 lg:row-start-1">
          <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
          <div className="flex gap-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="size-16 rounded-lg sm:size-20" />
            ))}
          </div>
        </div>
        <div className="space-y-3 rounded-2xl p-4 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-10 w-full" />
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-5 w-full" />
          ))}
        </div>
        <Skeleton className="h-48 w-full rounded-2xl lg:col-start-1 lg:row-start-2" />
      </div>
    </div>
  );
}
