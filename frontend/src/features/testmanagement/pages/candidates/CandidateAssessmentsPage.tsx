import { candidateOverviewApi } from "@/features/testmanagement/api/candidateOverview.api";
import { CandidateAssessmentList } from "@/features/testmanagement/components/CandidateAssessmentList";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import {
  countByFilter,
  FILTER_LABEL,
  filterAssessments,
  type OverviewFilter,
  type OverviewSort,
  SORT_LABEL,
  sortAssessments,
} from "@/features/testmanagement/utils/candidateOverview.utils";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

const FILTERS: OverviewFilter[] = ["all", "active", "idle", "closed"];
const SORTS: OverviewSort[] = ["activity", "title", "people"];

export default function CandidateAssessmentsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filter =
    FILTERS.find((value) => value === params.get("filter")) ?? "all";
  const sort =
    SORTS.find((value) => value === params.get("sort")) ?? "activity";
  const query = params.get("q") ?? "";
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const overviewQuery = useQuery({
    queryKey: ["candidate-overview", "assessments"],
    queryFn: candidateOverviewApi.assessments,
    refetchInterval: 30000,
  });
  const items = useMemo(() => overviewQuery.data ?? [], [overviewQuery.data]);
  const counts = useMemo(() => countByFilter(items), [items]);
  const shown = useMemo(
    () => sortAssessments(filterAssessments(items, filter, query), sort),
    [items, filter, query, sort],
  );

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true });
  };
  const clear = () => setParams(new URLSearchParams(), { replace: true });
  const filtered = filter !== "all" || query.trim().length > 0;

  return (
    <MainLayout pathName={{ candidates: "Candidates" }}>
      <div className="space-y-5 pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Candidates</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pick an assessment to see its invite links and who took it.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((value) => (
            <Button
              key={value}
              size="sm"
              variant={filter === value ? "default" : "outline"}
              aria-pressed={filter === value}
              onClick={() => update({ filter: value === "all" ? null : value })}
            >
              {FILTER_LABEL[value]} ({counts[value]})
            </Button>
          ))}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search assessments"
                value={query}
                onChange={(event) => update({ q: event.target.value || null })}
                className="w-56 pl-8"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              Sort
              <select
                value={sort}
                onChange={(event) =>
                  update({
                    sort:
                      event.target.value === "activity"
                        ? null
                        : event.target.value,
                  })
                }
                className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
              >
                {SORTS.map((value) => (
                  <option key={value} value={value}>
                    {SORT_LABEL[value]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {overviewQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : overviewQuery.isError ? (
          <Card className="space-y-3 p-6">
            <p className="text-sm text-destructive">
              {getAssessmentErrorMessage(
                overviewQuery.error,
                "Could not load the assessments.",
              )}
            </p>
            <div>
              <Button variant="outline" onClick={() => overviewQuery.refetch()}>
                Try again
              </Button>
            </div>
          </Card>
        ) : items.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="font-medium">No published assessment yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Publish an assessment, then create invite links for it.
            </p>
          </Card>
        ) : shown.length === 0 ? (
          <Card className={cn("p-8 text-center")}>
            <p className="font-medium">No assessment matches</p>
            {filtered && (
              <div className="mt-3 flex justify-center">
                <Button variant="outline" size="sm" onClick={clear}>
                  Clear filters
                </Button>
              </div>
            )}
          </Card>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Showing {shown.length} of {items.length}{" "}
              {items.length === 1 ? "assessment" : "assessments"}
            </p>
            <CandidateAssessmentList
              items={shown}
              nowMs={nowMs}
              onOpen={(item) =>
                navigate("/assessments/" + item.assessmentId + "?tab=links")
              }
            />
          </>
        )}
      </div>
    </MainLayout>
  );
}
