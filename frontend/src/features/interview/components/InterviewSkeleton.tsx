import { Skeleton } from "@/shared/components/ui/skeleton";

type Props = {
  label: string;
  layout?: "table" | "detail";
  rows?: number;
};

export function InterviewSkeleton({ label, layout = "table", rows = 5 }: Props) {
  return (
    <div role="status" className="motion-reduce:[&_[data-slot=skeleton]]:animate-none">
      <span className="sr-only">{label}</span>
      {layout === "detail" ? (
        <div aria-hidden="true" className="space-y-5 py-4">
          <Skeleton className="h-7 w-2/5" />
          <div className="grid gap-5 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-1/3" />
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      ) : (
        <div aria-hidden="true" className="divide-y">
          <div className="hidden grid-cols-[2fr_1.4fr_1fr_1fr_2rem] gap-5 bg-muted/40 px-6 py-4 md:grid">
            {["w-20", "w-16", "w-20", "w-16"].map((width, index) => (
              <Skeleton key={index} className={`h-3 max-w-full ${width}`} />
            ))}
          </div>
          {Array.from({ length: rows }, (_, index) => (
            <div key={index} className="grid grid-cols-[1fr_auto] items-center gap-3 p-4 md:grid-cols-[2fr_1.4fr_1fr_1fr_2rem] md:gap-5 md:px-6">
              <div className="space-y-2">
                <Skeleton className={index % 2 ? "h-4 w-3/5" : "h-4 w-4/5"} />
                <Skeleton className="h-3 w-2/5" />
              </div>
              <Skeleton className="hidden h-4 w-4/5 md:block" />
              <Skeleton className="hidden h-4 w-1/3 md:block" />
              <Skeleton className="hidden h-5 w-2/3 rounded-full md:block" />
              <Skeleton className="size-8" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
