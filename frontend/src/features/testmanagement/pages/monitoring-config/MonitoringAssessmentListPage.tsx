import { assessmentCategoryApi } from "@/features/testmanagement/api/assessment_category.api";
import { monitoringConfigApi } from "@/features/testmanagement/api/monitoring-config.api";
import type { AssessmentCategoryDTO, MonitoringAssessmentSummary, MonitoringSetupAssessmentSummary } from "@/features/testmanagement/types";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Alert, AlertDescription } from "@/shared/components/ui/alert";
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { Separator } from "@/shared/components/ui/separator";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Clock3,
  EllipsisVertical,
  LockKeyhole,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/shared/auth/context/AuthContext";

const PAGE_SIZE = 10;
type SortOption = "createdAt,desc" | "createdAt,asc" | "title,asc";
type AntiCheatFilter = "ALL" | "ENABLED" | "NOT_ENABLED";

function formatCreatedDate(value?: string | null): string {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function courseForAssessment(assessment: MonitoringAssessmentSummary, categoriesById: Map<string, AssessmentCategoryDTO>) {
  const category = assessment.categoryId ? categoriesById.get(assessment.categoryId) : undefined;
  return {
    name: assessment.categoryName || category?.name || "Unassigned",
    code: category?.code,
  };
}

export default function MonitoringAssessmentListPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [antiCheatFilter, setAntiCheatFilter] = useState<AntiCheatFilter>(() => {
    const requestedFilter = searchParams.get("antiCheatStatus");
    return requestedFilter === "ALL" || requestedFilter === "ENABLED" || requestedFilter === "NOT_ENABLED"
      ? requestedFilter
      : "ALL";
  });
  const [sort, setSort] = useState<SortOption>("createdAt,desc");
  const [page, setPage] = useState(0);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const assessmentsQuery = useQuery({
    queryKey: ["monitoring-assessments", user?.email, user?.role, "visible", "setup", debouncedSearch, antiCheatFilter],
    queryFn: () => monitoringConfigApi.getVisibleSetupAssessments(debouncedSearch, antiCheatFilter),
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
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
  const setupAssessments = assessmentsQuery.data ?? [];
  const courseOptions = useMemo(() => {
    const names = new Set(setupAssessments.map((assessment) => courseForAssessment(assessment, categoriesById).name));
    return [...names].sort((left, right) => left.localeCompare(right));
  }, [categoriesById, setupAssessments]);

  const filteredAssessments = useMemo(() => {
    const filtered = setupAssessments.filter((assessment) => {
      const course = courseForAssessment(assessment, categoriesById);
      const matchesCourse = !courseFilter || course.name === courseFilter;
      return matchesCourse;
    });
    return [...filtered].sort((left, right) => {
      if (sort === "title,asc") return left.title.localeCompare(right.title);
      const leftTime = new Date(left.createdAt ?? left.updatedAt ?? 0).getTime();
      const rightTime = new Date(right.createdAt ?? right.updatedAt ?? 0).getTime();
      return sort === "createdAt,asc" ? leftTime - rightTime : rightTime - leftTime;
    });
  }, [antiCheatFilter, categoriesById, courseFilter, setupAssessments, sort]);

  const totalPages = Math.max(1, Math.ceil(filteredAssessments.length / PAGE_SIZE));
  const visibleAssessments = filteredAssessments.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const openAntiCheatSetup = (assessment: MonitoringAssessmentSummary) => {
    navigate(`/monitoring-configs/create?assessmentId=${encodeURIComponent(assessment.id)}`);
  };

  const openAntiCheatEdit = (assessment: MonitoringSetupAssessmentSummary) => {
    if (assessment.monitoringConfigId) navigate(`/monitoring-configs/${assessment.monitoringConfigId}/edit`);
  };

  const emptyMessage = search || courseFilter || antiCheatFilter !== "ALL"
    ? "No published assessments match these filters."
    : "There are no published assessments to configure.";

  return (
    <MainLayout pathName={{ "monitoring-configs": "Anti-Cheat Setup" }}>
      <div className="flex flex-col gap-5 pb-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Anti-Cheat Setup</h1>
            <p className="mt-1 text-sm text-muted-foreground">View Anti-Cheat status and configure published assessments.</p>
          </div>
        </header>

        {assessmentsQuery.isLoading ? (
          <Card className="min-h-52 shrink-0 rounded-2xl">
              <CardContent className="flex min-h-52 items-center justify-center gap-3 p-6 text-sm text-muted-foreground" role="status">
              <Skeleton className="size-3 rounded-full" /> Loading assessments…
            </CardContent>
          </Card>
        ) : assessmentsQuery.isError ? (
          <Alert variant="destructive" className="flex flex-wrap items-center justify-between gap-3">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>{getAssessmentErrorMessage(assessmentsQuery.error, "Could not load assessments.")}</span>
              <Button type="button" variant="outline" onClick={() => void assessmentsQuery.refetch()}>Retry</Button>
            </AlertDescription>
          </Alert>
        ) : (
          <Card className="shrink-0 gap-0 overflow-hidden rounded-2xl py-0">
            <div className="grid gap-3 border-b bg-slate-100 p-4 md:grid-cols-[minmax(16rem,1fr)_12rem_12rem_12rem]">
              <div className="relative min-w-0">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-600" />
                <Input
                  value={search}
                  maxLength={50}
                  onChange={(event) => { setSearch(event.target.value.slice(0, 50)); setPage(0); }}
                  placeholder="Search by assessment name..."
                  aria-label="Search by assessment name"
                  className="border-slate-300 pl-9 pr-16 placeholder:text-slate-500"
                />
                <span aria-live="polite" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-700">
                  {search.length}/50
                </span>
              </div>
              <Select
                value={courseFilter ? `course:${courseFilter}` : "all"}
                onValueChange={(value) => { setCourseFilter(value === "all" ? "" : value.slice("course:".length)); setPage(0); }}
              >
                <SelectTrigger className="w-full" aria-label="Filter by course">
                  <SelectValue placeholder="All Courses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">All Courses</SelectItem>
                    {courseOptions.map((course) => <SelectItem key={course} value={`course:${course}`}>{course}</SelectItem>)}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Select value={sort} onValueChange={(value) => { setSort(value as SortOption); setPage(0); }}>
                <SelectTrigger className="w-full" aria-label="Sort assessments">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="createdAt,desc">Sort by: Newest First</SelectItem>
                    <SelectItem value="createdAt,asc">Sort by: Oldest First</SelectItem>
                    <SelectItem value="title,asc">Sort by: Name A–Z</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Select value={antiCheatFilter} onValueChange={(value) => {
                const nextFilter = value as AntiCheatFilter;
                setAntiCheatFilter(nextFilter);
                setSearchParams((current) => {
                  const next = new URLSearchParams(current);
                  if (nextFilter === "ALL") next.delete("antiCheatStatus");
                  else next.set("antiCheatStatus", nextFilter);
                  return next;
                }, { replace: true });
                setPage(0);
              }}>
                <SelectTrigger className="w-full" aria-label="Filter by Anti-Cheat status">
                  <SelectValue placeholder="All Anti-Cheat statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="ALL">All Anti-Cheat statuses</SelectItem>
                    <SelectItem value="ENABLED">Enabled</SelectItem>
                    <SelectItem value="NOT_ENABLED">Not enabled</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <CardContent className="p-0">
              <Table className="min-w-[900px] text-left">
                <TableHeader className="bg-muted/50 text-xs font-semibold text-muted-foreground">
                  <TableRow className="hover:bg-muted/50">
                    <TableHead className="w-14 px-4 py-3.5">No.</TableHead>
                    <TableHead className="px-5 py-3.5">Assessment</TableHead>
                    <TableHead className="px-4 py-3.5">Course</TableHead>
                    <TableHead className="px-4 py-3.5">Questions</TableHead>
                    <TableHead className="px-4 py-3.5">Duration</TableHead>
                    <TableHead className="px-4 py-3.5 text-right">Action</TableHead>
                    <TableHead className="w-10 px-3 py-3.5"><span className="sr-only">More actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleAssessments.map((assessment, index) => {
                    const course = courseForAssessment(assessment, categoriesById);
                    const author = assessment.createdBy ?? assessment.updatedBy;
                    const hasConfig = Boolean(assessment.monitoringConfigId);
                    return (
                      <TableRow key={assessment.id} className="align-middle transition-colors hover:bg-muted/30">
                        <TableCell className="px-4 py-4 tabular-nums text-muted-foreground">{page * PAGE_SIZE + index + 1}</TableCell>
                        <TableCell className="px-5 py-4 whitespace-normal">
                          <div className="min-w-[220px]">
                            <p className="truncate font-semibold text-foreground">{assessment.title}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Created on {formatCreatedDate(assessment.createdAt)}{author ? ` · by ${author}` : ""}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-4 whitespace-normal">
                          <p className="font-medium text-foreground">{course.name}</p>
                          {course.code && <p className="mt-1 text-xs text-muted-foreground">{course.code}</p>}
                        </TableCell>
                        <TableCell className="px-4 py-4 tabular-nums text-foreground">{assessment.questionCount ?? 0}</TableCell>
                        <TableCell className="px-4 py-4">
                          <span className="inline-flex items-center gap-2 whitespace-nowrap text-foreground"><Clock3 className="size-4 text-muted-foreground" />{assessment.durationMinutes} mins</span>
                        </TableCell>
                        <TableCell className="px-4 py-4 text-right">
                          {assessment.antiCheatEnabled ? (
                            <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-semibold text-emerald-700">
                              <ShieldCheck className="size-5 fill-emerald-600 text-emerald-600" aria-hidden="true" />
                              Enabled
                            </span>
                          ) : hasConfig ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="min-h-10 w-36 whitespace-nowrap px-3"
                              onClick={() => openAntiCheatEdit(assessment)}
                            >
                              <LockKeyhole data-icon="inline-start" />
                              Edit Anti-Cheat
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              className="min-h-10 w-36 whitespace-nowrap px-3"
                              onClick={() => openAntiCheatSetup(assessment)}
                            >
                              <LockKeyhole data-icon="inline-start" />
                              Enable Anti-Cheat
                            </Button>
                          )}
                        </TableCell>
                        <TableCell className="px-3 py-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button type="button" variant="ghost" size="icon-sm" aria-label={`More actions for ${assessment.title}`}>
                                <EllipsisVertical />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuGroup>
                                <DropdownMenuItem onSelect={() => navigate(`/assessment/${assessment.id}`)}>
                                  Open assessment
                                </DropdownMenuItem>
                                {hasConfig && (
                                  <DropdownMenuItem onSelect={() => openAntiCheatEdit(assessment)}>
                                    Edit
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuGroup>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {visibleAssessments.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="px-5 py-14 text-center text-sm text-muted-foreground">{emptyMessage}</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>

            <Separator />
            <CardFooter className="flex-wrap justify-between gap-3 px-5 py-3 text-xs text-muted-foreground">
              <span>
                {filteredAssessments.length === 0
                  ? "Showing 0 assessments"
                  : `Showing ${page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, filteredAssessments.length)} of ${filteredAssessments.length} assessments`}
              </span>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="icon" aria-label="Previous page" disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))}>
                  <ChevronLeft />
                </Button>
                <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-md bg-primary px-2 font-semibold text-primary-foreground">{page + 1}</span>
                <Button type="button" variant="outline" size="icon" aria-label="Next page" disabled={page + 1 >= totalPages} onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}>
                  <ChevronRight />
                </Button>
              </div>
            </CardFooter>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}
