import { MediaCardSkeleton, Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-8 animate-in fade-in duration-150">
      {/* Top Hero / Decision Strip Skeleton */}
      <div className="w-full h-44 sm:h-52 rounded-dialog bg-surface-2/60 border border-border p-6 flex flex-col justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-48 rounded" />
          <Skeleton className="h-4 w-72 rounded" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-8 w-24 rounded-chip" />
          <Skeleton className="h-8 w-24 rounded-chip" />
          <Skeleton className="h-8 w-28 rounded-chip" />
          <Skeleton className="h-8 w-36 rounded-ctl ml-auto" />
        </div>
      </div>

      {/* Grid Header Skeleton */}
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-36 rounded" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-20 rounded-chip" />
          <Skeleton className="h-8 w-20 rounded-chip" />
        </div>
      </div>

      {/* Catalog Cards Grid Skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
        {Array.from({ length: 12 }).map((_, i) => (
          <MediaCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
