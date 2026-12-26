import { SkeletonBox, TableSkeleton } from "../components/skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <SkeletonBox className="h-6 w-48" />
        <SkeletonBox className="h-10 w-40 rounded-lg" />
      </div>
      <div className="flex gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonBox key={i} className="h-10 w-28 rounded-lg" />
        ))}
      </div>
      <TableSkeleton rows={5} cols={8} />
    </div>
  );
}
