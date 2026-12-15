import { assessmentCategoryApi } from "@/features/testmanagement/api/assessment_category.api";
import { inviteLinkApi } from "@/features/testmanagement/api/inviteLink.api";
import { monitoringConfigApi } from "@/features/testmanagement/api/monitoring-config.api";
import type { AssessmentCategoryDTO, MonitoringAssessmentSummary } from "@/features/testmanagement/types";
import type { InviteLinkDTO } from "@/features/testmanagement/types/inviteLink";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Alert, AlertDescription } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardFooter } from "@/shared/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { Input } from "@/shared/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Separator } from "@/shared/components/ui/separator";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  EllipsisVertical,
  Eye,
  Link2,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

const PAGE_SIZE = 5;

type LiveStatus = "OPEN" | "IN_PROGRESS" | "CLOSED";
type StatusFilter = "ALL" | LiveStatus;
type TimeFilter = "ALL" | "TODAY" | "NEXT_7_DAYS" | "PAST_30_DAYS";
function getLiveStatus(assessment: MonitoringAssessmentSummary, now: number): LiveStatus {
  if (assessment.status === "CLOSED" || assessment.status === "ARCHIVED") return "CLOSED";

  const opensAt = assessment.openAt ? new Date(assessment.openAt).getTime() : null;
  const closesAt = assessment.closeAt ? new Date(assessment.closeAt).getTime() : null;
  if (closesAt !== null && Number.isFinite(closesAt) && now >= closesAt) return "CLOSED";
  if (opensAt !== null && Number.isFinite(opensAt) && now >= opensAt) return "IN_PROGRESS";
  return "OPEN";
}

function courseForAssessment(assessment: MonitoringAssessmentSummary, categoriesById: Map<string, AssessmentCategoryDTO>) {
  const category = assessment.categoryId ? categoriesById.get(assessment.categoryId) : undefined;
  return {
    name: assessment.categoryName || category?.name || "Unassigned",
    code: category?.code,
  };
}

function statusPresentation(status: LiveStatus) {
  if (status === "IN_PROGRESS") return { label: "In Progress", detail: "Exam in progress", className: "border-orange-200 bg-orange-50 text-orange-800", dotClass: "bg-orange-500" };
  if (status === "CLOSED") return { label: "Closed", detail: "Exam ended", className: "border-slate-200 bg-slate-100 text-slate-700", dotClass: "bg-slate-500" };
  return { label: "Open", detail: "Accepting candidates", className: "border-emerald-200 bg-emerald-50 text-emerald-800", dotClass: "bg-emerald-600" };
}

export default function LiveMonitoringPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("ALL");
  const [page, setPage] = useState(0);
  const [now] = useState(() => Date.now());

  const assessmentsQuery = useQuery({
    queryKey: ["live-monitoring-assessments"],
    queryFn: () => monitoringConfigApi.getLiveMonitoringAssessments(),
    staleTime: 5_000,
    refetchInterval: 5_000,
    retry: false,
  });

  const categoriesQuery = useQuery({
    queryKey: ["assessment-categories"],
    queryFn: () => assessmentCategoryApi.getAll(),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const categoriesById = useMemo(
    () => new Map((categoriesQuery.data ?? []).map((category) => [String(category.id), category])),
    [categoriesQuery.data],
  );
  const assessments = assessmentsQuery.data ?? [];
  const courseOptions = useMemo(() => {
    const names = new Set(assessments.map((assessment) => courseForAssessment(assessment, categoriesById).name));
    return [...names].sort((left, right) => left.localeCompare(right));
  }, [assessments, categoriesById]);
  const filteredAssessments = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return assessments.filter((assessment) => {
      const course = courseForAssessment(assessment, categoriesById);
      const liveStatus = getLiveStatus(assessment, now);
      const matchesSearch = !normalizedSearch
        || assessment.title.toLocaleLowerCase().includes(normalizedSearch)
        || (assessment.description ?? "").toLocaleLowerCase().includes(normalizedSearch);
      const matchesCourse = courseFilter === "ALL" || course.name === courseFilter;
      const matchesStatus = statusFilter === "ALL" || liveStatus === statusFilter;
      let matchesTime = true;
      if (timeFilter !== "ALL") {
        const scheduleDate = assessment.openAt ? new Date(assessment.openAt) : null;
        if (!scheduleDate || !Number.isFinite(scheduleDate.getTime())) {
          matchesTime = false;
        } else if (timeFilter === "TODAY") {
          matchesTime = scheduleDate.toDateString() === new Date(now).toDateString();
        } else if (timeFilter === "NEXT_7_DAYS") {
          const delta = scheduleDate.getTime() - now;
          matchesTime = delta >= 0 && delta <= 7 * 24 * 60 * 60 * 1000;
        } else {
          const delta = now - scheduleDate.getTime();
          matchesTime = delta >= 0 && delta <= 30 * 24 * 60 * 60 * 1000;
        }
      }

      return matchesSearch && matchesCourse && matchesStatus && matchesTime;
    }).sort((left, right) => {
      const leftTime = new Date(left.openAt ?? left.createdAt ?? 0).getTime();
      const rightTime = new Date(right.openAt ?? right.createdAt ?? 0).getTime();
      return rightTime - leftTime;
    });
  }, [assessments, categoriesById, courseFilter, now, search, statusFilter, timeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAssessments.length / PAGE_SIZE));
  const visibleAssessments = filteredAssessments.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const inviteLinksQuery = useQuery({
    queryKey: ["live-monitoring-invite-links", visibleAssessments.map((assessment) => assessment.id)],
    queryFn: async () => {
      const linksByAssessment = await inviteLinkApi.listForAssessments(visibleAssessments.map((assessment) => assessment.id));
      return Object.fromEntries(
        Object.entries(linksByAssessment).map(([assessmentId, links]) => [
          assessmentId,
          links.filter((link) => link.status === "ACTIVE"),
        ]),
      ) as Record<string, InviteLinkDTO[]>;
    },
    enabled: visibleAssessments.length > 0,
    staleTime: 30_000,
    refetchInterval: 30_000,
    retry: false,
  });

  const updateFilter = <T,>(setter: (value: T) => void, value: T) => {
    setter(value);
    setPage(0);
  };

  const openMonitoring = (assessment: MonitoringAssessmentSummary) => {
    if (getLiveStatus(assessment, now) === "CLOSED") {
      navigate(`/teacher/assessments/${assessment.id}/monitoring/report`);
      return;
    }
    navigate(`/teacher/assessments/${assessment.id}/monitoring`);
  };

  return (
    <MainLayout pathName={{ "live-monitoring": "Live Monitoring" }}>
      <div className="flex flex-col gap-4 pb-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Live Monitoring</h1>
            <p className="mt-1 text-sm text-muted-foreground">Assessments with Anti-Cheat enabled during the exam window.</p>
          </div>
        </header>

        <Card className="shrink-0 rounded-2xl">
          <CardContent className="grid gap-3 p-3 md:grid-cols-[minmax(16rem,1fr)_9rem_8rem_12rem]">
            <div className="relative min-w-0">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(event) => updateFilter(setSearch, event.target.value)} placeholder="Search by assessment name..." aria-label="Search by assessment name" className="pl-9" />
            </div>
            <Select value={courseFilter} onValueChange={(value) => updateFilter(setCourseFilter, value)}>
              <SelectTrigger className="w-full" aria-label="Filter by course"><SelectValue placeholder="All Courses" /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">All Courses</SelectItem>
                  {courseOptions.map((course) => <SelectItem key={course} value={course}>{course}</SelectItem>)}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={(value) => updateFilter(setStatusFilter, value as StatusFilter)}>
              <SelectTrigger className="w-full" aria-label="Filter by status"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">All Status</SelectItem>
                  <SelectItem value="OPEN">Open</SelectItem>
                  <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                  <SelectItem value="CLOSED">Closed</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            <Select value={timeFilter} onValueChange={(value) => updateFilter(setTimeFilter, value as TimeFilter)}>
              <SelectTrigger className="w-full" aria-label="Filter by schedule"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL"><CalendarDays className="text-muted-foreground" />All Time</SelectItem>
                  <SelectItem value="TODAY">Today</SelectItem>
                  <SelectItem value="NEXT_7_DAYS">Next 7 Days</SelectItem>
                  <SelectItem value="PAST_30_DAYS">Past 30 Days</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {assessmentsQuery.isLoading ? (
          <Card className="min-h-56 shrink-0 rounded-2xl"><CardContent className="flex min-h-56 items-center justify-center gap-3 p-6 text-sm text-muted-foreground" role="status"><Skeleton className="size-3 rounded-full" />Loading assessments…</CardContent></Card>
        ) : assessmentsQuery.isError ? (
          <Alert variant="destructive"><AlertDescription className="flex flex-wrap items-center justify-between gap-3"><span>{getAssessmentErrorMessage(assessmentsQuery.error, "Could not load live assessments.")}</span><Button type="button" variant="outline" onClick={() => void assessmentsQuery.refetch()}>Retry</Button></AlertDescription></Alert>
        ) : (
          <Card className="shrink-0 overflow-hidden rounded-2xl">
            <CardContent className="p-0">
              <Table className="min-w-[880px] text-left">
                <TableHeader className="bg-muted/50 text-xs font-semibold text-muted-foreground">
                  <TableRow className="hover:bg-muted/50">
                    <TableHead className="w-14 px-4 py-3.5 text-center">No.</TableHead>
                    <TableHead className="px-4 py-3.5 text-center">Assessment</TableHead>
                    <TableHead className="px-4 py-3.5 text-center">Link</TableHead>
                    <TableHead className="px-4 py-3.5 text-center">Monitoring</TableHead>
                    <TableHead className="px-4 py-3.5 text-center">Status</TableHead>
                    <TableHead className="px-4 py-3.5 text-center">Actions</TableHead>
                    <TableHead className="w-10 px-3 py-3.5"><span className="sr-only">More actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleAssessments.map((assessment, index) => {
                    const status = getLiveStatus(assessment, now);
                    const presentation = statusPresentation(status);
                    const inviteLinks = inviteLinksQuery.data?.[assessment.id];

                    return (
                      <TableRow key={assessment.id} className="align-middle transition-colors hover:bg-muted/30">
                        <TableCell className="px-4 py-4 text-center text-sm font-medium text-muted-foreground">{page * PAGE_SIZE + index + 1}</TableCell>
                        <TableCell className="px-4 py-4 whitespace-normal">
                          <div className="min-w-[230px]">
                            <p className="truncate font-semibold text-foreground">{assessment.title}</p>
                            <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{assessment.description || "Assessment"}</p>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-4 whitespace-normal">
                          <div className="flex min-w-[130px] flex-col items-start gap-1.5">
                            {inviteLinks === undefined ? (
                              <span className="text-xs text-muted-foreground">Loading links…</span>
                            ) : inviteLinks === null ? (
                              <span className="text-xs text-muted-foreground">Unavailable</span>
                            ) : inviteLinks.length > 0 ? (
                              inviteLinks.map((inviteLink) => (
                                <a
                                  key={inviteLink.id}
                                  href={inviteLink.link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={inviteLink.link}
                                  className="inline-flex max-w-[180px] items-center gap-1.5 truncate text-xs font-medium text-primary hover:underline"
                                >
                                  <Link2 className="size-3.5 shrink-0" />
                                  <span className="truncate">{inviteLink.name || "Open link"}</span>
                                </a>
                              ))
                            ) : (
                              <button
                                type="button"
                                onClick={() => navigate(`/assessments/${assessment.id}?tab=links`)}
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                              >
                                <Link2 className="size-3.5" />
                                Manage links
                              </button>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-4"><span className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-semibold text-emerald-700"><ShieldCheck className="size-5 fill-emerald-600 text-emerald-600" />Enabled</span></TableCell>
                        <TableCell className="px-4 py-4"><div className="flex min-w-[120px] flex-col items-start gap-1"><Badge variant="outline" className={`${presentation.className} gap-1.5`}><span className={`size-2 rounded-full ${presentation.dotClass}`} />{presentation.label}</Badge><span className="text-[11px] text-muted-foreground">{presentation.detail}</span></div></TableCell>
                        <TableCell className="px-4 py-4 text-right"><Button type="button" variant="default" size="sm" className="min-w-28 bg-zinc-900 text-white hover:bg-zinc-800 hover:text-white" onClick={() => openMonitoring(assessment)}><Eye />{status === "CLOSED" ? "View Report" : "View Monitoring"}</Button></TableCell>
                        <TableCell className="px-3 py-4 text-right"><DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon-sm" aria-label={`More actions for ${assessment.title}`}><EllipsisVertical /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuGroup><DropdownMenuItem onSelect={() => navigate(`/assessment/${assessment.id}`)}>Open assessment</DropdownMenuItem><DropdownMenuItem onSelect={() => openMonitoring(assessment)}>{status === "CLOSED" ? "View report" : "View monitoring"}</DropdownMenuItem></DropdownMenuGroup></DropdownMenuContent></DropdownMenu></TableCell>
                      </TableRow>
                    );
                  })}
                  {visibleAssessments.length === 0 && <TableRow><TableCell colSpan={7} className="px-5 py-14 text-center text-sm text-muted-foreground">No assessments match these filters.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
            <Separator />
            <CardFooter className="flex-wrap justify-between gap-3 px-5 py-3 text-xs text-muted-foreground">
              <span>{filteredAssessments.length === 0 ? "Showing 0 assessments" : `Showing ${page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, filteredAssessments.length)} of ${filteredAssessments.length} assessments`}</span>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="icon" aria-label="Previous page" disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))}><ChevronLeft /></Button>
                <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-md bg-primary px-2 font-semibold text-primary-foreground">{page + 1}</span>
                <Button type="button" variant="outline" size="icon" aria-label="Next page" disabled={page + 1 >= totalPages} onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}><ChevronRight /></Button>
              </div>
            </CardFooter>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}
