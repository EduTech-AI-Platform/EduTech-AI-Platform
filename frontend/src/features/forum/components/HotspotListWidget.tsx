import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Flame, MessageSquare } from "lucide-react";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { forumApi } from "../api/forum.api";
import { HOTSPOT_MIN_STUCK_COUNT } from "./ForumWorkspaceShell";

export function HotspotListWidget() {
  const navigate = useNavigate();

  const hotspotsQuery = useQuery({
    queryKey: ["forum", "questions", "open-hotspots-widget", HOTSPOT_MIN_STUCK_COUNT],
    queryFn: () =>
      forumApi.getQuestions({
        status: "OPEN",
        minStuckCount: HOTSPOT_MIN_STUCK_COUNT,
        sort: "most_stuck",
        page: 0,
        size: 5,
      }),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const items = hotspotsQuery.data?.items ?? [];

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-xs">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Flame className="h-4 w-4 text-rose-500" />
          <h2 className="text-sm font-semibold text-foreground">Điểm nóng cần gỡ gấp</h2>
        </div>
        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-rose-700 dark:bg-rose-950 dark:text-rose-300">
          {items.length}
        </span>
      </div>

      {hotspotsQuery.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
          Hiện chưa có điểm nóng OPEN nào (≥{HOTSPOT_MIN_STUCK_COUNT} học viên cùng kẹt).
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => navigate(`/forum/${q.id}`)}
              className="w-full rounded-xl border border-rose-200/70 bg-rose-50/40 p-2.5 text-left transition hover:border-rose-300 hover:bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/20"
            >
              <p className="line-clamp-2 text-xs font-semibold leading-snug text-foreground">
                {q.title}
              </p>
              <div className="mt-1.5 flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                  <Flame className="h-3 w-3" />
                  {q.stuckCount} mắc kẹt
                </span>
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <MessageSquare className="h-3 w-3" />
                  {q.answerCount} trả lời
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

