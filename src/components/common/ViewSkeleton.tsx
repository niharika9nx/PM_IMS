export function ViewSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading view"
      className="flex flex-col gap-5 animate-view-enter"
    >
      {/* Top asymmetric KPI skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-12 lg:col-span-5 h-48 sm:h-52 rounded-[28px] skeleton-shimmer" />
        <div className="md:col-span-6 lg:col-span-4 h-48 sm:h-52 rounded-[28px] skeleton-shimmer" />
        <div className="md:col-span-6 lg:col-span-3 flex flex-col gap-4">
          <div className="flex-1 min-h-[96px] rounded-[28px] skeleton-shimmer" />
          <div className="flex-1 min-h-[96px] rounded-[28px] skeleton-shimmer" />
        </div>
      </div>

      {/* Main content card skeleton */}
      <div className="bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] p-5 sm:p-7 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <div className="h-6 w-48 rounded-full skeleton-shimmer" />
          <div className="h-9 w-28 rounded-full skeleton-shimmer" />
        </div>
        <div className="flex flex-col gap-3 pt-2">
          <div className="h-11 w-full rounded-2xl skeleton-shimmer" />
          <div className="h-11 w-full rounded-2xl skeleton-shimmer" />
          <div className="h-11 w-full rounded-2xl skeleton-shimmer" />
          <div className="h-11 w-5/6 rounded-2xl skeleton-shimmer" />
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading section"
      className="bg-[#FAF9F5] border border-[#DFDCD2] rounded-[28px] p-5 sm:p-7 flex flex-col gap-4 animate-view-enter"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-2">
          <div className="h-6 w-52 rounded-full skeleton-shimmer" />
          <div className="h-3.5 w-36 rounded-full skeleton-shimmer" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-28 rounded-full skeleton-shimmer" />
          <div className="h-9 w-28 rounded-full skeleton-shimmer" />
        </div>
      </div>
      <div className="flex flex-col gap-3 pt-2">
        <div className="h-12 w-full rounded-2xl skeleton-shimmer" />
        <div className="h-12 w-full rounded-2xl skeleton-shimmer" />
        <div className="h-12 w-full rounded-2xl skeleton-shimmer" />
        <div className="h-12 w-full rounded-2xl skeleton-shimmer" />
        <div className="h-12 w-4/5 rounded-2xl skeleton-shimmer" />
      </div>
    </div>
  );
}
