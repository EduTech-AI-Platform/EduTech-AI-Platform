import { createLearnerReviewHttpGateway } from "../../api/learner_review_http.api";
import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  BookOpen,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ListChecks,
  LoaderCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  RotateCcw,
  Clock3,
  Filter,
  SlidersHorizontal,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ReviewStitchLayout } from "../../components/peer-review/ReviewStitchLayout";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { AssignedReviewCard } from "../../components/peer-review/AssignedReviewCard";
import {
  ReviewGuideDialog,
} from "../../components/peer-review/ReviewPreviewDialogs";
import { useAssignedReviews } from "../../hooks/useAssignedReviews";
import { formatAssessmentDate } from "../../utils/assessment.utils";
import type { AssignedReviewsPreviewGateway } from "../../types/assigned_review";

const PAGE_SIZE = 5;
function searchable(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}
function ReviewStat({
  title,
  count,
  note,
  unit = "active submissions",
  icon: Icon,
  tone = "blue",
}: {
  title: string;
  count: number;
  note: string;
  unit?: string;
  icon: LucideIcon;
  tone?: "blue" | "indigo" | "green";
}) {
  return (
    <Card
      className="review-stitch-stat relative overflow-hidden rounded-lg border-0 bg-background py-6 shadow-sm"
    >
      <CardContent className="relative z-10 flex items-center justify-between gap-4">
        <div className="space-y-2">
          <h2 className="text-[11px] font-medium uppercase tracking-wide text-foreground">
            {title}
          </h2>
          <p className="flex items-baseline gap-2">
            <span className={`text-[36px] leading-[44px] font-bold tabular-nums ${tone === "green" ? "text-emerald-800 dark:text-emerald-300" : tone === "indigo" ? "text-indigo-600 dark:text-indigo-300" : "text-slate-900 dark:text-slate-100"}`}>{count}</span>
            <span className={`text-xs ${tone === "green" ? "text-emerald-700 dark:text-emerald-300" : tone === "indigo" ? "text-indigo-600 dark:text-indigo-300" : "text-muted-foreground"}`}>{unit}</span>
          </p>
          <p className="text-xs leading-5 text-muted-foreground">{note}</p>
        </div>
        <span className={`flex size-14 shrink-0 items-center justify-center rounded-2xl ${tone === "green" ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950" : tone === "indigo" ? "bg-violet-100 text-indigo-600 dark:bg-indigo-950" : "bg-[#e5eeff] text-[#00288e] dark:bg-blue-950"}`}>
          <Icon className="size-7" />
        </span>
      </CardContent>
      <span aria-hidden="true" className={`absolute -bottom-4 -right-4 size-24 rounded-full opacity-50 ${tone === "green" ? "bg-emerald-50 dark:bg-emerald-950/30" : tone === "indigo" ? "bg-violet-50 dark:bg-indigo-950/30" : "bg-blue-50 dark:bg-blue-950/30"}`} />
    </Card>
  );
}
export function AssignedReviewsContent({
  gateway, onOpen, initialStatus = "ALL", live = false,
}: {
  gateway?: AssignedReviewsPreviewGateway;
  onOpen: (id: string) => void;
  initialStatus?: "ALL" | "SUBMITTED";
  live?: boolean;
}) {
  const query = useAssignedReviews(gateway);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(initialStatus as string);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [guideOpen, setGuideOpen] = useState(false);
  const assignments = query.data?.assignments ?? [];
  const activeCount = assignments.filter(item => item.status !== "CANCELLED").length;
  const completed = assignments.filter(
    (item) => item.status === "SUBMITTED",
  ).length;
  const pending = assignments.filter(item => item.status !== "SUBMITTED" && item.status !== "CANCELLED").length;
  const nextDeadline = assignments
    .filter((item) => item.status !== "SUBMITTED" && item.status !== "CANCELLED" && item.dueAt)
    .map((item) => item.dueAt!)
    .sort()[0];
  const filtered = assignments.filter(
    (item) =>
      searchable(`${item.assessmentTitle} ${item.code}`).includes(
        searchable(search.trim()),
      ) &&
      (typeFilter === "ALL" || (item.type ?? "PEER") === typeFilter) &&
      (status === "ALL" ||
        (status === "CANCELLED" ? item.status === "CANCELLED" : status === "SUBMITTED"
          ? item.status === "SUBMITTED"
          : item.status !== "SUBMITTED" && item.status !== "CANCELLED")),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  return (
    <div className="review-stitch-page review-stitch-page-list mx-auto w-full max-w-[1440px] min-w-0 space-y-6 rounded-xl bg-[#f8f9ff] p-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:p-6">
      <section className="flex flex-col justify-between gap-5 rounded-lg bg-background p-6 shadow-sm lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1 space-y-2">
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide"><span className="size-2 rounded-full bg-[#00288e]" />Student Portal · EXM-012</p>
          <h1 className="text-3xl font-bold tracking-tight">Assigned reviews</h1>
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground">Review the submissions assigned to you. Use the rubric to provide constructive, objective feedback.</p>
        </div>
      </section>
      {query.isPending ? (
        <div
          role="status"
          aria-label="Loading assigned reviews"
          className="space-y-6"
        >
          <div className="flex items-center gap-3 rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm font-medium text-blue-900 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-100">
            <LoaderCircle aria-hidden="true" className="size-5 motion-safe:animate-spin" />
            Loading assigned reviews...
          </div>
          <div aria-hidden="true" className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-36 bg-blue-100/70 motion-reduce:animate-none dark:bg-blue-950" />
            <Skeleton className="h-36 bg-blue-100/70 motion-reduce:animate-none dark:bg-blue-950" />
            <Skeleton className="h-36 bg-blue-100/70 motion-reduce:animate-none dark:bg-blue-950" />
          </div>
          <Skeleton aria-hidden="true" className="h-24 bg-blue-100/70 motion-reduce:animate-none dark:bg-blue-950" />
          <Skeleton aria-hidden="true" className="h-52 bg-blue-100/70 motion-reduce:animate-none dark:bg-blue-950" />
        </div>
      ) : query.isError && !query.data ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to load assigned reviews</AlertTitle>
          <AlertDescription>
            <p>{query.error.message}</p>
            <Button
              className="mt-3"
              variant="outline"
              onClick={() => query.refetch()}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <ReviewStat
              title="Total assigned reviews"
              count={activeCount}
              note={`Excluded ${assignments.length - activeCount} cancelled assignments`}
              icon={ClipboardList}
            />
            <ReviewStat
              title="Awaiting completion"
              count={pending}
              unit="pending reviews"
              note={
                nextDeadline
                  ? `Next deadline: ${formatAssessmentDate(nextDeadline)}`
                  : "No upcoming deadline"
              }
              icon={Clock3}
              tone="indigo"
            />
            <ReviewStat
              title="Review submitted"
              count={completed}
              unit="submitted reviews"
              note={
                completed
                  ? "All questions reviewed and submitted"
                  : "No reviews submitted yet"
              }
              icon={CheckCheck}
              tone="green"
            />
          </div>
          <Card className="rounded-lg border-0 bg-background py-4 shadow-sm">
            <CardContent className="flex flex-col gap-3 px-4 xl:flex-row xl:items-center">
              <div className="min-w-0 flex-1 space-y-2">
                <Label htmlFor="assigned-review-search" className="sr-only">
                  Search assigned reviews
                </Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
                  <Input
                    id="assigned-review-search"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setPage(1);
                    }}
                    placeholder="Search by assessment title or assignment ID..."
                    className="h-10 border-transparent bg-[#eff4ff] pl-10 dark:bg-blue-950/30"
                  />
                </div>
              </div>
              <div className="relative"><Filter aria-hidden="true" className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" /><Label htmlFor="assigned-review-type" className="sr-only">Review type</Label><select id="assigned-review-type" value={typeFilter} onChange={event => { setTypeFilter(event.target.value); setPage(1); }} className="h-10 w-full rounded-md border border-transparent bg-[#eff4ff] px-3 text-sm dark:bg-blue-950/30 pl-9 xl:w-52"><option value="ALL">All review types</option><option value="PEER">PEER — Peer review</option><option value="SELF">SELF — Self-assessment</option></select></div>
              <div className="relative">
                <SlidersHorizontal aria-hidden="true" className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
                <Label htmlFor="assigned-review-status" className="sr-only">
                  Review status
                </Label>
                <select
                  id="assigned-review-status"
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value);
                    setPage(1);
                  }}
                  className="h-10 w-full rounded-md border border-transparent bg-[#eff4ff] px-3 text-sm dark:bg-blue-950/30 pl-9 xl:w-48"
                >
                  <option value="ALL">All statuses</option>
                  <option value="PENDING">Incomplete</option>
                  <option value="SUBMITTED">Submitted</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
              <Button variant="ghost" className="h-10" onClick={() => { setSearch(""); setStatus("ALL"); setTypeFilter("ALL"); setPage(1); }}><RotateCcw />Reset</Button>
              <Button
                variant="ghost"
                className="h-10 w-10 shrink-0"
                size="icon"
                aria-label="Refresh"
                title="Refresh"
                disabled={query.isFetching}
                onClick={() => query.refetch()}
              >
                {query.isFetching ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <RefreshCw />
                )}
              </Button>
            </CardContent>
          </Card>
          {query.isError && (
            <Alert variant="destructive">
              <AlertTitle>Unable to refresh the list</AlertTitle>
              <AlertDescription>
                Previously loaded data is retained. Try refreshing again.
              </AlertDescription>
            </Alert>
          )}
          <section className="space-y-4" aria-label="Assigned submissions">
            <div className="space-y-4">
            {visible.map((assignment) => (
              <AssignedReviewCard
                key={assignment.id}
                assignment={assignment}
                onOpen={() => onOpen(assignment.id)}
              />
            ))}
            </div>
            {filtered.length === 0 && (
              <Card>
                <CardContent className="py-14 text-center">
                  <ListChecks className="mx-auto mb-4 size-10 text-blue-700 dark:text-blue-300" />
                  <h3 className="font-semibold">
                    {assignments.length
                      ? "No matching submissions"
                      : "No reviews assigned yet"}
                  </h3>
                  <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
                    {assignments.length
                      ? "Try another title or status."
                      : "Submissions will appear here when your teacher assigns them to you."}
                  </p>
                  {assignments.length > 0 && (
                    <Button
                      variant="outline"
                      className="mt-4"
                      onClick={() => {
                        setSearch("");
                        setStatus("ALL");
                        setTypeFilter("ALL");
                        setPage(1);
                      }}
                    >
                      Clear filters
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}
          </section>
          {filtered.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 text-xs">
                <p className="text-muted-foreground">
                  Showing{" "}
                  <strong>
                    {(currentPage - 1) * PAGE_SIZE + 1} –{" "}
                    {Math.min(currentPage * PAGE_SIZE, filtered.length)}
                  </strong>{" "}
                  of <strong>{filtered.length}</strong> assigned reviews
                </p>
                <nav
                  aria-label="Assigned review pagination"
                  className="flex items-center gap-2"
                >
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Previous page"
                    disabled={currentPage === 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    <ChevronLeft />
                  </Button>
                  <span
                    aria-current="page"
                    className="flex size-8 items-center justify-center rounded bg-[#1e40af] font-medium text-white"
                  >
                    {currentPage}
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Next page"
                    disabled={currentPage === totalPages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    <ChevronRight />
                  </Button>
                </nav>
              </div>
          )}
        </>
      )}
      <aside className="flex flex-col justify-between gap-5 rounded-lg bg-[#eff4ff] p-6 dark:bg-blue-950/30 sm:flex-row sm:items-center">
        <div className="flex items-start gap-4"><span className="rounded-lg bg-blue-100 p-3 text-[#00288e] dark:bg-blue-950 dark:text-blue-200"><ShieldCheck className="size-5" /></span><div><h2 className="text-lg font-semibold">Review guidelines</h2><p className="mt-2 max-w-3xl text-xs leading-6 text-muted-foreground">Score each criterion using the rubric and support your feedback with specific examples. Keep comments respectful and do not include names or personal details in anonymous reviews.</p></div></div>
        <Button onClick={() => setGuideOpen(true)} className="shrink-0 bg-white text-[#00288e] hover:bg-blue-50 dark:bg-slate-900 dark:text-blue-200"><BookOpen />Scoring guide</Button>
      </aside>
      <p className="text-[11px] text-muted-foreground">{live ? "Data from grading-service · Only reviews assigned to the current account are shown." : "Demo data · Preview session only; not connected to the student API."}</p>
      <ReviewGuideDialog open={guideOpen} onOpenChange={setGuideOpen} />
    </div>
  );
}
export default function AssignedReviewsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const live = !location.pathname.startsWith("/preview/");
  const gateway = useMemo(() => live ? createLearnerReviewHttpGateway() : undefined, [live]);
  const base = location.pathname.startsWith("/preview/") ? "/preview/assigned-reviews" : "/peer-reviews/my-assignments";
  return (
    <ReviewStitchLayout>
      <AssignedReviewsContent gateway={gateway} live={live} key={`${live}-${location.search}`} initialStatus={new URLSearchParams(location.search).get("status") === "SUBMITTED" ? "SUBMITTED" : "ALL"} onOpen={id => navigate(`${base}/${encodeURIComponent(id)}`)} />
    </ReviewStitchLayout>
  );
}
