import { SkeletonBox, TableSkeleton } from "../components/skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-8">
      <SkeletonBox className="h-6 w-64" />
      <div className="flex gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <SkeletonBox key={i} className="h-10 w-28 rounded-lg" />
        ))}
      </div>
      <TableSkeleton rows={6} cols={7} />
    </div>
  );
}
