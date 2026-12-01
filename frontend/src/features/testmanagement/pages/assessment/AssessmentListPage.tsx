import { assessmentApi } from "@/features/testmanagement/api/assessment.api";
import { TestManagementTabs } from "@/features/testmanagement/components/TestManagementTabs";
import { AssessmentStatusBadge } from "@/features/testmanagement/components/AssessmentStatusBadge";
import { AssessmentPublishDialog } from "@/features/testmanagement/components/AssessmentPublishDialog";
import { getAssessmentCardMetrics } from "@/features/testmanagement/utils/assessment-card-metrics";
import type { AssessmentContentType, AssessmentDTO } from "@/features/testmanagement/types";
import { formatAssessmentDate, getAssessmentErrorMessage, getAssessmentTypeLabel } from "@/features/testmanagement/utils/assessment.utils";
import { ConfirmDeleteModal } from "@/shared/components/datatable/modal/ConfirmDeleteModal";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { Input } from "@/shared/components/ui/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight, Copy, EllipsisVertical, Eye, Pencil, Plus, Search, Send, Settings, Trash2, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const statusOptions = [
  { value: "DRAFT", label: "Draft" },
  { value: "PUBLISHED", label: "Published" },
  { value: "CLOSED", label: "Closed" },
  { value: "ARCHIVED", label: "Archived" },
];

const typeOptions = [
  { value: "QUIZ", label: "Quiz" },
  { value: "ESSAY", label: "Essay" },
  { value: "FILE_UPLOAD", label: "File upload" },
  { value: "URL", label: "URL" },
  { value: "CODING", label: "Coding" },
  { value: "MIXED", label: "Mixed" },
];

const getContentTypes = (assessment: AssessmentDTO): AssessmentContentType[] =>
  assessment.contentTypes?.length
    ? assessment.contentTypes
    : assessment.type === "MIXED" ? [] : [assessment.type as AssessmentContentType];

function AssessmentMetric({ label, value, highlight = false }: { label: string; value: string | number; highlight?: boolean }) {
  return (
    <div className="min-w-0">
      <p className={`text-xl font-semibold tabular-nums ${highlight ? "text-primary" : "text-foreground"}`}>{value}</p>
      <p className="mt-1 truncate text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

export default function AssessmentListPage() {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("updatedAt,desc");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AssessmentDTO | null>(null);
  const [publishTarget, setPublishTarget] = useState<AssessmentDTO | null>(null);
  const hasListFilters = Boolean(statusFilter || typeFilter);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const assessmentsQuery = useQuery({
    queryKey: hasListFilters
      ? ["assessments", "list", "filtered", search, sort]
      : ["assessments", "list", page, size, search, sort],
    queryFn: async () => {
      if (hasListFilters) {
        const content = await assessmentApi.getAllForFilters({ search: search || undefined, sort });
        return {
          content,
          number: 0,
          size: content.length,
          totalElements: content.length,
          totalPages: 1,
          first: true,
          last: true,
        };
      }
      return assessmentApi.getAll({ page, size, search: search || undefined, sort });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => assessmentApi.delete(id),
    onSuccess: async () => {
      setDeleteTarget(null);
      if (hasListFilters) {
        setPage(0);
      } else if (assessmentsQuery.data?.content.length === 1 && page > 0) {
        setPage(page - 1);
      }
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Draft assessment deleted.");
    },
    onError: (error: unknown) => {
      toast.error(getAssessmentErrorMessage(error, "Unable to delete the assessment."));
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => assessmentApi.duplicate(id),
    onSuccess: async (duplicate) => {
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment duplicated as a new draft.");
      navigate("/assessments/" + duplicate.id + (hasPermission("ASSESSMENT_UPDATE") ? "/edit" : ""));
    },
    onError: (error: unknown) => {
      toast.error(getAssessmentErrorMessage(error, "Unable to duplicate the assessment."));
    },
  });

  const matchingRows = (assessmentsQuery.data?.content ?? []).filter((assessment) =>
    (!statusFilter || assessment.status === statusFilter)
    && (!typeFilter || (typeFilter === "MIXED"
      ? assessment.type === "MIXED"
      : getContentTypes(assessment).includes(typeFilter as AssessmentContentType))),
  );
  const rows = hasListFilters
    ? matchingRows.slice(page * size, (page + 1) * size)
    : matchingRows;
  const total = hasListFilters
    ? matchingRows.length
    : assessmentsQuery.data?.totalElements ?? 0;
  const totalPages = hasListFilters
    ? Math.max(1, Math.ceil(total / size))
    : Math.max(1, assessmentsQuery.data?.totalPages ?? 1);
  return (
    <MainLayout pathName={{ assessments: "Assessments" }}>
      <div className="flex min-h-0 flex-1 flex-col gap-5 pb-6">
        <TestManagementTabs value="assessments" />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Assessments</h1>
            <p className="mt-1 text-sm text-muted-foreground">View, edit, and manage assessment versions.</p>
          </div>
          {hasPermission("ASSESSMENT_CREATE") && (
            <Button onClick={() => navigate("/assessments/create")}>
              <Plus className="h-4 w-4" /> Create assessment
            </Button>
          )}
        </div>

        <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(16rem,1fr)_repeat(3,minmax(10rem,auto))]">
            <div className="relative min-w-0">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search by title or description..."
                aria-label="Search assessments"
                className="pl-9"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(event) => { setStatusFilter(event.target.value); setPage(0); }}
              aria-label="Filter by status"
              className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">All statuses</option>
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={(event) => { setTypeFilter(event.target.value); setPage(0); }}
              aria-label="Filter by assessment type"
              className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">All types</option>
              {typeOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(event) => { setSort(event.target.value); setPage(0); }}
              aria-label="Sort assessments"
              className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="updatedAt,desc">Recently updated</option>
              <option value="createdAt,desc">Recently created</option>
              <option value="title,asc">Title A–Z</option>
            </select>
        </div>

        {assessmentsQuery.isLoading ? (
          <div className="grid gap-4 xl:grid-cols-2" role="status" aria-label="Loading assessments">
            <span className="sr-only">Loading assessments...</span>
            {Array.from({ length: size }, (_, index) => (
              <Card key={index} aria-hidden="true" className="min-h-[390px] overflow-hidden">
                <CardHeader className="space-y-3 motion-safe:animate-pulse">
                  <div className="h-6 w-2/3 rounded bg-muted" />
                  <div className="h-4 w-4/5 rounded bg-muted" />
                  <div className="h-5 w-28 rounded bg-muted" />
                </CardHeader>
                <CardContent className="grid flex-1 grid-cols-4 items-center gap-4 motion-safe:animate-pulse">
                  {Array.from({ length: 4 }, (_, metric) => <div key={metric} className="space-y-3"><div className="h-7 w-12 rounded bg-muted" /><div className="h-3 w-full rounded bg-muted" /></div>)}
                </CardContent>
                <div className="mx-6 h-12 rounded bg-muted/50 motion-safe:animate-pulse" />
              </Card>
            ))}
          </div>
        ) : assessmentsQuery.isError ? (
          <Card><CardContent className="space-y-3 p-6" role="alert">
            <p className="text-sm text-destructive">
              {getAssessmentErrorMessage(assessmentsQuery.error, "Unable to load assessments.")}
            </p>
            <Button variant="outline" onClick={() => assessmentsQuery.refetch()}>Retry</Button>
          </CardContent></Card>
        ) : rows.length === 0 ? (
          <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">
            {search || hasListFilters ? "No matching assessments found." : "No assessments yet."}
          </CardContent></Card>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {rows.map((assessment) => {
              const metrics = getAssessmentCardMetrics(assessment.id);
              const contentTypes = getContentTypes(assessment);
              return (
                <Card key={assessment.id} className="gap-3 overflow-hidden border-border pt-4 pb-0 transition-[border-color,box-shadow] duration-200 hover:border-primary/45 hover:shadow-lg focus-within:border-primary/45 focus-within:shadow-lg motion-reduce:transition-none">
                  <CardHeader className="grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-start gap-2">
                        <CardTitle className="min-w-0 flex-1 line-clamp-2 break-words text-lg leading-7" title={assessment.title}>{assessment.title}</CardTitle>
                        <Badge variant="outline" title={assessment.categoryName || "Uncategorized"} className="mt-1 max-w-[45%] shrink-0 border-blue-200 bg-blue-50 font-normal text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300"><span className="truncate">{assessment.categoryName || "Uncategorized"}</span></Badge>
                      </div>
                    </div>
                    <CardAction className="flex items-center gap-2">
                      {hasPermission("ASSESSMENT_UPDATE") && assessment.status !== "ARCHIVED" && (
                        <Button variant="outline" size="icon" title="Edit assessment" aria-label="Edit assessment" onClick={() => navigate("/assessments/" + assessment.id + "/edit")}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                      )}
                      <Button variant="outline" size="icon" title="Open assessment" aria-label="Open assessment" onClick={() => navigate("/assessments/" + assessment.id)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="icon" aria-label={"Actions for " + assessment.title} title="Assessment actions">
                            <EllipsisVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {assessment.status === "PUBLISHED" && (
                            <DropdownMenuItem onSelect={() => navigate("/assessment/" + assessment.id)}>
                              <Eye className="h-4 w-4" /> Preview
                            </DropdownMenuItem>
                          )}
                          {hasPermission("ASSESSMENT_CREATE") && (
                            <DropdownMenuItem disabled={duplicateMutation.isPending} onSelect={() => duplicateMutation.mutate(assessment.id)}>
                              <Copy className="h-4 w-4" /> Duplicate
                            </DropdownMenuItem>
                          )}
                          {hasPermission("ASSESSMENT_UPDATE") && assessment.status === "DRAFT" && (
                            <DropdownMenuItem onSelect={() => navigate("/assessments/create?draftId=" + assessment.id)}>
                              <Settings className="h-4 w-4" /> Continue setup
                            </DropdownMenuItem>
                          )}
                          {hasPermission("ASSESSMENT_UPDATE") && assessment.status === "DRAFT" && (
                            <DropdownMenuItem onSelect={() => setPublishTarget(assessment)}>
                              <Send className="h-4 w-4" /> Publish
                            </DropdownMenuItem>
                          )}
                          {hasPermission("ASSESSMENT_DELETE") && assessment.status === "DRAFT" && (
                            <DropdownMenuItem variant="destructive" onSelect={() => setDeleteTarget(assessment)}>
                              <Trash2 className="h-4 w-4 text-destructive" /> Delete
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </CardAction>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                      <AssessmentMetric label="Qualifying" value={`${metrics.qualifyingRate}%`} highlight />
                      <AssessmentMetric label="Challenges" value={metrics.challengeCount} />
                      <AssessmentMetric label="Questions" value={assessment.questionCount ?? 0} />
                      <AssessmentMetric label="Free-form" value={metrics.freeFormCount} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t pt-3 text-xs text-muted-foreground">
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> {metrics.invitedCount} invited</span>
                        <span>{metrics.assessedCount} assessed</span>
                        <span>{metrics.qualifiedCount} qualified</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> {formatAssessmentDate(assessment.updatedAt)}</span>
                      </div>
                    </div>
                  </CardContent>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t bg-muted/20 px-6 py-2">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <AssessmentStatusBadge status={assessment.status} />
                      <span className="text-border">|</span>
                      <span>{assessment.durationMinutes} min</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                        {contentTypes.length
                          ? contentTypes.map((type) => <Badge key={type} variant="secondary" className="font-normal">{getAssessmentTypeLabel(type)}</Badge>)
                          : <Badge variant="secondary" className="font-normal">{getAssessmentTypeLabel(assessment.type)}</Badge>}
                    </div>


                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {!assessmentsQuery.isLoading && !assessmentsQuery.isError && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-1 py-3 text-sm text-muted-foreground">
            <span>Showing {rows.length} of {total} assessments</span>
            <div className="flex items-center gap-2">
              <label htmlFor="assessment-page-size">Cards per page</label>
              <select
                id="assessment-page-size"
                value={size}
                onChange={(event) => { setSize(Number(event.target.value)); setPage(0); }}
                className="h-8 rounded-md border border-input bg-background px-2"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <Button variant="outline" size="icon" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span>Page {page + 1} of {totalPages}</span>
              <Button variant="outline" size="icon" aria-label="Next page" disabled={page + 1 >= totalPages} onClick={() => setPage(page + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDeleteModal
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete draft assessment"
        description={deleteTarget ? "Are you sure you want to delete the draft “" + deleteTarget.title + "”?" : undefined}
        loading={deleteMutation.isPending}
        onConfirm={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.id); }}
      />
      <AssessmentPublishDialog
        assessment={publishTarget}
        onOpenChange={(open) => { if (!open) setPublishTarget(null); }}
      />
    </MainLayout>
  );
}
