import { candidateOverviewApi } from "@/features/testmanagement/api/candidateOverview.api";
import { CandidateAssessmentList } from "@/features/testmanagement/components/CandidateAssessmentList";
import { NeedsAttentionStrip } from "@/features/testmanagement/components/NeedsAttentionStrip";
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
import { PaginationFooter } from "@/shared/components/datatable/table/PaginationFooter";
import { cn } from "@/shared/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { Activity, Search, Users, ClipboardCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

const FILTERS: OverviewFilter[] = ["all", "active", "idle", "closed"];
const SORTS: OverviewSort[] = ["activity", "title", "people"];
const PAGE_SIZE = 8;

export default function CandidateAssessmentsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const filter =
    FILTERS.find((value) => value === params.get("filter")) ?? "all";
  const sort =
    SORTS.find((value) => value === params.get("sort")) ?? "activity";
  const query = params.get("q") ?? "";
  const requestedPage = Number(params.get("page") ?? 0);
  const page = Number.isInteger(requestedPage) && requestedPage >= 0 ? requestedPage : 0;
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const overviewQuery = useQuery({
    queryKey: ["candidate-overview", "assessments", page],
    queryFn: () => candidateOverviewApi.assessments(page, PAGE_SIZE),
    refetchInterval: 30000,
  });
  const items = useMemo(() => overviewQuery.data?.content ?? [], [overviewQuery.data]);
  const counts = useMemo(() => countByFilter(items), [items]);
  const shown = useMemo(
    () => sortAssessments(filterAssessments(items, filter, query), sort),
    [items, filter, query, sort],
  );
  const totalPages = Math.max(1, overviewQuery.data?.totalPages ?? 1);
  const safePage = overviewQuery.data?.number ?? page;
  const totalItems = overviewQuery.data?.totalElements ?? 0;
  const joinedCount = items.reduce((total, item) => total + item.joined, 0);
  const activeLinkCount = items.reduce((total, item) => total + item.activeLinks, 0);

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    if (!("page" in changes)) next.delete("page");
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
      <div className="space-y-6 pb-6">
        <section className="rounded-xl border bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Assessment management</p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">Candidates</h1>
              <p className="mt-1 text-sm text-muted-foreground">Find an assessment to manage its invite links, monitor participation, and review candidate progress.</p>
            </div>
            <div className="grid min-w-[280px] grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-lg border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Assessments</p><p className="mt-1 text-lg font-semibold tabular-nums">{totalItems}</p></div>
              <div className="rounded-lg border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Active links</p><p className="mt-1 text-lg font-semibold tabular-nums">{activeLinkCount}</p></div>
              <div className="rounded-lg border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Candidates</p><p className="mt-1 text-lg font-semibold tabular-nums">{joinedCount}</p></div>
            </div>
          </div>
        </section>

        <NeedsAttentionStrip nowMs={nowMs} />

        <Card className="gap-0 overflow-hidden p-0 py-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
            <div><h2 className="font-semibold">Assessment list</h2><p className="mt-0.5 text-sm text-muted-foreground">Search and filter assessments by link activity.</p></div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter assessments">
              {FILTERS.map((value) => <Button key={value} size="sm" variant={filter === value ? "default" : "outline"} aria-pressed={filter === value} onClick={() => update({ filter: value === "all" ? null : value })}>{FILTER_LABEL[value]} <span className="ml-1 tabular-nums opacity-75">{counts[value]}</span></Button>)}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 bg-muted/20 px-5 py-3">
            <div className="relative min-w-52 flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Search assessments" placeholder="Search by assessment name" value={query} onChange={(event) => update({ q: event.target.value || null })} className="h-10 bg-background pl-9" />
            </div>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              Sort
              <select
                value={sort}
                onChange={(event) => update({ sort: event.target.value === "activity" ? null : event.target.value })}
                className="h-10 rounded-md border bg-background px-3 text-sm text-foreground"
              >
                {SORTS.map((value) => <option key={value} value={value}>{SORT_LABEL[value]}</option>)}
              </select>
            </label>
            <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground"><Activity className="h-4 w-4" />Updates automatically</div>
          </div>

          {overviewQuery.isLoading ? (
            <div className="space-y-3 p-5"><Skeleton className="h-28 w-full" /><Skeleton className="h-28 w-full" /></div>
          ) : overviewQuery.isError ? (
            <Card className="m-5 space-y-3 p-6"><p className="text-sm text-destructive">{getAssessmentErrorMessage(overviewQuery.error, "Could not load the assessments.")}</p><Button variant="outline" onClick={() => overviewQuery.refetch()}>Try again</Button></Card>
          ) : items.length === 0 ? (
            <div className="p-10 text-center"><ClipboardCheck className="mx-auto h-8 w-8 text-muted-foreground" /><p className="mt-3 font-medium">No published assessments yet</p><p className="mt-1 text-sm text-muted-foreground">Publish an assessment, then create invite links for it.</p></div>
          ) : shown.length === 0 ? (
            <div className={cn("p-10 text-center")}><Users className="mx-auto h-8 w-8 text-muted-foreground" /><p className="mt-3 font-medium">No assessment matches</p>{filtered && <Button variant="outline" size="sm" className="mt-3" onClick={clear}>Clear filters</Button>}</div>
          ) : (
            <>
              <div className="px-5 pt-4"><p className="text-sm text-muted-foreground">Showing page {safePage + 1} of {totalPages} · {totalItems} assessments total</p></div>
              <div className="p-5 pt-3">{shown.length > 0 ? <CandidateAssessmentList items={shown} nowMs={nowMs} onOpen={(item) => navigate("/candidates/" + item.assessmentId, { state: { returnTo: location.pathname + location.search } })} /> : <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No assessment on this page matches the selected filters.</div>}</div>
              <PaginationFooter page={safePage} totalPages={totalPages} totalItems={totalItems} itemLabel="assessments" onPageChange={(nextPage) => update({ page: nextPage > 0 ? String(nextPage) : null })} />
            </>
          )}
        </Card>
      </div>
    </MainLayout>
  );
}
