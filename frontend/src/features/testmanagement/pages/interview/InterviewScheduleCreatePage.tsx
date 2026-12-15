import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { enrollmentApi } from "@/features/coursemanagement/api/enrollment.api";
import { trainingClassApi } from "@/features/coursemanagement/api/training-class.api";
import { interviewApi, type InterviewBatchCandidate } from "@/features/testmanagement/api/interview.api";
import { interviewTemplateApi } from "@/features/testmanagement/api/interview-template.api";
import { useAssessmentDepartments } from "@/features/testmanagement/hooks/useAssessmentDepartments";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";

type Candidate = { key: string; name: string; email: string; userId?: number; participantId?: string };
type Status = { status: "CREATED" | "SKIPPED" | "FAILED"; message: string | null };
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function allClasses() {
  const first = await trainingClassApi.getPage({ page: 0, size: 100 });
  const rest = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) => trainingClassApi.getPage({ page: i + 1, size: 100 })));
  return [first, ...rest].flatMap(page => page.content);
}

async function classRoster(id: number): Promise<Candidate[]> {
  const first = await enrollmentApi.getRoster({ trainingClassId: id, status: "ACTIVE", page: 0, size: 100 });
  const rest = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) => enrollmentApi.getRoster({ trainingClassId: id, status: "ACTIVE", page: i + 1, size: 100 })));
  return [first, ...rest].flatMap(page => page.content).map(person => ({ key: `user:${person.traineeId}`, userId: person.traineeId, name: person.fullName, email: person.personalEmail ?? "" }));
}

export default function InterviewScheduleCreatePage() {
  const navigate = useNavigate();
  const { tenantOptions } = useAssessmentDepartments("INTERVIEW_CREATE", "tree");
  const [step, setStep] = useState<1 | 2>(1);
  const [kind, setKind] = useState<"class" | "guest">("class");
  const [classId, setClassId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [manual, setManual] = useState<Candidate[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [start, setStart] = useState("");
  const [error, setError] = useState("");
  const [results, setResults] = useState<Record<string, Status>>({});
  const [uncertain, setUncertain] = useState(false);
  const classes = useQuery({ queryKey: ["interview-class-options"], queryFn: allClasses, enabled: kind === "class", retry: false });
  const roster = useQuery({ queryKey: ["interview-class-roster", classId], queryFn: () => classRoster(Number(classId)), enabled: kind === "class" && Boolean(classId), retry: false });
  const classDetail = useQuery({ queryKey: ["interview-class-detail", classId], queryFn: () => trainingClassApi.getById(classId), enabled: kind === "class" && Boolean(classId), retry: false });
  const templates = useQuery({ queryKey: ["interview-template-options"], queryFn: async () => {
    const first = await interviewTemplateApi.list(0);
    const rest = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) => interviewTemplateApi.list(i + 1)));
    return [first, ...rest].flatMap(page => page.content).filter(item => !item.archived);
  }, retry: false });
  const template = useQuery({ queryKey: ["interview-template", templateId], queryFn: () => interviewTemplateApi.get(templateId), enabled: Boolean(templateId), retry: false });
  const candidates = [...(kind === "class" ? roster.data ?? [] : []), ...manual].filter(person => !removed.includes(person.key));
  const hasResults = Object.keys(results).length > 0;
  const submit = useMutation({ mutationFn: async () => {
    if (!template.data || !start || new Date(start).getTime() <= Date.now()) throw new Error("Chọn mẫu và thời gian bắt đầu trong tương lai.");
    const end = new Date(new Date(start).getTime() + template.data.durationMinutes * 60000);
    const pending = candidates.filter(person => !results[person.key] || results[person.key].status === "FAILED");
    if (!pending.length) throw new Error("Không còn ứng viên cần gửi lại.");
    const payload: InterviewBatchCandidate[] = pending.map(person => ({ departmentId: Number(departmentId), templateId, plannedStartAt: new Date(start).toISOString(), plannedEndAt: end.toISOString(), candidateName: person.name.trim(), candidateEmail: person.email.trim(), ...(person.userId != null ? { userId: person.userId } : { participantId: person.participantId! }) }));
    const response = await interviewApi.createBatch(payload);
    return { pending, response };
  }, onSuccess: ({ pending, response }) => {
    setResults(previous => {
      const next = { ...previous };
      for (const person of pending) {
        const result = response.results.find(item => person.userId != null ? item.userId === person.userId : item.participantId === person.participantId);
        next[person.key] = result ? { status: result.status, message: result.message } : { status: "FAILED", message: "Không nhận được kết quả cho ứng viên." };
      }
      return next;
    });
  }, onError: () => { setUncertain(true); setError("Không thể xác nhận kết quả tạo lịch. Kiểm tra danh sách lịch trước khi tạo lại để tránh trùng lời mời."); } });

  function addPerson() {
    const cleanName = name.trim(), cleanEmail = email.trim();
    if (!cleanName || cleanName.length > 200 || cleanEmail.length > 254 || !emailPattern.test(cleanEmail)) { setError("Nhập tên tối đa 200 ký tự và email hợp lệ tối đa 254 ký tự."); return; }
    if (candidates.some(person => person.email.toLowerCase() === cleanEmail.toLowerCase())) { setError("Email đã có trong danh sách."); return; }
    const participantId = crypto.randomUUID();
    setManual(current => [...current, { key: `guest:${participantId}`, participantId, name: cleanName, email: cleanEmail }]);
    setName(""); setEmail(""); setError("");
  }
  function next(event: FormEvent) {
    event.preventDefault(); setError("");
    if (!departmentId || !tenantOptions.some(option => option.id === Number(departmentId))) { setError("Chọn đơn vị được phép tạo lịch."); return; }
    if (kind === "class" && (!classId || roster.isLoading || roster.isError || classDetail.isLoading || classDetail.isError || !classDetail.data)) { setError("Chọn lớp và tải thông tin cùng danh sách thành viên thành công."); return; }
    if (kind === "class" && classDetail.data?.departmentId && classDetail.data.departmentId !== Number(departmentId)) { setError("Đơn vị được chọn không khớp với đơn vị của lớp."); return; }
    if (candidates.length > 500) { setError("Mỗi lịch hỗ trợ tối đa 500 ứng viên."); return; }
    if (!candidates.length || candidates.some(person => !person.name.trim() || person.name.trim().length > 200 || person.email.trim().length > 254 || !emailPattern.test(person.email.trim()))) { setError("Danh sách cần có ứng viên với tên và email hợp lệ. Bỏ các thành viên thiếu email hoặc thêm người khác."); return; }
    const emails = candidates.map(person => person.email.trim().toLowerCase());
    if (new Set(emails).size !== emails.length) { setError("Danh sách có email trùng. Vui lòng bỏ ứng viên trùng."); return; }
    setStep(2);
  }
  return <MainLayout pathName={{ interviews: "Lịch phỏng vấn", create: "Tạo lịch" }}><div className="mx-auto w-full max-w-4xl space-y-5 p-4 md:p-6">
    <Button type="button" variant="ghost" onClick={() => navigate("/interviews")}>← Quay lại danh sách</Button>
    <header><h1 className="text-2xl font-semibold">Tạo lịch phỏng vấn</h1><p className="mt-1 text-sm text-muted-foreground">Bước {step} / 2 · {step === 1 ? "Ứng viên" : "Câu hỏi và thời gian"}</p><p className="text-sm text-muted-foreground">Dữ liệu chỉ được lưu khi tạo lịch ở bước cuối.</p></header>
    <form onSubmit={step === 1 ? next : event => { event.preventDefault(); setError(""); submit.mutate(); }} className="space-y-5">
      {step === 1 ? <section className="space-y-4 rounded-lg border bg-card p-5">
        <label className="grid gap-1.5 text-sm font-medium">Đơn vị<select required value={departmentId} onChange={event => setDepartmentId(event.target.value)} className="h-9 rounded-md border bg-background px-3"><option value="">Chọn đơn vị</option>{tenantOptions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="grid gap-1.5 text-sm font-medium">Loại ứng viên<select value={kind} onChange={event => { setKind(event.target.value as "class" | "guest"); setClassId(""); setManual([]); setRemoved([]); setError(""); }} className="h-9 rounded-md border bg-background px-3"><option value="class">Theo lớp học</option><option value="guest">Guest</option></select></label>
        {kind === "class" && <><label className="grid gap-1.5 text-sm font-medium">Lớp học<select value={classId} onChange={event => { setClassId(event.target.value); setRemoved([]); }} className="h-9 rounded-md border bg-background px-3"><option value="">Chọn một lớp</option>{classes.data?.map(item => <option key={item.id} value={item.id}>{item.code} — {item.name}</option>)}</select></label>{classes.isLoading && <p>Đang tải lớp…</p>}{classes.isError && <p role="alert">Không thể tải lớp. <button type="button" className="underline" onClick={() => void classes.refetch()}>Thử lại</button></p>}{roster.isLoading && <p>Đang tải thành viên…</p>}{roster.isError && <p role="alert">Không thể tải thành viên hoặc bạn không có quyền xem lớp. <button type="button" className="underline" onClick={() => void roster.refetch()}>Thử lại</button></p>}{classDetail.isError && <p role="alert">Không thể tải thông tin lớp. <button type="button" className="underline" onClick={() => void classDetail.refetch()}>Thử lại</button></p>}</>}
        <fieldset className="space-y-3"><legend className="font-medium">Thêm ứng viên</legend><div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm">Tên<Input value={name} onChange={event => setName(event.target.value)} /></label><label className="grid gap-1 text-sm">Email<Input type="email" value={email} onChange={event => setEmail(event.target.value)} /></label></div><Button type="button" variant="outline" onClick={addPerson}>+ Thêm thành viên</Button></fieldset>
        <div className="divide-y rounded-md border">{candidates.length ? candidates.map(person => <div key={person.key} className="flex items-center justify-between gap-3 p-3 text-sm"><span>{person.name} · {person.email || "Thiếu email"}</span><Button type="button" variant="ghost" onClick={() => setRemoved(current => [...current, person.key])} aria-label={`Xóa ${person.name}`}>Xóa</Button></div>) : <p className="p-3 text-sm text-muted-foreground">Chưa có ứng viên.</p>}</div>
      </section> : <section className="space-y-4 rounded-lg border bg-card p-5">
        <label className="grid gap-1.5 text-sm font-medium">Mẫu phỏng vấn<select required disabled={hasResults || templates.isLoading || templates.isError} value={templateId} onChange={event => setTemplateId(event.target.value)} className="h-9 rounded-md border bg-background px-3"><option value="">Chọn mẫu</option>{templates.data?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        {templates.isError && <p role="alert">Không thể tải mẫu. <button type="button" className="underline" onClick={() => void templates.refetch()}>Thử lại</button></p>}
        <label className="grid gap-1.5 text-sm font-medium">Bắt đầu<Input required type="datetime-local" disabled={hasResults} value={start} onChange={event => setStart(event.target.value)} /></label>
        {template.isLoading && <p>Đang tải câu hỏi…</p>}{template.isError && <p role="alert">Không thể tải câu hỏi từ mẫu. <button type="button" className="underline" onClick={() => void template.refetch()}>Thử lại</button></p>}
        {template.data && <div><h2 className="font-semibold">Câu hỏi trong mẫu</h2><p className="text-sm text-muted-foreground">Thời lượng {template.data.durationMinutes} phút · Sử dụng cấu hình câu hỏi của mẫu.</p><ol className="mt-3 list-inside list-decimal space-y-2">{template.data.questions.map((question, index) => <li key={index} className="rounded border p-3 text-sm">{question.question}{question.required ? " · Bắt buộc" : ""}</li>)}</ol></div>}
        {hasResults && <div role="status" className="space-y-1">{candidates.map(person => <p key={person.key}>{person.name}: {results[person.key]?.status ?? "Chưa xử lý"}{results[person.key]?.message ? ` — ${results[person.key].message}` : ""}</p>)}<p>Kiểm tra kết quả trước khi tạo lại các lời mời thất bại; lần tạo mới sẽ nằm trong lịch riêng.</p></div>}
      </section>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">{step === 2 && !hasResults && !uncertain && <Button type="button" variant="outline" onClick={() => { setStep(1); setError(""); }}>Bước trước</Button>}{step === 1 ? <Button type="submit">Lưu &amp; tiếp</Button> : <Button type="submit" disabled={submit.isPending || !template.data || hasResults || uncertain}>{submit.isPending ? "Đang tạo…" : "Tạo lịch"}</Button>}</div>
    </form>
  </div></MainLayout>;
}
