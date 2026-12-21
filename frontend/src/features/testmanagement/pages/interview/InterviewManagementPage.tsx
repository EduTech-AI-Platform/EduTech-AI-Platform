import { InterviewSkeleton } from "@/features/interview/components/InterviewSkeleton";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardCheck,
  Check,
  ChevronDown,
  Eye,
  Pencil,
  Ban,
  Link,
  Plus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  interviewApi,
  type InterviewSession,
  type InterviewScheduleRow,
} from "@/features/testmanagement/api/interview.api";
import { useAssessmentDepartments } from "@/features/testmanagement/hooks/useAssessmentDepartments";
import { userApi } from "@/features/usermanagement/api/user.api";
import { interviewTemplateApi } from "@/features/testmanagement/api/interview-template.api";
import { departmentUserApi } from "@/features/usermanagement/api/department-user.api";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { createPendingReviewHttpGateway } from "@/features/interview/api/interview_http.api";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { usePermissions } from "@/shared/hooks/usePermissions";

const statusLabels: Record<string, string> = {
  INVITED: "Invited",
  READY: "Confirmed",
  IN_PROGRESS: "In progress",
  REPORTING: "Preparing report",
  REPORT_FAILED: "Report failed",
  PRACTICE_COMPLETED: "Practice completed",
  PENDING_REVIEW: "Pending review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
  ABANDONED: "Abandoned",
  FAILED: "Failed",
};

function formatDate(value: string | null) {
  return value
    ? new Date(value).toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Not scheduled";
}

const scheduleKinds = { LEGACY: "Legacy interview", GUEST: "Guest link", INDIVIDUAL: "Direct invitation" };

function scheduleTitle(row: InterviewScheduleRow) {
  return row.name?.trim() || `${scheduleKinds[row.kind]} · ${row.id.slice(-8).toUpperCase()}`;
}

function scheduleWindow(row: InterviewScheduleRow) {
  if (!row.start) return row.end ? `Ends ${formatDate(row.end)}` : "Not scheduled";
  if (!row.end) return formatDate(row.start);
  const end = new Date(row.end);
  const sameDay = new Date(row.start).toDateString() === end.toDateString();
  return `${formatDate(row.start)} – ${sameDay ? end.toLocaleTimeString("en-GB", { timeStyle: "short" }) : formatDate(row.end)}`;
}

function ConfirmationProgress({ row }: { row: InterviewScheduleRow }) {
  if (row.participants === 0) return <span className="text-muted-foreground">No sign-ups</span>;
  if (row.confirmed == null) return <span className="text-muted-foreground">Unavailable</span>;
  return <div className="flex items-center gap-3 tabular-nums">
    <progress className="h-1.5 w-16 rounded-full accent-primary sm:w-20" aria-label="Confirmed candidates" max={row.participants} value={row.confirmed} />
    <span>{row.confirmed} / {row.participants}</span>
  </div>;
}

function localInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function errorMessage(error: unknown) {
  if (axios.isAxiosError(error))
    return (
      error.response?.data?.message ||
      "Could not complete this request. Please try again."
    );
  return error instanceof Error ? error.message : "Could not complete this request.";
}

function formatUserDisplay(user: {
  id?: number | null;
  firstName?: string | null;
  lastName?: string | null;
  account?: string | null;
  email?: string | null;
}) {
  const name =
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
    user.account ||
    "Unknown name";
  return {
    name,
    label: user.email ? `${name} — ${user.email}` : name,
  };
}

type DialogMode = "create" | "detail" | "schedule" | "cancel" | null;

const statusColors: Record<string, string> = {
  INVITED: "border-amber-200 bg-amber-50 text-amber-800",
  READY: "border-emerald-200 bg-emerald-50 text-emerald-800",
  IN_PROGRESS: "border-blue-200 bg-blue-50 text-blue-800",
  CANCELLED: "border-slate-200 bg-slate-100 text-slate-700",
  FAILED: "border-red-200 bg-red-50 text-red-800",
  REPORT_FAILED: "border-red-200 bg-red-50 text-red-800",
};

const pendingReviewGateway = createPendingReviewHttpGateway();

export default function InterviewManagementPage() {
  const navigate = useNavigate();
  const { scheduleId } = useParams<{ scheduleId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("INTERVIEW_CREATE");
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const scheduleMode = searchParams.get("mode") === "manage" ? "manage" : "view";
  function setScheduleMode(mode: "view" | "manage") {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (mode === "manage") next.set("mode", "manage");
      else next.delete("mode");
      return next;
    }, { replace: true });
  }
  const [renewTarget, setRenewTarget] = useState<InterviewScheduleRow | null>(null);
  const [renewedLink, setRenewedLink] = useState<{ id: string; url: string } | null>(null);
  const [mode, setMode] = useState<DialogMode>(null);
  const [selected, setSelected] = useState<InterviewSession | null>(null);
  const [tenantId, setTenantId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [candidateKind, setCandidateKind] = useState<"user" | "guest">("user");
  const [candidateId, setCandidateId] = useState("");
  const [selectedCandidates, setSelectedCandidates] = useState<{ id: number; name: string; email: string; label: string }[]>([]);
  const [batchResult, setBatchResult] = useState<{ userId: number; status: "CREATED" | "SKIPPED" | "FAILED"; message: string | null }[] | null>(null);
  const [guestCapacity, setGuestCapacity] = useState(1);
  const [guestLink, setGuestLink] = useState("");
  const [selectedUserLabel, setSelectedUserLabel] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [userPage, setUserPage] = useState(0);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const userComboboxRef = useRef<HTMLDivElement>(null);
  const [candidateName, setCandidateName] = useState("");
  const [candidateEmail, setCandidateEmail] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState("");

  const { tenantOptions, departmentsQuery, isAccessLoading, isAccessError, refetchAccess } =
    useAssessmentDepartments("INTERVIEW_CREATE", "tree");
  const { tenantOptions: readableTenants } = useAssessmentDepartments("INTERVIEW_READ", "tree");

  useEffect(() => {
    if (!userDropdownOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        userComboboxRef.current &&
        !userComboboxRef.current.contains(event.target as Node)
      ) {
        setUserDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [userDropdownOpen]);
  const users = useQuery({
    queryKey: ["interview-candidate-options", tenantId, userPage, userSearch],
    queryFn: () => departmentUserApi.getDepartmentUsers(tenantId, { page: userPage, size: 20, search: userSearch }),
    enabled: mode === "create" && candidateKind === "user" && canEdit && Boolean(tenantId),
    retry: false,
  });
  const templates = useQuery({
    queryKey: ["interview-template-options"],
    queryFn: async () => {
      const first = await interviewTemplateApi.list(0);
      const pages = await Promise.all(
        Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) => interviewTemplateApi.list(index + 1)),
      );
      return [first, ...pages].flatMap((page) => page.content).filter((item) => !item.archived);
    },
    enabled: mode === "create" && canEdit,
    retry: false,
  });
  const selectedTemplate = templates.data?.find((item) => item.id === templateId);
  const computedEnd = start && selectedTemplate
    ? localInput(new Date(new Date(start).getTime() + selectedTemplate.durationMinutes * 60000).toISOString())
    : "";

  // Số báo cáo AI đã chấm nhưng bị giữ lại chờ người tạo duyệt (chỉ cần tổng, nên lấy trang 1 dòng).
  const pendingReviews = useQuery({
    queryKey: ["interview-pending-reviews-count"],
    queryFn: () => pendingReviewGateway.listPending(0, 1),
  });
  useEffect(() => {
    const timeout = window.setTimeout(() => { setPage(0); setDebouncedSearch(search.trim()); }, 300);
    return () => window.clearTimeout(timeout);
  }, [search]);
  const scheduleList = useQuery({
    queryKey: ["interview-schedules", page, status, debouncedSearch],
    queryFn: () => interviewApi.schedules(page, status, debouncedSearch),
  });
  const schedulePage = useQuery({
    queryKey: ["interview-schedule", scheduleId],
    queryFn: () => interviewApi.schedule(scheduleId!),
    enabled: !!scheduleId,
    retry: false,
  });
  const selectedSchedule = schedulePage.data ?? null;
  const scheduleMembers = useQuery({
    queryKey: ["interview-schedule-members", selectedSchedule?.id],
    queryFn: () => interviewApi.scheduleSessions(selectedSchedule!.id),
    enabled: !!selectedSchedule,
  });
  const scheduleTemplateIds = Array.from(new Set((scheduleMembers.data ?? []).map((session) => session.templateId).filter((id): id is string => Boolean(id))));
  const scheduleTemplateId = scheduleTemplateIds.length === 1 && scheduleMembers.data?.every((session) => session.templateId === scheduleTemplateIds[0]) ? scheduleTemplateIds[0] : null;
  const scheduleTemplate = useQuery({
    queryKey: ["interview-template", scheduleTemplateId],
    queryFn: () => interviewTemplateApi.get(scheduleTemplateId!),
    enabled: !!selectedSchedule && !!scheduleTemplateId,
    retry: false,
  });
  const renewLink = useMutation({
    mutationFn: (id: string) => interviewApi.renewGuestLink(id),
    onSuccess: (result, id) => setRenewedLink({ id, url: result.url }),
    onError: (error) => toast.error(errorMessage(error)),
  });
  const detail = useQuery({
    queryKey: ["interview", selected?.id],
    queryFn: () => interviewApi.get(selected!.id),
    enabled: mode === "detail" && !!selected,
  });
  const visibleSessions = detail.data ? [detail.data] : [];
  const visibleUserIds = Array.from(new Set(visibleSessions.flatMap((session) => [
    session.candidate.userId,
    ...(session.history ?? []).map((change) => change.actor.userId),
  ]).filter((id): id is number => id != null)));
  const userLookups = useQueries({
    queries: visibleUserIds.map((id) => ({
      queryKey: ["interview-user-name", id],
      queryFn: () => userApi.getById(String(id)),
      retry: false,
      staleTime: 60_000,
    })),
  });
  const userNames = new Map(visibleUserIds.map((id, index) => [id, userLookups[index]?.data]));
  const participantName = (participant: InterviewSession["candidate"], contactName?: string | null) => {
    if (participant.userId != null) {
      const user = userNames.get(participant.userId);
      return user ? formatUserDisplay(user).name : contactName || "User unavailable";
    }
    if (participant.participantId != null) return contactName || "Guest candidate";
    return "System";
  };
  const tenantName = (id: number | null) =>
    id == null ? "Guest" : readableTenants.find((tenant) => tenant.id === id)?.name || "Department unavailable";
  const mutation = useMutation({
    mutationFn: async () => {
      const contact =
        candidateName.trim() || candidateEmail.trim()
          ? {
              candidateName: candidateName.trim(),
              candidateEmail: candidateEmail.trim(),
            }
          : {};
      if (mode === "cancel" && selected)
        return interviewApi.cancel(selected.id, {
          ...contact,
          reason: reason.trim() || undefined,
        });
      const endTime = mode === "create" ? computedEnd : end;
      if (mode === "create" && !selectedTemplate)
        throw new Error("Select an interview template.");
      if (!start || !endTime || new Date(start) >= new Date(endTime))
        throw new Error("End time must be after start time.");
      if (new Date(start).getTime() <= Date.now())
        throw new Error("Choose a future start time.");
      const schedule = {
        plannedStartAt: new Date(start).toISOString(),
        plannedEndAt: new Date(endTime).toISOString(),
      };
      if (mode === "schedule" && selected)
        return interviewApi.reschedule(selected.id, {
          ...schedule,
          ...contact,
        });
      if (candidateKind === "user") {
        if (!Number(tenantId) || selectedCandidates.length === 0)
          throw new Error("Select a department and a candidate.");
        if (selectedCandidates.some((user) => !user.email))
          throw new Error("Every selected candidate needs an email address.");
        const result = await interviewApi.createBatch(selectedCandidates.map((user) => ({
          ...schedule, departmentId: Number(tenantId), templateId, userId: user.id,
          candidateName: user.name, candidateEmail: user.email,
        })));
        setBatchResult(result.results.filter((entry): entry is typeof entry & { userId: number } => entry.userId != null));
        return result;
      }
      if (!Number.isInteger(guestCapacity) || guestCapacity < 1)
        throw new Error("Enter a valid guest capacity.");
      return interviewApi.createGuestLink({ ...schedule, templateId, capacity: guestCapacity });
    },
    onSuccess: (result) => {
      if (mode === "create" && "url" in result) {
        setGuestLink(result.url);
        queryClient.invalidateQueries({ queryKey: ["interview-schedules"] });
        return;
      }
      if (mode === "create" && "results" in result) {
        queryClient.invalidateQueries({ queryKey: ["interviews"] });
        queryClient.invalidateQueries({ queryKey: ["interview-schedules"] });
        return;
      }
      toast.success(
        mode === "create"
          ? "Schedule created"
          : mode === "cancel"
            ? "Schedule cancelled"
            : "Schedule updated",
      );
      queryClient.invalidateQueries({ queryKey: ["interviews"] });
      queryClient.invalidateQueries({ queryKey: ["interview-schedules"] });
      queryClient.invalidateQueries({ queryKey: ["interview-schedule-members"] });
      queryClient.invalidateQueries({ queryKey: ["interview-schedule"] });
      queryClient.invalidateQueries({ queryKey: ["interview"] });
      setMode(null);
    },
    onError: (error) => setFormError(errorMessage(error)),
  });

  function openDialog(
    next: DialogMode,
    session: InterviewSession | null = null,
  ) {
    setSelected(session);
    setTenantId("");
    setTemplateId("");
    setCandidateKind("user");
    setCandidateId("");
    setSelectedCandidates([]);
    setBatchResult(null);
    setGuestLink("");
    setGuestCapacity(1);
    setSelectedUserLabel("");
    setUserSearch("");
    setUserPage(0);
    setUserDropdownOpen(false);
    setCandidateName("");
    setCandidateEmail("");
    setReason("");
    setFormError("");
    setStart(localInput(session?.plannedStartAt ?? null));
    setEnd(localInput(session?.plannedEndAt ?? null));
    setMode(next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    if (Boolean(candidateName.trim()) !== Boolean(candidateEmail.trim())) {
      setFormError("Enter both the contact name and email.");
      return;
    }
    mutation.mutate();
  }

  return (
    <PageScaffold title={scheduleId ? "Schedule details" : "Interview schedules"} pathName={{ interviews: "Interviews" }}
      description={scheduleId ? "Review the schedule and manage candidates." : "Track invitations, check confirmations and manage interview times."}
      actions={scheduleId ? undefined : <>
        <Button variant="outline" asChild><RouterLink to="/ai-interviews">Individual interviews</RouterLink></Button>
        {(pendingReviews.data?.totalElements ?? 0) > 0 && (
        <Button variant="outline" asChild>
          <RouterLink to="/interviews/review"><ClipboardCheck />Pending reviews ({pendingReviews.data?.totalElements})</RouterLink>
        </Button>
      )}</>}
      primaryAction={!scheduleId && canEdit && <Button onClick={() => navigate("/interviews/create")}><Plus />Create schedule</Button>}>
        {scheduleId && <div className="flex flex-wrap items-center justify-between gap-2"><Button type="button" variant="outline" onClick={() => navigate("/interviews")}><ArrowLeft />Back</Button></div>}
        <div hidden={!!scheduleId} className="min-w-0 overflow-hidden rounded-xl border bg-card text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:px-6">
            <h2 className="flex items-center gap-2 font-semibold">
              Schedules
              {scheduleList.data && <Badge variant="secondary">{scheduleList.data.totalElements}</Badge>}
            </h2>
            <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm font-medium">Search schedules
              <Input className="w-64 max-w-full" placeholder="Search by schedule name" maxLength={200} value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-medium">Session status
              <select className="h-9 max-w-full rounded-md border bg-background px-3 font-normal focus-visible:ring-2 focus-visible:ring-ring" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}>
                <option value="">All except cancelled</option>
                {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            </div>
          </div>
          {scheduleList.isLoading ? <InterviewSkeleton label="Loading schedules…" />
            : scheduleList.isError ? <div role="alert" className="space-y-3 p-5">
              <p>Could not load schedules. Please try again.</p>
              <Button type="button" variant="outline" onClick={() => void scheduleList.refetch()}>Retry</Button>
            </div>
            : !scheduleList.data?.content.length ? <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
              <CalendarDays className="size-7 text-muted-foreground" />
              <p className="font-medium">{status || debouncedSearch ? "No schedules match these filters." : "No interviews scheduled yet."}</p>
              {(status || debouncedSearch) && <Button variant="outline" onClick={() => { setStatus(""); setSearch(""); setDebouncedSearch(""); setPage(0); }}>Clear filters</Button>}
            </div>
            : <div className="overflow-x-auto"><table aria-label="Interview schedules" className="w-full text-left">
              <thead className="hidden bg-muted/40 text-xs font-medium text-muted-foreground md:table-header-group">
                <tr><th className="px-6 py-3">Schedule</th><th className="p-3">Local time</th><th className="p-3">Candidates</th><th className="p-3">Confirmed</th><th className="p-3"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody className="divide-y">{scheduleList.data.content.map(item => (
                <tr className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-4 hover:bg-muted/30 md:table-row md:p-0" key={item.id}>
                  <td className="min-w-0 [overflow-wrap:anywhere] font-medium md:max-w-72 md:px-6 md:py-4">
                    {scheduleTitle(item)}
                    {item.name?.trim() && <div className="mt-1 text-xs font-normal text-muted-foreground">{scheduleKinds[item.kind]}</div>}
                  </td>
                  <td className="col-span-2 text-muted-foreground tabular-nums md:p-3">{scheduleWindow(item)}</td>
                  <td className="tabular-nums md:p-3">{item.participants}<span className="md:hidden">{item.participants === 1 ? " candidate" : " candidates"}</span></td>
                  <td className="md:p-3"><ConfirmationProgress row={item} /></td>
                  <td className="col-start-2 row-start-1 text-right md:px-5">
                    <Button type="button" variant="ghost" size="sm" aria-label={`View schedule: ${scheduleTitle(item)}`}
                      onClick={() => navigate(`/interviews/schedules/${item.id}`)}>
                      <Eye className="size-4" /><span className="hidden lg:inline">View</span>
                    </Button>
                    {canEdit && item.participants > 0 && <Button type="button" variant="ghost" size="icon" title="Manage candidates" aria-label={`Manage candidates: ${scheduleTitle(item)}`} onClick={() => navigate(`/interviews/schedules/${item.id}?mode=manage`)}><Users className="size-4" /></Button>}
                    {canEdit && item.guestLinkId && <Button type="button" variant="ghost" size="icon" title="Renew guest link" aria-label={`Renew guest link: ${scheduleTitle(item)}`} disabled={renewLink.isPending} onClick={() => setRenewTarget(item)}><Link className="size-4" /></Button>}
                  </td>
                </tr>
              ))}</tbody>
            </table></div>}
          {!!scheduleList.data?.content.length && <div className="flex flex-wrap items-center justify-end gap-2 border-t p-4 text-sm">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
            <span>Page {page + 1} / {Math.max(1, scheduleList.data?.totalPages ?? 0)}</span>
            <Button variant="outline" size="sm" disabled={page + 1 >= (scheduleList.data?.totalPages ?? 0)} onClick={() => setPage(page + 1)}>Next</Button>
          </div>}
        </div>
        {scheduleId && schedulePage.isLoading && <p role="status">Loading schedule…</p>}
        {scheduleId && schedulePage.isError && <p role="alert">Could not load this schedule.</p>}
        {scheduleId && selectedSchedule?.id === scheduleId && <section className="min-w-0 space-y-5 rounded-xl border bg-card p-5 text-sm [overflow-wrap:anywhere] sm:p-6">
            <header className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{scheduleMode === "manage" ? "Manage candidates" : "Schedule overview"}</p>
              <h2 className="text-xl font-semibold">{selectedSchedule ? scheduleTitle(selectedSchedule) : "Schedule details"}</h2>
              <p className="text-muted-foreground">{selectedSchedule && <>{scheduleKinds[selectedSchedule.kind]} · {scheduleWindow(selectedSchedule)}</>}</p>
            </header>
            <Tabs value={scheduleMode} onValueChange={(value) => setScheduleMode(value as "view" | "manage")}>
              <TabsList aria-label="Schedule workspace" className="h-auto w-fit max-w-full flex-wrap self-start rounded-xl p-1">
                <TabsTrigger value="view" className="h-auto rounded-lg px-4 py-2 text-sm font-medium">Overview</TabsTrigger>
                <TabsTrigger value="manage" className="h-auto rounded-lg px-4 py-2 text-sm font-medium">{canEdit ? "Manage candidates" : "Candidates"}</TabsTrigger>
              </TabsList>
            <TabsContent value="view" className="space-y-5 pt-4">
            {selectedSchedule && <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border bg-muted/20 p-4"><p className="text-xs text-muted-foreground">Total candidates</p><p className="mt-1 text-2xl font-semibold">{selectedSchedule.participants}</p></div>
                <div className="rounded-lg border bg-emerald-50/50 p-4"><p className="text-xs text-muted-foreground">Confirmed</p><p className="mt-1 text-2xl font-semibold text-emerald-700">{selectedSchedule.confirmed ?? "—"}</p></div>
                <div className="rounded-lg border bg-muted/20 p-4"><p className="text-xs text-muted-foreground">Unconfirmed</p><p className="mt-1 text-2xl font-semibold">{selectedSchedule.confirmed == null ? "—" : Math.max(0, selectedSchedule.participants - selectedSchedule.confirmed)}</p></div>
              </div>
              <div className="grid gap-3 rounded-lg border p-4 text-sm sm:grid-cols-2">
                <div><p className="text-muted-foreground">Start</p><p className="mt-1 font-medium">{formatDate(selectedSchedule.start)}</p></div>
                <div><p className="text-muted-foreground">End</p><p className="mt-1 font-medium">{formatDate(selectedSchedule.end)}</p></div>
                <div><p className="text-muted-foreground">Interview template</p><p className="mt-1 font-medium">{scheduleTemplateIds.length > 1 ? "Multiple templates" : scheduleTemplate.isLoading && scheduleTemplateId ? "Loading…" : scheduleTemplateId ? scheduleTemplate.data?.name || "Unavailable" : "Unavailable"}</p></div>
                <div><p className="text-muted-foreground">Planned duration</p><p className="mt-1 font-medium">{selectedSchedule.start && selectedSchedule.end ? `${Math.round((new Date(selectedSchedule.end).getTime() - new Date(selectedSchedule.start).getTime()) / 60000)} minutes` : "Unavailable"}</p></div>
              </div>
              {!!scheduleMembers.data?.length && <div className="space-y-2"><h3 className="font-semibold">Candidate status</h3><div className="flex flex-wrap gap-2">{Object.entries(scheduleMembers.data.reduce<Record<string, number>>((counts, session) => { counts[session.status] = (counts[session.status] ?? 0) + 1; return counts; }, {})).map(([value, count]) => <Badge key={value} variant="outline" className={statusColors[value]}>{statusLabels[value] || value}: {count}</Badge>)}</div></div>}
            </>}
            </TabsContent>
            <TabsContent value="manage" className="space-y-5 pt-4">
            <div className="flex items-center justify-between gap-3"><h3 className="font-semibold">{canEdit ? "Manage candidates" : "Candidates"}</h3></div>
            {canEdit && selectedSchedule?.guestLinkId && <div className="space-y-2">
              <Button type="button" variant="outline" size="sm" disabled={renewLink.isPending} onClick={() => setRenewTarget(selectedSchedule)}><Link className="mr-2 h-4 w-4" />Renew guest link</Button>
              {renewedLink?.id === selectedSchedule.guestLinkId && <div className="flex gap-2">
                <Input readOnly value={renewedLink.url} aria-label="New guest link" />
                <Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(renewedLink.url)}>Copy</Button>
              </div>}
            </div>}
            {scheduleMembers.isLoading ? <InterviewSkeleton label="Loading candidates…" rows={3} /> : scheduleMembers.isError ? <p role="alert">Could not load candidates.</p>
              : !scheduleMembers.data?.length ? <p className="text-sm text-muted-foreground">No candidates registered yet.</p>
              : <div className="divide-y rounded-lg border">{scheduleMembers.data.map((session) => <div key={session.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0 space-y-1"><p className="font-medium">{session.contactName || "Candidate"}</p><p className="text-xs text-muted-foreground">{formatDate(session.plannedStartAt)} · {tenantName(session.departmentId)}</p><Badge variant="outline" className={statusColors[session.status]}>{statusLabels[session.status] || session.status}</Badge></div>
                <div className="flex gap-1">
                  <Button type="button" variant="ghost" size="icon" title="Session details" aria-label="Session details" onClick={() => openDialog("detail", session)}><Eye className="h-4 w-4" /></Button>
                  {canEdit && scheduleMode === "manage" && ["INVITED", "READY"].includes(session.status) && <>
                    <Button type="button" variant="ghost" size="icon" title="Reschedule" aria-label="Reschedule" onClick={() => openDialog("schedule", session)}><Pencil className="h-4 w-4" /></Button>
                    <Button type="button" variant="ghost" size="icon" title="Cancel interview" aria-label="Cancel interview" onClick={() => openDialog("cancel", session)}><Ban className="h-4 w-4" /></Button>
                  </>}
                </div>
              </div>)}</div>}
            </TabsContent>
            </Tabs>
        </section>}
        <Dialog open={!!renewTarget} onOpenChange={(open) => { if (!open) setRenewTarget(null); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Renew guest link?</DialogTitle>
              <DialogDescription>The previous link will stop working. Send the new link to candidates who still need to register.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRenewTarget(null)}>Close</Button>
              <Button disabled={renewLink.isPending} onClick={() => {
                if (!renewTarget?.guestLinkId) return;
                if (scheduleId === renewTarget.id) setScheduleMode("manage");
                else navigate(`/interviews/schedules/${renewTarget.id}?mode=manage`);
                setRenewedLink(null);
                renewLink.mutate(renewTarget.guestLinkId);
                setRenewTarget(null);
              }}>Confirm renewal</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog
          open={mode !== null}
          onOpenChange={(open) => {
            if (!open && !mutation.isPending) setMode(null);
          }}
        >
          <DialogContent className="max-h-[90dvh] min-w-0 overflow-y-auto [overflow-wrap:anywhere] text-sm sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>
                {mode === "create"
                  ? "Create schedule"
                  : mode === "schedule"
                    ? "Reschedule interview"
                    : mode === "cancel"
                      ? "Cancel interview"
                      : "Interview details"}
              </DialogTitle>
              <DialogDescription>
                {mode === "schedule"
                  ? "The candidate will receive a new invitation and must confirm again."
                  : mode === "cancel"
                    ? "The candidate will be notified. Cancelled sessions are hidden by default."
                    : mode === "create"
                      ? "Enter the candidate details and interview time."
                      : "Review the session details and status history."}
              </DialogDescription>
            </DialogHeader>
            {mode === "detail" ? (
              detail.isLoading ? (
                <InterviewSkeleton label="Loading…" layout="detail" />
              ) : detail.isError ? (
                <p role="alert">{errorMessage(detail.error)}</p>
              ) : (
                detail.data && (
                  <div className="space-y-3 text-sm">
                    <p>
                      <strong>Candidate:</strong> {participantName(detail.data.candidate, detail.data.contactName)}
                    </p>
                    <p>
                      <strong>Department:</strong> {tenantName(detail.data.departmentId)}
                    </p>
                    <p>
                      <strong>Status:</strong>{" "}
                      {statusLabels[detail.data.status] || detail.data.status}
                    </p>
                    <p>
                      <strong>Scheduled time:</strong>{" "}
                      {formatDate(detail.data.plannedStartAt)}
                      {detail.data.plannedEndAt
                        ? ` – ${formatDate(detail.data.plannedEndAt)}`
                        : ""}
                    </p>
                    <h3 className="pt-2 font-semibold">Status history</h3>
                    {detail.data.history.map((item) => (
                      <div
                        key={item.sequenceNumber}
                        className="rounded-md border p-3"
                      >
                        <p>
                          {item.fromStatus
                            ? `${statusLabels[item.fromStatus] || item.fromStatus} → `
                            : ""}
                          {statusLabels[item.toStatus] || item.toStatus}
                        </p>
                        <p className="text-muted-foreground">
                          {formatDate(item.changedAt)} · {participantName(item.actor, item.actor.key === detail.data.candidate.key ? detail.data.contactName : null)}
                        </p>
                        {item.reason && <p>{item.reason}</p>}
                      </div>
                    ))}
                  </div>
                )
              )
            ) : (
              <form className="space-y-4" onSubmit={submit}>
                {mode === "create" && (
                  <fieldset className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
                    <legend className="px-1 text-sm font-semibold">
                      Candidate
                    </legend>
                    {candidateKind === "user" && <label className="block space-y-1 text-sm font-medium">
                      Department
                      <select
                        className="h-9 w-full rounded-md border bg-background px-3 disabled:cursor-not-allowed disabled:opacity-50"
                        required
                        value={tenantId}
                        onChange={(e) => {
                          setTenantId(e.target.value);
                          setSelectedCandidates([]);
                          setCandidateId("");
                          setSelectedUserLabel("");
                          setUserSearch("");
                          setUserPage(0);
                          setUserDropdownOpen(false);
                        }}
                        disabled={
                          isAccessLoading ||
                          departmentsQuery.isLoading ||
                          isAccessError ||
                          departmentsQuery.isError
                        }
                      >
                        <option value="">
                          Select a department
                        </option>
                        {tenantOptions.map((department) => (
                          <option key={department.id} value={department.id}>{department.name}</option>
                        ))}
                      </select>
                      {(isAccessLoading || departmentsQuery.isLoading) && <span className="block text-xs text-muted-foreground">Loading departments…</span>}
                      {(isAccessError || departmentsQuery.isError) && (
                        <span className="block text-xs text-destructive" role="alert">
                          Could not load departments. {" "}
                          <button type="button" className="underline" onClick={() => { if (isAccessError) void refetchAccess(); else void departmentsQuery.refetch(); }}>Retry</button>
                        </span>
                      )}
                      {!isAccessLoading && !departmentsQuery.isLoading && !isAccessError && !departmentsQuery.isError && tenantOptions.length === 0 && (
                        <span className="block text-xs text-muted-foreground">No departments available for scheduling.</span>
                      )}
                    </label>}
                    <label className="block space-y-1 text-sm font-medium">
                      Candidate source
                      <select
                        className="h-9 w-full rounded-md border bg-background px-3"
                        value={candidateKind}
                        onChange={(e) => {
                          const nextKind = e.target.value as "user" | "guest";
                          setCandidateKind(nextKind);
                          setCandidateId("");
                          setSelectedUserLabel("");
                          setCandidateName("");
                          setCandidateEmail("");
                          setUserSearch("");
                          setUserPage(0);
                          setUserDropdownOpen(false);
                        }}
                      >
                        <option value="user">Organization members</option>
                        <option value="guest">Guest</option>
                        <option disabled>By class (unavailable)</option>
                        <option disabled>Class and individuals (unavailable)</option>
                      </select>
                    </label>
                    {candidateKind === "guest" && <label className="block space-y-1 text-sm font-medium">
                      Guest capacity
                      <Input type="number" min={1} required value={guestCapacity}
                        onChange={(event) => setGuestCapacity(Number(event.target.value))} />
                    </label>}
                    {candidateKind === "guest" && isAccessError && <p className="text-xs text-destructive sm:col-span-2" role="alert">
                      Could not check scheduling permissions. <button type="button" className="underline" onClick={() => void refetchAccess()}>Retry</button>
                    </p>}
                    {guestLink && <div className="sm:col-span-2 space-y-2">
                      <label className="block text-sm font-medium" htmlFor="guest-link">Guest invitation link</label>
                      <Input id="guest-link" readOnly value={guestLink} />
                      <Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(guestLink)}>Copy link</Button>
                    </div>}
                    {candidateKind === "user" && (
                      <div ref={userComboboxRef} className="relative space-y-1.5 sm:col-span-2">
                        <label
                          htmlFor="interview-user-combobox"
                          className="block text-sm font-medium"
                        >
                          Candidate
                        </label>
                        <div className="relative">
                          <Input
                            id="interview-user-combobox"
                            disabled={!tenantId}
                            role="combobox"
                            aria-expanded={userDropdownOpen}
                            aria-controls="interview-user-listbox"
                            aria-autocomplete="list"
                            className="pr-16"
                            placeholder="Search by name, username or email"
                            value={candidateId ? selectedUserLabel : userSearch}
                            onFocus={() => setUserDropdownOpen(true)}
                            onClick={() => setUserDropdownOpen(true)}
                            onKeyDown={(e) => {
                              if (e.key === "Escape" && userDropdownOpen) {
                                e.stopPropagation();
                                setUserDropdownOpen(false);
                              }
                            }}
                            onChange={(e) => {
                              setCandidateId("");
                              setSelectedUserLabel("");
                              setCandidateName("");
                              setCandidateEmail("");
                              setUserSearch(e.target.value);
                              setUserPage(0);
                              setUserDropdownOpen(true);
                            }}
                          />
                          <div className="absolute inset-y-0 right-1 flex items-center gap-0.5">
                            {(candidateId || userSearch) && (
                              <button
                                type="button"
                                aria-label="Clear candidate selection"
                                className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                                onClick={() => {
                                  setCandidateId("");
                                  setSelectedUserLabel("");
                                  setCandidateName("");
                                  setCandidateEmail("");
                                  setUserSearch("");
                                  setUserPage(0);
                                  setUserDropdownOpen(true);
                                }}
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label="Show candidates"
                              className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                              onClick={() => setUserDropdownOpen((open) => !open)}
                            >
                              <ChevronDown
                                className={`h-4 w-4 transition-transform ${userDropdownOpen ? "rotate-180" : ""}`}
                              />
                            </button>
                          </div>
                        </div>
                        {userDropdownOpen && (
                          <div
                            id="interview-user-listbox"
                            role="listbox"
                            aria-label="Users"
                            className="absolute left-0 right-0 z-50 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
                          >
                            {users.isLoading ? (
                              <p className="px-3 py-2 text-xs text-muted-foreground">
                                Loading users…
                              </p>
                            ) : users.isError ? (
                              <p className="px-3 py-2 text-xs text-destructive" role="alert">
                                {axios.isAxiosError(users.error) &&
                                users.error.response?.status === 403
                                  ? "You do not have permission to view users."
                                  : "Could not load users."}{" "}
                                <button
                                  type="button"
                                  className="underline"
                                  onClick={() => void users.refetch()}
                                >
                                  Retry
                                </button>
                              </p>
                            ) : !users.data?.content.filter((u) => u.id != null).length ? (
                              <p className="px-3 py-2 text-xs text-muted-foreground">
                                No users found.
                              </p>
                            ) : (
                              <div className="max-h-52 overflow-y-auto">
                                {users.data.content
                                  .filter((user) => user.id != null)
                                  .map((user) => {
                                    const { name, label } = formatUserDisplay(user);
                                    const isSelected = selectedCandidates.some((candidate) => candidate.id === user.id);
                                    return (
                                      <button
                                        key={user.id}
                                        type="button"
                                        role="option"
                                        aria-selected={isSelected}
                                        className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        onClick={() => {
                                          if (user.id == null) return;
                                          const id = Number(user.id);
                                          setSelectedCandidates((current) => isSelected
                                            ? current.filter((candidate) => candidate.id !== id)
                                            : [...current, { id, name, label, email: user.email ?? "" }]);
                                          setCandidateId("");
                                          setSelectedUserLabel("");
                                          setUserSearch("");
                                          setUserDropdownOpen(false);
                                        }}
                                      >
                                        <Check
                                          className={`h-4 w-4 shrink-0 ${isSelected ? "opacity-100" : "opacity-0"}`}
                                          aria-hidden="true"
                                        />
                                        <div className="min-w-0 flex-1">
                                          <div className="truncate font-medium">{name}</div>
                                          {user.email && (
                                            <div className="truncate text-xs text-muted-foreground">
                                              {user.email}
                                            </div>
                                          )}
                                        </div>
                                      </button>
                                    );
                                  })}
                              </div>
                            )}
                            {users.data && users.data.totalPages > 1 && (
                              <div className="mt-1 flex items-center justify-between gap-2 border-t px-2 pt-1.5 text-xs text-muted-foreground">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={userPage === 0}
                                  onClick={() => setUserPage(userPage - 1)}
                                >
                                  Previous
                                </Button>
                                <span>
                                  Page {userPage + 1} / {users.data.totalPages}
                                </span>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={userPage + 1 >= users.data.totalPages}
                                  onClick={() => setUserPage(userPage + 1)}
                                >
                                  Next
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground">Selected candidates: {selectedCandidates.length}</p>
                        {selectedCandidates.map((candidate) => (
                          <button key={candidate.id} type="button" className="mr-2 rounded border px-2 py-1 text-xs"
                            onClick={() => setSelectedCandidates((current) => current.filter((item) => item.id !== candidate.id))}>
                            {candidate.label} ×
                          </button>
                        ))}
                        {batchResult && <div role="status" className="text-sm">
                          {batchResult.map((item) => <p key={item.userId}>
                            {selectedCandidates.find((candidate) => candidate.id === item.userId)?.label ?? item.userId}: {item.status === "CREATED" ? "Created" : item.status === "SKIPPED" ? "Skipped" : "Failed"}
                          </p>)}
                        </div>}
                      </div>
                    )}
                  </fieldset>
                )}
                {mode === "create" && (
                  <label className="block space-y-1 text-sm font-medium">
                    Interview template
                    <select className="h-9 w-full rounded-md border bg-background px-3"
                      required value={templateId} onChange={(event) => setTemplateId(event.target.value)}
                      disabled={templates.isLoading || templates.isError}>
                      <option value="">Choose a template</option>
                      {templates.data?.map((item) => (
                        <option key={item.id} value={item.id}>{item.name} — {item.durationMinutes} min</option>
                      ))}
                    </select>
                    {templates.isError && <span className="block text-xs text-destructive" role="alert">
                      Could not load interview templates. <button type="button" className="underline" onClick={() => void templates.refetch()}>Retry</button>
                    </span>}
                    {selectedTemplate && <span className="block text-xs text-muted-foreground">Interview mode: {selectedTemplate.interviewMode === "COACHING" ? "Coaching" : "Assessment"} (from template)</span>}
                    {templates.isSuccess && templates.data.length === 0 && <span className="block text-xs text-muted-foreground">No interview templates available.</span>}
                  </label>
                )}
                {mode !== "cancel" && (
                  <fieldset className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
                    <legend className="px-1 text-sm font-semibold">
                      Schedule
                    </legend>
                    <label className="block space-y-1 text-sm font-medium">
                      Start time
                      <Input
                        type="datetime-local"
                        min={localInput(new Date().toISOString())}
                        required
                        value={start}
                        onChange={(e) => setStart(e.target.value)}
                      />
                    </label>
                    <label className="block space-y-1 text-sm font-medium">
                      End time
                      <Input
                        type="datetime-local"
                        min={start || localInput(new Date().toISOString())}
                        required
                        value={mode === "create" ? computedEnd : end}
                        readOnly={mode === "create"}
                        onChange={(e) => setEnd(e.target.value)}
                      />
                    </label>
                  </fieldset>
                )}
                {mode === "cancel" && (
                  <label className="block space-y-1 text-sm font-medium">
                    Cancellation reason{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                    <Input
                      maxLength={500}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                )}
                {mode !== "create" ? <fieldset className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
                  <legend className="px-1 text-sm font-semibold">
                    Contact details
                  </legend>
                    <p className="text-sm text-muted-foreground sm:col-span-2">
                      For older sessions without contact details, enter the candidate’s name and
                      email for notifications.
                    </p>
                  <label className="block space-y-1 text-sm font-medium">
                    Candidate name
                    <Input
                      maxLength={200}
                      value={candidateName}
                      onChange={(e) => setCandidateName(e.target.value)}
                    />
                  </label>
                  <label className="block space-y-1 text-sm font-medium">
                    Candidate email
                    <Input
                      type="email"
                      maxLength={254}
                      value={candidateEmail}
                      onChange={(e) => setCandidateEmail(e.target.value)}
                    />
                  </label>
                </fieldset> : null}
                {formError && (
                  <p className="text-sm text-destructive" role="alert">
                    {formError}
                  </p>
                )}
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setMode(null)}
                    disabled={mutation.isPending}
                  >
                    Close
                  </Button>
                  <Button type="submit" disabled={mutation.isPending || (mode === "create" && candidateKind === "guest" && !!guestLink)}>
                    {mutation.isPending
                      ? "Working…"
                      : mode === "create"
                        ? "Create schedule"
                        : mode === "cancel"
                          ? "Confirm cancellation"
                          : "Save schedule"}
                  </Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>
    </PageScaffold>
  );
}
