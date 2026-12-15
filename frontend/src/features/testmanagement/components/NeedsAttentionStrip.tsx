import { candidateAttentionApi } from "@/features/testmanagement/api/candidateAttention.api";
import {
  attentionItemKey,
  attentionPath,
  attentionText,
} from "@/features/testmanagement/utils/candidateAttention.utils";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

const ATTENTION_QUERY_KEY = ["candidate-overview", "attention"];
const REFRESH_MS = 60000;

export function NeedsAttentionStrip({ nowMs }: { nowMs: number }) {
  const attentionQuery = useQuery({
    queryKey: ATTENTION_QUERY_KEY,
    queryFn: candidateAttentionApi.needsAttention,
    refetchInterval: REFRESH_MS,
    retry: false,
  });
  const items = attentionQuery.data ?? [];

  return (
    <section aria-labelledby="needs-attention-title">
      <Card className="gap-2 p-4">
        <h2 id="needs-attention-title" className="text-sm font-semibold">
          Needs attention
        </h2>
        {attentionQuery.isLoading ? (
          <Skeleton className="h-5 w-72" />
        ) : attentionQuery.isError ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="text-muted-foreground">
              Could not check what needs attention.
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => attentionQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing needs your attention right now.
          </p>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {items.map((item) => (
              <li
                key={attentionItemKey(item)}
                className="flex flex-wrap gap-x-2"
              >
                <Link
                  to={attentionPath(item)}
                  className="font-medium hover:text-primary hover:underline"
                >
                  {item.assessmentTitle}
                </Link>
                <span className="text-muted-foreground">
                  {attentionText(item, nowMs)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
