import { purposeLabels, purposeOf } from "@/features/interviewmanagement/components/InterviewModeField";
import { validOutcomes, OutcomeSummary } from "../interview-template/CourseOutcomes";
import { InterviewStandard, useInterviewStandard, PracticeTarget } from "@/features/interviewmanagement/components/InterviewStandard";
import type { InterviewTargetLevel } from "@/features/testmanagement/utils/interview_target_levels";
import { InterviewRecordingPolicy } from "@/features/interviewmanagement/components/InterviewRecordingPolicy";
import { useInterviewRecordingPolicy } from "@/features/interviewmanagement/hooks/useInterviewRecordingPolicy";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { formatUsd } from "@/features/interviewmanagement/utils/money";
import { toast } from "sonner";
import { enrollmentApi } from "@/features/coursemanagement/api/enrollment.api";
import { trainingClassApi } from "@/features/coursemanagement/api/training-class.api";
import { interviewApi, type InterviewBatchCandidate } from "@/features/testmanagement/api/interview.api";
import { interviewTemplateApi } from "@/features/testmanagement/api/interview-template.api";
import { useAssessmentDepartments } from "@/features/testmanagement/hooks/useAssessmentDepartments";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { ArrowLeft, ArrowRight, Check, Send, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { canStoreInterviewDraft, clearInterviewDraft, readInterviewDraft, saveInterviewDraft } from "@/features/testmanagement/utils/interviewDraft";
import { CandidateImport } from "./CandidateImport";

type Candidate = { key: string; name: string; email: string; userId?: number; participantId?: string };
type Status = { status: "CREATED" | "SKIPPED" | "FAILED"; message: string | null };
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DRAFT = "schedule-create";
const emptyDraft = { standardOverride: null as string | null, practiceOverride: undefined as InterviewTargetLevel | null | undefined, policyOverride: false, requestId: "", policyId: null as string | null, step: 1 as 1 | 2, kind: "class" as "class" | "guest", classId: "", departmentId: "", manual: [] as Candidate[], removed: [] as string[], name: "", email: "", templateId: "", scheduleName: "", start: "", results: {} as Record<string, Status>, uncertain: false };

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
  const queryClient = useQueryClient();
  const { tenantOptions } = useAssessmentDepartments("INTERVIEW_CREATE", "tree");
  const [draft] = useState(() => readInterviewDraft(DRAFT, emptyDraft));
  const [draftAvailable] = useState(canStoreInterviewDraft);
  const cleared = useRef(false);
  const requestStarted = useRef(false);
  const batchRequestId = useRef(draft.requestId || crypto.randomUUID());
  const submitInFlight = useRef(false);
  const [step, setStep] = useState(draft.step);
  const { hasPermission } = usePermissions();
  const canReadClasses = hasPermission("TRAINING_CLASS_READ");
  const [source, setKind] = useState(draft.kind);
  const kind = canReadClasses ? source : "guest";
  const [classId, setClassId] = useState(draft.classId);
  const [departmentId, setDepartmentId] = useState(draft.departmentId);
  const policy = useInterviewRecordingPolicy(departmentId && departmentId !== "none" ? Number(departmentId) : undefined);
  const setPolicyId = policy.onChange;
  useEffect(() => { setPolicyId(draft.policyId); }, [draft.policyId, setPolicyId]);
  const [manual, setManual] = useState(draft.manual);
  const [removed, setRemoved] = useState(draft.removed);
  const [name, setName] = useState(draft.name);
  const [email, setEmail] = useState(draft.email);
  const [templateId, setTemplateId] = useState(draft.templateId);
  const [standardOverride, setStandardOverride] = useState(draft.standardOverride);
  const [practiceOverride, setPracticeOverride] = useState(draft.practiceOverride);
  const [policyOverride, setPolicyOverride] = useState(draft.policyOverride || !!draft.policyId);
  function selectTemplate(next: string) {
    setStandardOverride(null);
    setPracticeOverride(undefined);
    setPolicyOverride(false);
    setPolicyId(null);
    setTemplateId(next);
  }
  const [scheduleName, setScheduleName] = useState(draft.scheduleName);
  const [start, setStart] = useState(draft.start);
  const [error, setError] = useState("");
  const [results, setResults] = useState(draft.results);
  const [uncertain, setUncertain] = useState(draft.uncertain);
  useEffect(() => {
    if (!cleared.current) saveInterviewDraft(DRAFT, { requestId: batchRequestId.current, standardOverride, practiceOverride, policyOverride, policyId: policy.policyId, step, kind, classId, departmentId, manual, removed, name, email, templateId, scheduleName, start, results, uncertain });
  }, [standardOverride, practiceOverride, policyOverride, policy.policyId, step, kind, classId, departmentId, manual, removed, name, email, templateId, scheduleName, start, results, uncertain]);
  const classes = useQuery({ queryKey: ["interview-class-options"], queryFn: allClasses, enabled: kind === "class", retry: false });
  const roster = useQuery({ queryKey: ["interview-class-roster", classId], queryFn: () => classRoster(Number(classId)), enabled: kind === "class" && Boolean(classId), retry: false });
  const classDetail = useQuery({ queryKey: ["interview-class-detail", classId], queryFn: () => trainingClassApi.getById(classId), enabled: kind === "class" && Boolean(classId), retry: false });
  const templates = useQuery({ queryKey: ["interview-template-options"], queryFn: async () => {
    const first = await interviewTemplateApi.list(0);
    const rest = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) => interviewTemplateApi.list(i + 1)));
    return [first, ...rest].flatMap(page => page.content).filter(item => !item.archived);
  }, retry: false });
  const template = useQuery({ queryKey: ["interview-template", templateId], queryFn: () => interviewTemplateApi.get(templateId), enabled: Boolean(templateId), retry: false });
  const estimate = useQuery({
    queryKey: ["interview-credit-estimate", template.data?.questionCount, template.data?.durationMinutes, template.data?.voiceProvider, "AUDIO_ORB"],
    queryFn: () => interviewTemplateApi.estimateCredit({
      questionCount: template.data!.questionCount, durationMinutes: template.data!.durationMinutes,
      voiceProvider: "ELEVENLABS", avatarProvider: "AUDIO_ORB",
    }),
    enabled: step === 2 && template.data?.voiceProvider === "ELEVENLABS",
    retry: false,
  });
  const audit = template.data?.purpose === "COURSE_AUDIT";
  const outcomes = template.data?.outcomes ?? [];
  const standardId = audit ? "" : standardOverride ?? template.data?.rubricId ?? "";
  const expected = template.data?.targetLevel;
  const isPractice = template.data?.interviewMode === "COACHING" && !standardId;
  const practiceLevel = practiceOverride === undefined ? expected : practiceOverride;
  const standard = useInterviewStandard(standardId, Number(departmentId) || undefined, !!template.data && !audit);
  const defaultPolicyId = template.data?.recordingPolicyId ?? null;
  useEffect(() => {
    if (!policyOverride && departmentId !== "none" && template.data) setPolicyId(defaultPolicyId);
  }, [template.data, departmentId, policyOverride, defaultPolicyId, setPolicyId]);
  const configurationReady = (audit ? validOutcomes(outcomes) : isPractice || (standard.valid && (!expected || expected === standard.selected?.targetLevel)))
    && policy.ready && (policyOverride || defaultPolicyId === policy.policyId)
    && (!template.data?.departmentId || departmentId === "none" || template.data.departmentId === Number(departmentId));
  const candidates = [...(kind === "class" ? roster.data ?? [] : []), ...manual].filter(person => !removed.includes(person.key));
  const hasResults = Object.keys(results).length > 0;
  const classReady = kind !== "class" || (!!classId && roster.isSuccess && classDetail.isSuccess && !!classDetail.data);
  function candidateError(): string {
    if (!departmentId || (departmentId === "none" ? kind !== "guest" : !tenantOptions.some(option => option.id === Number(departmentId)))) return "Select a department you can schedule for.";
    if (!classReady) return "Select a class and wait for the roster to load.";
    if (kind === "class" && classDetail.data?.departmentId && classDetail.data.departmentId !== Number(departmentId)) return "The selected department does not match the class.";
    if (candidates.length > 500) return "A schedule supports up to 500 candidates.";
    if (!candidates.length || candidates.some(person => !person.name.trim() || person.name.trim().length > 200 || person.email.trim().length > 254 || !emailPattern.test(person.email.trim()))) return "Add candidates with a name and a valid email. Remove members missing an email address.";
    const emails = candidates.map(person => person.email.trim().toLowerCase());
    return new Set(emails).size !== emails.length ? "Remove duplicate email addresses before continuing." : "";
  }
  const submit = useMutation({ mutationFn: async () => {
    const validationError = candidateError();
    if (validationError) throw new Error(validationError);
    if (!scheduleName.trim() || scheduleName.trim().length > 200) throw new Error("Enter a schedule name of up to 200 characters.");
    if (!template.data || !start || new Date(start).getTime() <= Date.now()) throw new Error("Choose a template and a future start time.");
    const end = new Date(new Date(start).getTime() + template.data.durationMinutes * 60000);
    const pending = candidates.filter(person => !results[person.key] || results[person.key].status === "FAILED");
    if (!pending.length) throw new Error("There are no candidates left to invite.");
    const payload: InterviewBatchCandidate[] = pending.map(person => ({ ...(departmentId && departmentId !== "none" ? { departmentId: Number(departmentId), ...policy.request } : {}), templateId, expectedTemplateVersion: template.data?.version, enterprise: true, ...(audit ? {} : isPractice ? { targetLevel: practiceLevel ?? undefined } : standard.request), plannedStartAt: new Date(start).toISOString(), plannedEndAt: end.toISOString(), candidateName: person.name.trim(), candidateEmail: person.email.trim(), ...(person.userId != null ? { userId: person.userId } : { participantId: person.participantId! }) }));
    saveInterviewDraft(DRAFT, { requestId: batchRequestId.current, standardOverride, practiceOverride, policyOverride, policyId: policy.policyId, step, kind, classId, departmentId, manual, removed, name, email, templateId, scheduleName, start, results, uncertain: true });
    requestStarted.current = true;
    setUncertain(true);
    const response = await interviewApi.createBatch(payload, scheduleName.trim(), batchRequestId.current);
    return { pending, response };
  }, onSuccess: ({ pending, response }) => {
    const allCreated = pending.length > 0 && pending.every(person => {
      const result = response.results.find(item => person.userId != null ? item.userId === person.userId : item.participantId === person.participantId);
      return result?.status === "CREATED";
    });
    if (allCreated) {
      cleared.current = true;
      clearInterviewDraft(DRAFT);
      void queryClient.invalidateQueries({ queryKey: ["interview-schedules"] });
      toast.success("Schedule created");
      navigate("/interviews");
      return;
    }
    setUncertain(false);
    setResults(previous => {
      const next = { ...previous };
      for (const person of pending) {
        const result = response.results.find(item => person.userId != null ? item.userId === person.userId : item.participantId === person.participantId);
        next[person.key] = result ? { status: result.status, message: result.message } : { status: "FAILED", message: "No result was returned for this candidate." };
      }
      return next;
    });
  }, onError: (error) => {
    if (requestStarted.current) { setUncertain(true); setError("We could not confirm the result. Check the schedule list before trying again to avoid duplicate invitations."); }
    else setError(error instanceof Error ? error.message : "Could not create the schedule.");
  }, onSettled: () => { submitInFlight.current = false; } });

  const recover = useMutation({ mutationFn: () => interviewApi.batchResult(batchRequestId.current), onSuccess: response => {
    if (response.results.length > 0 && response.results.every(item => item.status === "CREATED")) {
      cleared.current = true;
      clearInterviewDraft(DRAFT);
      void queryClient.invalidateQueries({ queryKey: ["interview-schedules"] });
      toast.success("Schedule created");
      navigate("/interviews");
      return;
    }
    if (!classReady) { setError("Wait for the class roster to load before checking the result."); return; }
    const next: Record<string, Status> = {};
    for (const person of candidates) {
      const item = response.results.find(result => person.userId != null ? result.userId === person.userId : result.participantId === person.participantId);
      if (!item) { setError("Could not match every candidate. Check the schedule list."); return; }
      next[person.key] = { status: item.status, message: item.message };
    }
    if (candidates.length !== response.results.length) { setError("The candidate list changed. Check the schedule list."); return; }
    setResults(next);
    setUncertain(false);
    setError("");
  }, onError: () => setError("The result is not available yet. Check the schedule list before trying again.") });

  function addPerson() {
    const cleanName = name.trim(), cleanEmail = email.trim();
    if (!cleanName || cleanName.length > 200 || cleanEmail.length > 254 || !emailPattern.test(cleanEmail)) { setError("Enter a name up to 200 characters and a valid email up to 254 characters."); return; }
    if (candidates.some(person => person.email.toLowerCase() === cleanEmail.toLowerCase())) { setError("Email already added."); return; }
    const participantId = crypto.randomUUID();
    setManual(current => [...current, { key: `guest:${participantId}`, participantId, name: cleanName, email: cleanEmail }]);
    setName(""); setEmail(""); setError("");
  }
  function discardDraft() {
    if (!window.confirm("Discard this draft and start over? If the previous result is uncertain, check the schedule list first.")) return;
    clearInterviewDraft(DRAFT);
    requestStarted.current = false;
    batchRequestId.current = crypto.randomUUID();
    setPolicyOverride(false); policy.onChange(null); setStep(1); setKind("class"); setClassId(""); setDepartmentId(""); setManual([]); setRemoved([]);
    setName(""); setEmail(""); selectTemplate(""); setScheduleName(""); setStart(""); setResults({}); setUncertain(false); setError("");
  }
  function next(event: FormEvent) {
    event.preventDefault(); setError("");
    const validationError = candidateError();
    if (validationError) return setError(validationError);
    setStep(2);
  }
  function send(event: FormEvent) {
    event.preventDefault();
    if (submitInFlight.current || submit.isPending || uncertain || hasResults || !configurationReady) return;
    if (!scheduleName.trim()) return setError("Enter a schedule name.");
    if (!template.data || !start || new Date(start).getTime() <= Date.now()) return setError("Choose a template and a future start time.");
    setError("");
    requestStarted.current = false;
    submitInFlight.current = true;
    submit.mutate();
  }

  const locked = hasResults || uncertain || submit.isPending;
  return <PageScaffold width="form" pathName={{ interviews: "Interviews", create: "New schedule" }}
    title="Create interview schedule" description="Select your candidates, then review the schedule before sending invitations.">
    <ol className="flex items-center gap-3 text-sm font-medium" aria-label="Schedule setup">
      {["Candidates", "Review & send"].map((label, index) => (
        <li key={label} aria-current={step === index + 1 ? "step" : undefined}
          className={`flex items-center gap-2 ${step > index ? "text-primary" : "text-muted-foreground"}`}>
          <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs ${step > index ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
            {step > index + 1 ? <Check className="size-4" /> : index + 1}
          </span>
          {label}
        </li>
      ))}
    </ol>
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" disabled={submit.isPending} onClick={() => navigate("/interviews")}><ArrowLeft />Back</Button>
        <p>{draftAvailable ? "Drafts are saved in this tab until invitations are sent." : "Draft storage is unavailable in this browser."}</p>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" disabled={submit.isPending} onClick={discardDraft}><Trash2 />Discard draft</Button>
        {step === 2 && !locked && <Button type="button" variant="outline" onClick={() => { setStep(1); setError(""); }}>Previous</Button>}
        {step === 1 ? <Button type="submit" form="interview-schedule-form">Continue<ArrowRight /></Button> : (
          <Button type="submit" form="interview-schedule-form" disabled={locked || !template.data || !classReady || !configurationReady}><Send />{submit.isPending ? "Sending…" : "Send invitations"}</Button>
        )}
      </div>
    </div>
    <form id="interview-schedule-form" onSubmit={step === 1 ? next : send} className="min-w-0 space-y-6 text-sm">
      {step === 1 ? <section className="min-w-0 space-y-5 rounded-xl border bg-card p-4 sm:p-6">
        <div className="flex justify-end"><CandidateImport existingEmails={candidates.map(person => person.email)} available={500 - candidates.length} onImport={people => { setManual(current => [...current, ...people.map(person => { const participantId = crypto.randomUUID(); return { ...person, key: `guest:${participantId}`, participantId }; })]); setError(""); }} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">Candidate source<select disabled={!canReadClasses} value={kind} onChange={event => { const nextKind = event.target.value as "class" | "guest"; setKind(nextKind); setPolicyOverride(false); policy.onChange(null); setDepartmentId(nextKind === "guest" ? "none" : ""); setClassId(""); setManual([]); setRemoved([]); setError(""); }} className="h-9 w-full min-w-0 rounded-md border bg-background px-3 font-normal focus-visible:ring-2 focus-visible:ring-ring">{canReadClasses && <option value="class">Class roster</option>}<option value="guest">Guest</option></select></label>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">Department<select required value={departmentId} onChange={event => { setDepartmentId(event.target.value); setPolicyOverride(false); policy.onChange(null); }} className="h-9 w-full min-w-0 rounded-md border bg-background px-3 font-normal focus-visible:ring-2 focus-visible:ring-ring"><option value="">Select a department</option>{kind === "guest" && <option value="none">No department</option>}{tenantOptions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        </div>
        {kind === "class" && <><label className="grid min-w-0 gap-1.5 text-sm font-medium">Class<select value={classId} onChange={event => { setClassId(event.target.value); setRemoved([]); }} className="h-9 w-full min-w-0 rounded-md border bg-background px-3 font-normal focus-visible:ring-2 focus-visible:ring-ring"><option value="">Choose a class</option>{classes.data?.map(item => <option key={item.id} value={item.id}>{item.code} — {item.name}</option>)}</select></label>{classes.isLoading && <p>Loading classes…</p>}{classes.isError && <p role="alert">Could not load classes. <button type="button" className="underline" onClick={() => void classes.refetch()}>Retry</button></p>}{roster.isLoading && <p>Loading roster…</p>}{roster.isError && <p role="alert">Unable to access the class roster. <button type="button" className="underline" onClick={() => void roster.refetch()}>Retry</button></p>}{classDetail.isError && <p role="alert">Could not load class details. <button type="button" className="underline" onClick={() => void classDetail.refetch()}>Retry</button></p>}</>}
        {kind === "class" && classId && roster.isSuccess && <p role="status" className="text-sm text-muted-foreground">{roster.data.length ? `Active learners loaded: ${roster.data.length}` : "There are no active learners enrolled in this class."}</p>}
        <div className="space-y-3 border-t pt-5">
          <h2 className="font-semibold">Add a candidate</h2>
          <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <label className="grid min-w-0 gap-1.5 font-medium">Name<Input maxLength={200} value={name} onChange={event => setName(event.target.value)} placeholder="Full name" /></label>
            <label className="grid min-w-0 gap-1.5 font-medium">Email<Input type="email" value={email} maxLength={254} onChange={event => setEmail(event.target.value)} placeholder="name@example.com" /></label>
            <Button type="button" variant="outline" onClick={addPerson}><UserPlus />Add candidate</Button>
          </div>
        </div>
        <div className="space-y-3">
          <h2 className="font-semibold">Selected candidates <span className="text-muted-foreground">({candidates.length})</span></h2>
          <div role="region" aria-label="Candidate list" tabIndex={0} className="max-h-72 divide-y overflow-y-auto rounded-lg border">
            {candidates.length ? candidates.map(person => <div key={person.key} className="flex items-center justify-between gap-3 px-4 py-2">
              <span className="min-w-0 break-words">{person.name} · {person.email || "Missing email"}</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => setRemoved(current => [...current, person.key])} aria-label={`Remove ${person.name}`}>Remove</Button>
            </div>) : <p className="bg-muted/20 p-5 text-center text-muted-foreground">No candidates selected.</p>}
          </div>
        </div>
      </section> : <section className="min-w-0 space-y-5 rounded-xl border bg-card p-4 sm:p-6">
        <details className="rounded-lg border bg-muted/20 px-4 py-3">
          <summary className="cursor-pointer font-medium">Recipients ({candidates.length})</summary>
          <ul className="mt-2 max-h-52 space-y-1 overflow-y-auto break-words text-muted-foreground">
            {candidates.map(person => <li key={person.key}>{person.name} · {person.email}</li>)}
          </ul>
        </details>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">Schedule name<Input required maxLength={200} disabled={locked} value={scheduleName} onChange={event => setScheduleName(event.target.value)} placeholder="e.g. Java developer interviews" /></label>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">Interview template<select required disabled={locked || templates.isLoading || templates.isError} value={templateId} onChange={event => selectTemplate(event.target.value)} className="h-9 w-full min-w-0 rounded-md border bg-background px-3 font-normal focus-visible:ring-2 focus-visible:ring-ring"><option value="">Choose a template</option>{templates.data?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        {templates.isError && <p role="alert">Could not load templates. <button type="button" className="underline" onClick={() => void templates.refetch()}>Retry</button></p>}
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">Start time<Input required type="datetime-local" disabled={locked} value={start} onChange={event => setStart(event.target.value)} /></label>
        {departmentId !== "none" && (
          <fieldset disabled={locked}>
            <InterviewRecordingPolicy departmentId={Number(departmentId)} {...policy} onChange={id => { setPolicyOverride(true); setPolicyId(id); }} />
          </fieldset>
        )}
        {template.isLoading && <p>Loading questions…</p>}{template.isError && <p role="alert">Could not load template questions. <button type="button" className="underline" onClick={() => void template.refetch()}>Retry</button></p>}
        {templates.isSuccess && templates.data.length === 0 && <p role="status">No active templates available.</p>}
        {template.data && <div className="space-y-4 border-t pt-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Template settings</h2>
            <Link className="text-xs text-primary underline" to={`/interview-templates/${templateId}`} target="_blank" rel="noopener noreferrer">View template</Link>
          </div>
          {template.data.departmentId && departmentId !== "none" && template.data.departmentId !== Number(departmentId)
            ? <p role="alert" className="text-destructive">Choose a template from the selected department.</p> : null}
          {departmentId === "none" && defaultPolicyId && <p role="alert" className="text-destructive">Select a department to use this template’s recording policy.</p>}
          {audit && !validOutcomes(outcomes) && <p role="alert" className="text-destructive">Open this template and approve the course outcomes before sending invitations.</p>}
          {audit ? <OutcomeSummary rows={outcomes} /> : <InterviewStandard standard={standard} value={standardId} onChange={setStandardOverride} disabled={locked}
            optional={template.data.interviewMode === "COACHING"} expected={expected} />}
          {isPractice && <PracticeTarget value={practiceLevel} onChange={setPracticeOverride} disabled={locked || !!expected} />}
          <p className="text-xs text-muted-foreground">{template.data.voiceProvider !== "ELEVENLABS"
            ? "Gemini uses the daily interview allowance."
            : estimate.data
              ? `ElevenLabs · Estimated reservation of ${formatUsd(estimate.data.reservedUsd)} per candidate, ${formatUsd(estimate.data.reservedUsd * candidates.length)} total. Actual usage determines the final charge.`
              : estimate.isError ? "ElevenLabs requires credit. The estimate is unavailable." : "Estimating ElevenLabs credit…"}</p>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div><dt className="text-muted-foreground">Purpose</dt><dd>{purposeLabels[purposeOf(template.data)]}</dd></div>
            <div><dt className="text-muted-foreground">Style</dt><dd>{template.data.pressureProfileName ?? "Standard"}</dd></div>
            <div><dt className="text-muted-foreground">Duration</dt><dd>{template.data.durationMinutes} min</dd></div>
            <div><dt className="text-muted-foreground">Ends locally</dt><dd>{start ? new Date(new Date(start).getTime() + template.data.durationMinutes * 60000).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—"}</dd></div>
          </dl>
          <h3 className="font-medium">Question topics</h3>
          <ol className="list-inside list-decimal space-y-2 break-words">
            {template.data.questions.map((question, index) => <li key={index} className="rounded-lg bg-muted/40 p-3">{question.question}{question.required ? " · Required" : ""}</li>)}
          </ol>
        </div>}
        {hasResults && <div role="status" className="space-y-2 rounded-md border bg-muted/30 p-4 text-sm">
          <p className="font-semibold">Scheduling results</p>
          {candidates.map(person => {
            const result = results[person.key];
            const label = result?.status === "CREATED" ? "Created" : result?.status === "SKIPPED" ? "Skipped" : result?.status === "FAILED" ? "Failed" : "Pending";
            return <p key={person.key}>{person.name}: {label}{result?.message ? ` — ${result.message}` : ""}</p>;
          })}
          {Object.values(results).some(result => result.status === "FAILED" || result.status === "SKIPPED") && <p className="text-muted-foreground">Check unsuccessful invitations before retrying. A new submission creates a separate schedule.</p>}
          <Button type="button" variant="outline" onClick={() => navigate("/interviews")}>View schedules</Button>
        </div>}
      </section>}
      {step === 2 && kind === "class" && !classReady && <p role="status" className="text-sm text-muted-foreground">{roster.isError || classDetail.isError ? "Could not load class data. Go back to try again." : "Loading class details and learners…"}</p>}
      {uncertain && !submit.isPending && <div className="space-y-2"><p role="alert" className="text-sm text-destructive">We could not confirm the previous result. Check the schedule list or use Check result before creating another schedule.</p><Button type="button" variant="outline" disabled={recover.isPending} onClick={() => recover.mutate()}>{recover.isPending ? "Checking…" : "Check result"}</Button></div>}
      {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-destructive">{error}</p>}

    </form>
  </PageScaffold>;
}
