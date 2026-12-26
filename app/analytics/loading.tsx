import { SkeletonBox } from "../components/skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-8">
      <SkeletonBox className="h-6 w-56" />
      <div className="grid grid-cols-4 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-xl p-6 animate-pulse h-36"
            style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}
          >
            <div className="h-10 w-10 bg-[#F4F6F8] rounded-lg mb-4" />
            <div className="h-7 bg-[#F4F6F8] rounded w-1/2 mb-2" />
            <div className="h-3 bg-[#F4F6F8] rounded w-3/4" />
          </div>
        ))}
      </div>
      <SkeletonBox className="h-64 rounded-xl" />
      <div className="grid grid-cols-2 gap-6">
        <SkeletonBox className="h-72 rounded-xl" />
        <SkeletonBox className="h-72 rounded-xl" />
      </div>
    </div>
  );
}
