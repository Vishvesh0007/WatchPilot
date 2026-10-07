import { cn } from "@/lib/utils";

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {}

export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      className={cn(
        "animate-pulse bg-surface-2 border border-border/50 rounded-card",
        className
      )}
      {...props}
    />
  );
}

export function MediaCardSkeleton() {
  return (
    <div className="flex flex-col gap-2.5 w-full">
      <Skeleton className="w-full aspect-[2/3] rounded-poster" />
      <Skeleton className="h-4 w-3/4 rounded" />
      <Skeleton className="h-3 w-1/2 rounded" />
      <div className="flex gap-1.5 mt-1">
        <Skeleton className="h-5 w-16 rounded-chip" />
        <Skeleton className="h-5 w-12 rounded-chip" />
      </div>
    </div>
  );
}
