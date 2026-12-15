import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  Check,
  ChevronDown,
  Eye,
  Pencil,
  Ban,
  Link,
  Plus,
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
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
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
  INVITED: "Đã mời",
  READY: "Đã xác nhận",
  IN_PROGRESS: "Đang phỏng vấn",
  REPORTING: "Đang tạo báo cáo",
  REPORT_FAILED: "Lỗi báo cáo",
  PENDING_REVIEW: "Chờ đánh giá",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
  EXPIRED: "Hết hạn",
  CANCELLED: "Đã hủy",
  ABANDONED: "Bỏ dở",
  FAILED: "Thất bại",
};

function formatDate(value: string | null) {
  return value
    ? new Date(value).toLocaleString("vi-VN", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "Chưa đặt lịch";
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
      "Không thể hoàn tất yêu cầu. Vui lòng thử lại."
    );
  return error instanceof Error ? error.message : "Không thể hoàn tất yêu cầu.";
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
    "Không rõ tên";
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

export default function InterviewManagementPage() {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("INTERVIEW_CREATE");
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState("");
  const [selectedSchedule, setSelectedSchedule] = useState<InterviewScheduleRow | null>(null);
  const [renewedLink, setRenewedLink] = useState("");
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

  const scheduleList = useQuery({
    queryKey: ["interview-schedules", page, status],
    queryFn: () => interviewApi.schedules(page, status),
  });
  const scheduleMembers = useQuery({
    queryKey: ["interview-schedule-members", selectedSchedule?.id],
    queryFn: () => interviewApi.scheduleSessions(selectedSchedule!.id),
    enabled: !!selectedSchedule,
  });
  const renewLink = useMutation({
    mutationFn: (id: string) => interviewApi.renewGuestLink(id),
    onSuccess: (result) => setRenewedLink(result.url),
    onError: (error) => toast.error(errorMessage(error)),
  });
  const detail = useQuery({
    queryKey: ["interview", selected?.id],
    queryFn: () => interviewApi.get(selected!.id),
    enabled: mode === "detail" && !!selected,
  });
  const visibleSessions = [...(scheduleMembers.data ?? []), ...(detail.data ? [detail.data] : [])];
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
      return user ? formatUserDisplay(user).name : contactName || "Không có thông tin người dùng";
    }
    if (participant.participantId != null) return contactName || "Ứng viên khách";
    return "Hệ thống";
  };
  const tenantName = (id: number | null) =>
    id == null ? "Guest" : readableTenants.find((tenant) => tenant.id === id)?.name || "Không có thông tin đơn vị";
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
        throw new Error("Vui lòng chọn mẫu phỏng vấn.");
      if (!start || !endTime || new Date(start) >= new Date(endTime))
        throw new Error("Giờ kết thúc phải sau giờ bắt đầu.");
      if (new Date(start).getTime() <= Date.now())
        throw new Error("Giờ bắt đầu phải ở trong tương lai.");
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
          throw new Error("Vui lòng chọn đơn vị và ứng viên.");
        if (selectedCandidates.some((user) => !user.email))
          throw new Error("Ứng viên được chọn cần có email.");
        const result = await interviewApi.createBatch(selectedCandidates.map((user) => ({
          ...schedule, departmentId: Number(tenantId), templateId, userId: user.id,
          candidateName: user.name, candidateEmail: user.email,
        })));
        setBatchResult(result.results.filter((entry): entry is typeof entry & { userId: number } => entry.userId != null));
        return result;
      }
      if (!Number.isInteger(guestCapacity) || guestCapacity < 1)
        throw new Error("Vui lòng nhập số lượng guest hợp lệ.");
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
          ? "Đã tạo lịch phỏng vấn"
          : mode === "cancel"
            ? "Đã hủy lịch phỏng vấn"
            : "Đã đổi lịch phỏng vấn",
      );
      queryClient.invalidateQueries({ queryKey: ["interviews"] });
      queryClient.invalidateQueries({ queryKey: ["interview-schedules"] });
      queryClient.invalidateQueries({ queryKey: ["interview-schedule-members"] });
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
      setFormError("Vui lòng nhập cả tên và email liên hệ.");
      return;
    }
    mutation.mutate();
  }

  return (
    <MainLayout>
      <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6 p-4 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Lịch phỏng vấn AI
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Quản lý lịch hẹn và trạng thái xác nhận của ứng viên.
            </p>
          </div>
          {canEdit && (
            <Button onClick={() => navigate("/interviews/create")}>
              <Plus className="mr-2 h-4 w-4" />
              Tạo lịch
            </Button>
          )}
        </div>
        <div className="overflow-hidden rounded-lg border bg-card">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b p-5">
            <div><h2 className="font-semibold">Danh sách lịch phỏng vấn</h2>
              {scheduleList.data && <p className="mt-1 text-sm text-muted-foreground">{scheduleList.data.totalElements} lịch</p>}</div>
            <label className="grid gap-1 text-sm font-medium">Trạng thái phiên
              <select className="h-9 rounded-md border bg-background px-3" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}>
                <option value="">Tất cả (trừ đã hủy)</option>
                {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>
          {scheduleList.isLoading ? <p className="p-5">Đang tải lịch…</p>
            : scheduleList.isError ? <div role="alert" className="space-y-3 p-5">
              <p>Không thể tải danh sách lịch. Vui lòng thử lại.</p>
              <Button type="button" variant="outline" onClick={() => void scheduleList.refetch()}>Thử lại</Button>
            </div>
            : !scheduleList.data?.content.length ? <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
              <p className="font-medium">{status ? "Không có lịch phù hợp với trạng thái đã chọn." : "Chưa có lịch phỏng vấn."}</p>
              {canEdit && <Button type="button" variant="outline" onClick={() => navigate("/interviews/create")}>
                <Plus className="mr-2 h-4 w-4" />Tạo lịch phỏng vấn
              </Button>}
            </div>
            : <table className="w-full text-left text-sm">
              <thead className="bg-muted/40"><tr><th className="p-4">Lịch dự kiến</th><th className="p-4">Ứng viên</th><th className="p-4"><span className="sr-only">Thao tác</span></th></tr></thead>
              <tbody>{scheduleList.data.content.map((item) => <tr className="border-t" key={item.id}>
                <td className="p-4">{formatDate(item.start)}<div className="text-xs text-muted-foreground">đến {formatDate(item.end)}</div></td>
                <td className="p-4">{item.participants}</td>
                <td className="p-4 text-right"><Button type="button" variant="ghost" size="icon" title="Xem chi tiết" aria-label="Xem chi tiết lịch" onClick={() => { setRenewedLink(""); setSelectedSchedule(item); }}><Eye className="h-4 w-4" /></Button></td>
              </tr>)}</tbody>
            </table>}
          <div className="flex items-center justify-end gap-2 border-t p-4 text-sm">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Trước</Button>
            <span>Trang {page + 1} / {Math.max(1, scheduleList.data?.totalPages ?? 0)}</span>
            <Button variant="outline" size="sm" disabled={page + 1 >= (scheduleList.data?.totalPages ?? 0)} onClick={() => setPage(page + 1)}>Sau</Button>
          </div>
        </div>
        <Dialog open={!!selectedSchedule} onOpenChange={(open) => { if (!open) setSelectedSchedule(null); }}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader><DialogTitle>Chi tiết lịch phỏng vấn</DialogTitle><DialogDescription>{selectedSchedule && `${formatDate(selectedSchedule.start)} – ${formatDate(selectedSchedule.end)}`}</DialogDescription></DialogHeader>
            {selectedSchedule?.guestLinkId && <div className="space-y-2">
              <Button type="button" variant="outline" size="sm" disabled={renewLink.isPending} onClick={() => renewLink.mutate(selectedSchedule.guestLinkId!)}><Link className="mr-2 h-4 w-4" />Tạo lại link</Button>
              {renewedLink && <div className="flex gap-2">
                <Input readOnly value={renewedLink} aria-label="Link guest mới" />
                <Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(renewedLink)}>Sao chép</Button>
              </div>}
            </div>}
            {scheduleMembers.isLoading ? <p>Đang tải ứng viên…</p> : scheduleMembers.isError ? <p role="alert">Không thể tải ứng viên.</p>
              : !scheduleMembers.data?.length ? <p className="text-sm text-muted-foreground">Chưa có ứng viên đăng ký.</p>
              : <div className="divide-y rounded-md border">{scheduleMembers.data.map((session) => <div key={session.id} className="flex items-center justify-between gap-3 p-3">
                <div><p className="font-medium">{session.contactName || "Ứng viên"}</p><Badge variant="outline" className={statusColors[session.status]}>{statusLabels[session.status] || session.status}</Badge></div>
                <div className="flex gap-1">
                  <Button type="button" variant="ghost" size="icon" title="Chi tiết phiên" aria-label="Chi tiết phiên" onClick={() => { setSelectedSchedule(null); openDialog("detail", session); }}><Eye className="h-4 w-4" /></Button>
                  {canEdit && ["INVITED", "READY"].includes(session.status) && <>
                    <Button type="button" variant="ghost" size="icon" title="Đổi lịch" aria-label="Đổi lịch" onClick={() => { setSelectedSchedule(null); openDialog("schedule", session); }}><Pencil className="h-4 w-4" /></Button>
                    <Button type="button" variant="ghost" size="icon" title="Hủy lịch" aria-label="Hủy lịch" onClick={() => { setSelectedSchedule(null); openDialog("cancel", session); }}><Ban className="h-4 w-4" /></Button>
                  </>}
                </div>
              </div>)}</div>}
          </DialogContent>
        </Dialog>
        <Dialog
          open={mode !== null}
          onOpenChange={(open) => {
            if (!open && !mutation.isPending) setMode(null);
          }}
        >
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>
                {mode === "create"
                  ? "Tạo lịch phỏng vấn"
                  : mode === "schedule"
                    ? "Đổi lịch phỏng vấn"
                    : mode === "cancel"
                      ? "Hủy lịch phỏng vấn"
                      : "Chi tiết phỏng vấn"}
              </DialogTitle>
              <DialogDescription>
                {mode === "schedule"
                  ? "Ứng viên sẽ nhận lời mời mới và cần xác nhận lại."
                  : mode === "cancel"
                    ? "Ứng viên sẽ được thông báo và lịch sẽ được ẩn khỏi danh sách mặc định."
                    : mode === "create"
                      ? "Nhập thông tin ứng viên và thời gian phỏng vấn."
                      : "Thông tin và lịch sử trạng thái của phiên."}
              </DialogDescription>
            </DialogHeader>
            {mode === "detail" ? (
              detail.isLoading ? (
                <p>Đang tải…</p>
              ) : detail.isError ? (
                <p role="alert">{errorMessage(detail.error)}</p>
              ) : (
                detail.data && (
                  <div className="space-y-3 text-sm">
                    <p>
                      <strong>Ứng viên:</strong> {participantName(detail.data.candidate, detail.data.contactName)}
                    </p>
                    <p>
                      <strong>Đơn vị:</strong> {tenantName(detail.data.departmentId)}
                    </p>
                    <p>
                      <strong>Trạng thái:</strong>{" "}
                      {statusLabels[detail.data.status] || detail.data.status}
                    </p>
                    <p>
                      <strong>Lịch dự kiến:</strong>{" "}
                      {formatDate(detail.data.plannedStartAt)}
                      {detail.data.plannedEndAt
                        ? ` – ${formatDate(detail.data.plannedEndAt)}`
                        : ""}
                    </p>
                    <h3 className="pt-2 font-semibold">Lịch sử trạng thái</h3>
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
                      Ứng viên
                    </legend>
                    {candidateKind === "user" && <label className="block space-y-1 text-sm font-medium">
                      Đơn vị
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
                          Chọn đơn vị
                        </option>
                        {tenantOptions.map((department) => (
                          <option key={department.id} value={department.id}>{department.name}</option>
                        ))}
                      </select>
                      {(isAccessLoading || departmentsQuery.isLoading) && <span className="block text-xs text-muted-foreground">Đang tải đơn vị…</span>}
                      {(isAccessError || departmentsQuery.isError) && (
                        <span className="block text-xs text-destructive" role="alert">
                          Không thể tải đơn vị. {" "}
                          <button type="button" className="underline" onClick={() => { if (isAccessError) void refetchAccess(); else void departmentsQuery.refetch(); }}>Thử lại</button>
                        </span>
                      )}
                      {!isAccessLoading && !departmentsQuery.isLoading && !isAccessError && !departmentsQuery.isError && tenantOptions.length === 0 && (
                        <span className="block text-xs text-muted-foreground">Không có đơn vị được cấp quyền tạo phỏng vấn.</span>
                      )}
                    </label>}
                    <label className="block space-y-1 text-sm font-medium">
                      Loại ứng viên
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
                        <option value="user">Cá nhân trong tổ chức</option>
                        <option value="guest">Guest</option>
                        <option disabled>Theo lớp (chưa khả dụng)</option>
                        <option disabled>Lớp và cá nhân (chưa khả dụng)</option>
                      </select>
                    </label>
                    {candidateKind === "guest" && <label className="block space-y-1 text-sm font-medium">
                      Số lượng guest
                      <Input type="number" min={1} required value={guestCapacity}
                        onChange={(event) => setGuestCapacity(Number(event.target.value))} />
                    </label>}
                    {candidateKind === "guest" && isAccessError && <p className="text-xs text-destructive sm:col-span-2" role="alert">
                      Không thể kiểm tra quyền tạo lịch. <button type="button" className="underline" onClick={() => void refetchAccess()}>Thử lại</button>
                    </p>}
                    {guestLink && <div className="sm:col-span-2 space-y-2">
                      <label className="block text-sm font-medium" htmlFor="guest-link">Link mời guest</label>
                      <Input id="guest-link" readOnly value={guestLink} />
                      <Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(guestLink)}>Sao chép link</Button>
                    </div>}
                    {candidateKind === "user" && (
                      <div ref={userComboboxRef} className="relative space-y-1.5 sm:col-span-2">
                        <label
                          htmlFor="interview-user-combobox"
                          className="block text-sm font-medium"
                        >
                          Ứng viên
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
                            placeholder="Tìm và chọn người dùng (tên, tài khoản hoặc email)"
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
                                aria-label="Xóa lựa chọn ứng viên"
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
                              aria-label="Mở danh sách ứng viên"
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
                            aria-label="Danh sách người dùng"
                            className="absolute left-0 right-0 z-50 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
                          >
                            {users.isLoading ? (
                              <p className="px-3 py-2 text-xs text-muted-foreground">
                                Đang tải người dùng…
                              </p>
                            ) : users.isError ? (
                              <p className="px-3 py-2 text-xs text-destructive" role="alert">
                                {axios.isAxiosError(users.error) &&
                                users.error.response?.status === 403
                                  ? "Bạn không có quyền xem danh sách người dùng."
                                  : "Không thể tải danh sách người dùng."}{" "}
                                <button
                                  type="button"
                                  className="underline"
                                  onClick={() => void users.refetch()}
                                >
                                  Thử lại
                                </button>
                              </p>
                            ) : !users.data?.content.filter((u) => u.id != null).length ? (
                              <p className="px-3 py-2 text-xs text-muted-foreground">
                                Không tìm thấy người dùng.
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
                                  Trước
                                </Button>
                                <span>
                                  Trang {userPage + 1} / {users.data.totalPages}
                                </span>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={userPage + 1 >= users.data.totalPages}
                                  onClick={() => setUserPage(userPage + 1)}
                                >
                                  Sau
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground">Số lượng ứng viên: {selectedCandidates.length}</p>
                        {selectedCandidates.map((candidate) => (
                          <button key={candidate.id} type="button" className="mr-2 rounded border px-2 py-1 text-xs"
                            onClick={() => setSelectedCandidates((current) => current.filter((item) => item.id !== candidate.id))}>
                            {candidate.label} ×
                          </button>
                        ))}
                        {batchResult && <div role="status" className="text-sm">
                          {batchResult.map((item) => <p key={item.userId}>
                            {selectedCandidates.find((candidate) => candidate.id === item.userId)?.label ?? item.userId}: {item.status === "CREATED" ? "Đã tạo" : item.status === "SKIPPED" ? "Đã bỏ qua" : "Thất bại"}
                          </p>)}
                        </div>}
                      </div>
                    )}
                  </fieldset>
                )}
                {mode === "create" && (
                  <label className="block space-y-1 text-sm font-medium">
                    Mẫu phỏng vấn
                    <select className="h-9 w-full rounded-md border bg-background px-3"
                      required value={templateId} onChange={(event) => setTemplateId(event.target.value)}
                      disabled={templates.isLoading || templates.isError}>
                      <option value="">Chọn mẫu phỏng vấn</option>
                      {templates.data?.map((item) => (
                        <option key={item.id} value={item.id}>{item.name} — {item.durationMinutes} phút</option>
                      ))}
                    </select>
                    {templates.isError && <span className="block text-xs text-destructive" role="alert">
                      Không thể tải mẫu phỏng vấn. <button type="button" className="underline" onClick={() => void templates.refetch()}>Thử lại</button>
                    </span>}
                    {templates.isSuccess && templates.data.length === 0 && <span className="block text-xs text-muted-foreground">Không có mẫu phỏng vấn khả dụng.</span>}
                  </label>
                )}
                {mode !== "cancel" && (
                  <fieldset className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
                    <legend className="px-1 text-sm font-semibold">
                      Thời gian dự kiến
                    </legend>
                    <label className="block space-y-1 text-sm font-medium">
                      Bắt đầu
                      <Input
                        type="datetime-local"
                        min={localInput(new Date().toISOString())}
                        required
                        value={start}
                        onChange={(e) => setStart(e.target.value)}
                      />
                    </label>
                    <label className="block space-y-1 text-sm font-medium">
                      Kết thúc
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
                    Lý do hủy{" "}
                    <span className="font-normal text-muted-foreground">
                      (không bắt buộc)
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
                    Thông tin liên hệ
                  </legend>
                    <p className="text-sm text-muted-foreground sm:col-span-2">
                      Với phiên cũ chưa có thông tin liên hệ, hãy nhập tên và
                      email ứng viên để gửi thông báo.
                    </p>
                  <label className="block space-y-1 text-sm font-medium">
                    Tên ứng viên
                    <Input
                      maxLength={200}
                      value={candidateName}
                      onChange={(e) => setCandidateName(e.target.value)}
                    />
                  </label>
                  <label className="block space-y-1 text-sm font-medium">
                    Email ứng viên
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
                    Đóng
                  </Button>
                  <Button type="submit" disabled={mutation.isPending || (mode === "create" && candidateKind === "guest" && !!guestLink)}>
                    {mutation.isPending
                      ? "Đang xử lý…"
                      : mode === "create"
                        ? "Tạo lịch"
                        : mode === "cancel"
                          ? "Xác nhận hủy"
                          : "Lưu lịch mới"}
                  </Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
