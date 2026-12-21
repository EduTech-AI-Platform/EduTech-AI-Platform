import { auditGuides, initialOutcomes, OutcomeEditor, OutcomeSummary, validOutcomes, type AuditGuide } from "./CourseOutcomes";
import { InterviewStandard, useInterviewStandard, PracticeTarget } from "@/features/interviewmanagement/components/InterviewStandard";
import type { InterviewTargetLevel } from "../../utils/interview_target_levels";
import { InterviewRecordingPolicy } from "@/features/interviewmanagement/components/InterviewRecordingPolicy";
import { useInterviewRecordingPolicy } from "@/features/interviewmanagement/hooks/useInterviewRecordingPolicy";
import { InterviewSkeleton } from "@/features/interview/components/InterviewSkeleton";
import { PageHeader } from "@/shared/components/page/PageHeader";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ArrowLeft, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  interviewTemplateApi,
  type InterviewTemplateInput,
  type CourseOutcome,
} from "@/features/testmanagement/api/interview-template.api";
import { useAssessmentDepartments } from "@/features/testmanagement/hooks/useAssessmentDepartments";
import { profileApi } from "@/features/usermanagement/api/profile.api";
import { interviewApi } from "@/features/testmanagement/pages/interview-questions/interview-api";
import { formatUsd } from "@/features/interviewmanagement/utils/money";
import { InterviewStyleField } from "@/features/interviewmanagement/components/InterviewStyleField";
import { InterviewModeField, purposeOf } from "@/features/interviewmanagement/components/InterviewModeField";
import type { VoiceProvider, AvatarProvider, InterviewMode, InterviewPurpose } from "@/features/interviewmanagement/types/interview.types";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { canStoreInterviewDraft, clearInterviewDraft, readInterviewDraft, saveInterviewDraft } from "@/features/testmanagement/utils/interviewDraft";

const categoryLabels: Record<string, string> = {
  THEORY: "Theory",
  PROBLEM_SOLVING: "Problem solving",
  CV_PROJECTS: "CV projects",
  EXPERIENCE: "Experience",
  THINKING: "Thinking",
};

function errorMessage(error: unknown, fallback = "Could not save the template. Try again."): string {
  if (isAxiosError<{ message?: string }>(error)) {
    if (error.response?.status === 403)
      return "You do not have access to this template or question set.";
    if (error.response?.status === 404)
      return "This template or question set no longer exists.";
    if (error.response?.status === 409)
      return "The template or question set has changed. Reload before saving.";
    if (error.response?.status === 503)
      return "The question service is unavailable. Try again.";
    return (
      error.response?.data?.message || fallback
    );
  }
  return error instanceof Error
    ? error.message
    : fallback;
}

const DEFAULT_LANGUAGES = "vi";
const DRAFT = "template-create";
const avatarProvider: AvatarProvider = "AUDIO_ORB";

const emptyDraft = { purpose: undefined as InterviewPurpose | undefined, outcomes: [] as CourseOutcome[], rubricId: "", practiceLevel: null as InterviewTargetLevel | null, recordingPolicyId: null as string | null, name: "", topic: "", departmentId: "", duration: "", interviewMode: "ASSESSMENT" as InterviewMode, pressureId: "", languages: DEFAULT_LANGUAGES, voiceProvider: "GEMINI" as VoiceProvider, avatarProvider: "AUDIO_ORB" as AvatarProvider, setId: "", setVersion: "", count: "", required: [] as number[], source: null as AuditGuide | null, step: 1 as 1 | 2, uncertain: false };
const LANGUAGE_OPTIONS = [
  { code: "vi", label: "Vietnamese" },
  { code: "en", label: "English" },
  { code: "ja", label: "Japanese" },
] as const;

function joinLanguages(primary: string, extras: string[]): string {
  return [primary, ...LANGUAGE_OPTIONS.map((option) => option.code).filter((code) => code !== primary && extras.includes(code))].join(",");
}

export default function InterviewTemplateFormPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const { hasPermission, user } = usePermissions();
  const editing = Boolean(id && location.pathname.endsWith("/edit"));
  const readOnly = Boolean(id && !editing);
  const canEdit = hasPermission("INTERVIEW_CREATE");
  const [draft] = useState(() => id ? emptyDraft : readInterviewDraft(DRAFT, emptyDraft));
  const [draftAvailable] = useState(canStoreInterviewDraft);
  const cleared = useRef(false);
  const {
    tenantOptions,
    departmentsQuery,
    isAccessError,
    refetchAccess,
  } = useAssessmentDepartments("INTERVIEW_CREATE", "tree");
  const { tenantOptions: readableTenants } =
    useAssessmentDepartments("INTERVIEW_READ", "tree");
  const [name, setName] = useState(draft.name);
  const [topic, setTopic] = useState(draft.topic);
  const [departmentId, setDepartmentId] = useState(draft.departmentId);
  const [duration, setDuration] = useState(draft.duration);
  const [purpose, setPurpose] = useState<InterviewPurpose>(purposeOf(draft));
  const audit = purpose === "COURSE_AUDIT";
  const interviewMode = purpose === "MOCK_INTERVIEW" ? "COACHING" : "ASSESSMENT";
  const [outcomes, setOutcomes] = useState(draft.outcomes);
  const [approved, setApproved] = useState(false);
  const [pressureId, setPressureId] = useState(draft.pressureId);
  const [languages, setLanguages] = useState(draft.languages);
  const [voiceProvider, setVoiceProvider] = useState<VoiceProvider>(draft.voiceProvider);
  const [setId, setSetId] = useState(draft.setId);
  const [setVersion, setSetVersion] = useState(draft.setVersion);
  const [count, setCount] = useState(draft.count);
  const [required, setRequired] = useState<number[]>(draft.required);
  const [source, setSource] = useState<AuditGuide | null>(draft.source);
  const [formError, setFormError] = useState("");
  const [step, setStep] = useState<1 | 2>(draft.step);
  const [uncertain, setUncertain] = useState(draft.uncertain);
  const initializedTemplate = useRef<string | null>(null);
  const [rubricId, setRubricId] = useState(draft.rubricId);
  const [practiceLevel, setPracticeLevel] = useState(draft.practiceLevel);
  const profile = useQuery({
    queryKey: ["interview-template-profile", user.email],
    queryFn: profileApi.getProfile,
    enabled: !id && canEdit && Boolean(user.email),
    retry: false,
  });
  const effectiveTenantId = id ? departmentId : String(profile.data?.departmentId ?? "");
  const standard = useInterviewStandard(rubricId, Number(effectiveTenantId) || undefined, !!effectiveTenantId && !audit);
  const policy = useInterviewRecordingPolicy(Number(effectiveTenantId), draft.recordingPolicyId);
  const { onChange: setRecordingPolicy, policyId: recordingPolicyId } = policy;
  useEffect(() => {
    if (!id && !cleared.current) saveInterviewDraft(DRAFT, { purpose, outcomes, rubricId, practiceLevel, recordingPolicyId, name, topic, departmentId, duration, interviewMode, pressureId, languages, voiceProvider, avatarProvider, setId, setVersion, count, required, source, step, uncertain });
  }, [purpose, outcomes, rubricId, practiceLevel, recordingPolicyId, id, name, topic, departmentId, duration, interviewMode, pressureId, languages, voiceProvider, setId, setVersion, count, required, source, step, uncertain]);

  const template = useQuery({
    queryKey: ["interview-template", id],
    queryFn: () => interviewTemplateApi.get(id!),
    enabled: Boolean(id),
  });
  const [primaryLanguage, ...extraLanguages] = languages.split(",");
  const estimate = useQuery({
    queryKey: ["interview-credit-estimate", Number(count), Number(duration), voiceProvider, avatarProvider],
    queryFn: () => interviewTemplateApi.estimateCredit({ questionCount: Number(count), durationMinutes: Number(duration), voiceProvider, avatarProvider }),
    enabled: canEdit && Number(count) > 0 && Number(duration) > 0,
    retry: false,
  });
  const sets = useQuery<AuditGuide[]>({
    queryKey: [audit ? "course-audit-guides" : "interview-sets", user.email],
    queryFn: audit ? auditGuides : interviewApi.list,
    enabled: !readOnly && canEdit && Boolean(user.email),
    retry: false,
  });

  useEffect(() => {
    if (!template.data || initializedTemplate.current === template.data.id)
      return;
    const item = template.data;
    initializedTemplate.current = item.id;
    // Populate the editable form once when its server record arrives.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(item.name);
    setRubricId(item.rubricId ?? "");
    setPracticeLevel(item.targetLevel ?? null);
    setRecordingPolicy(item.recordingPolicyId ?? null);
    setTopic(item.topic);
    setDepartmentId(String(item.departmentId));
    setDuration(String(item.durationMinutes));
    setPurpose(purposeOf(item));
    setOutcomes(item.outcomes ?? []);
    setApproved(false);
    setPressureId(item.pressureProfileId ?? "");
    setLanguages(item.languages ?? DEFAULT_LANGUAGES);
    setVoiceProvider(item.voiceProvider ?? "GEMINI");
    setSetId(item.setId);
    setSetVersion(item.setUpdatedAt);
    setCount(String(item.questionCount));
    setRequired(
      item.questions.flatMap((question, index) =>
        question.required ? [index] : [],
      ),
    );
    setSource({
      id: item.setId,
      title: item.setTitle,
      updatedAt: item.setUpdatedAt,
      questions: item.questions,
    });
  }, [template.data, setRecordingPolicy]);

  const save = useMutation({
    mutationFn: async () => {
      const durationMinutes = Number(duration);
      const questionCount = Number(count);
      if (!id && (!effectiveTenantId || !tenantOptions.some((tenant) => tenant.id === Number(effectiveTenantId))))
        throw new Error("Your primary department is unavailable for template creation.");
      if (!name.trim() || !topic.trim() || !effectiveTenantId || !source)
        throw new Error("Complete all required fields and select a question set.");
      if (!Number.isInteger(durationMinutes) || durationMinutes < 1)
        throw new Error("Duration must be greater than zero.");
      if (
        !Number.isInteger(questionCount) ||
        questionCount < 1 ||
        questionCount > Math.min(10, source.questions.length)
      )
        throw new Error("Enter a number between 1 and the size of the question set.");
      if (required.length > questionCount)
        throw new Error("Required questions cannot exceed the guide count.");
      const current = sets.data?.find((item) => item.id === setId);
      if (!current || current.updatedAt !== setVersion)
        throw new Error(
          "The question set changed or is unavailable. Select it again before saving.",
        );
      const body: InterviewTemplateInput = {
        name: name.trim(),
        topic: topic.trim(),
        departmentId: Number(effectiveTenantId),
        durationMinutes,
        setId,
        expectedSetUpdatedAt: setVersion,
        purpose,
        ...(audit ? {
          outcomes: outcomes.map(({ moduleId, bloomLevel, description, weight }) => ({ moduleId, bloomLevel, description: description.trim(), weight })),
          outcomesApproved: approved,
        } : {}),
        rubricId: audit ? null : rubricId || null,
        targetLevel: audit ? null : standard.selected?.targetLevel ?? (interviewMode === "COACHING" ? practiceLevel : null),
        recordingPolicyId,
        questionCount,
        requiredIndexes: required,
        interviewMode,
        pressureProfileId: pressureId || undefined,
        languages,
        voiceProvider,
        avatarProvider,
      };
      if (id) body.version = template.data?.version;
      if (!id) {
        saveInterviewDraft(DRAFT, { purpose, outcomes, rubricId, practiceLevel, recordingPolicyId, name, topic, departmentId, duration, interviewMode, pressureId, languages, voiceProvider, avatarProvider, setId, setVersion, count, required, source, step, uncertain: true });
        setUncertain(true);
      }
      return id
        ? interviewTemplateApi.update(id, body)
        : interviewTemplateApi.create(body);
    },
    onSuccess: async (saved) => {
      if (!id) { cleared.current = true; clearInterviewDraft(DRAFT); }
      setName(saved.name);
      setTopic(saved.topic);
      setDepartmentId(String(saved.departmentId));
      setDuration(String(saved.durationMinutes));
      setPurpose(purposeOf(saved));
      setOutcomes(saved.outcomes ?? []);
      setApproved(false);
      setPressureId(saved.pressureProfileId ?? "");
      setLanguages(saved.languages ?? DEFAULT_LANGUAGES);
      setVoiceProvider(saved.voiceProvider ?? "GEMINI");
      setSetId(saved.setId);
      setSetVersion(saved.setUpdatedAt);
      setCount(String(saved.questionCount));
      setRequired(
        saved.questions.flatMap((question, index) =>
          question.required ? [index] : [],
        ),
      );
      setSource({
        id: saved.setId,
        title: saved.setTitle,
        updatedAt: saved.setUpdatedAt,
        questions: saved.questions,
      });
      initializedTemplate.current = saved.id;
      await cache.invalidateQueries({ queryKey: ["interview-templates"] });
      await cache.invalidateQueries({
        queryKey: ["interview-template", saved.id],
      });
      toast.success(id ? "Template updated" : "Template created");
      navigate(`/interview-templates/${saved.id}`);
    },
    onError: (error) => {
      if (isAxiosError(error) && error.response && error.response.status < 500) setUncertain(false);
      setFormError(errorMessage(error));
    },
  });

  function selectSet(nextId: string) {
    const selected = sets.data?.find((item) => item.id === nextId) ?? null;
    setSetId(nextId);
    setSource(selected);
    setOutcomes(audit && selected ? initialOutcomes(selected) : []);
    setApproved(false);
    setSetVersion(selected?.updatedAt ?? "");
    setRequired([]);
    setCount(audit && selected ? String(Math.min(10, selected.questions.length)) : "");
    setFormError("");
  }

  function discardDraft() {
    if (!window.confirm("Discard this draft and start over? If an earlier save was interrupted, check the template list first.")) return;
    clearInterviewDraft(DRAFT);
    setRubricId(""); setPracticeLevel(null); setRecordingPolicy(null);
    setName(""); setTopic(""); setDepartmentId(""); setDuration(""); setPurpose("TECHNICAL_INTERVIEW"); setOutcomes([]); setApproved(false); setPressureId(""); setLanguages(DEFAULT_LANGUAGES);
    setVoiceProvider("GEMINI"); setSetId(""); setSetVersion(""); setCount(""); setRequired([]); setSource(null); setStep(1); setUncertain(false); setFormError("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uncertain || save.isPending) return;
    if ((rubricId && !standard.valid) || !policy.ready) {
      setFormError("Check the rubric and recording policy in Interview delivery.");
      return;
    }
    setFormError("");
    if (step === 1) {
      if (!name.trim() || !topic.trim() || !duration || !effectiveTenantId) {
        setFormError("Complete the template details and check your department.");
        return;
      }
      setStep(2);
      return;
    }
    if (audit && (!validOutcomes(outcomes) || !approved)) {
      setFormError("Define and approve learning outcomes for all modules. Weights must total 100%.");
      return;
    }
    save.mutate();
  }

  const currentSet = sets.data?.find((item) => item.id === setId);
  const sourceChanged = Boolean(
    setId &&
    sets.isSuccess &&
    (!currentSet || currentSet.updatedAt !== setVersion),
  );
  const disabled = readOnly || !canEdit || Boolean(template.data?.archived);

  return (
    <MainLayout
      pathName={{
        "interview-templates": "Interview templates",
        create: "Create template",
        edit: "Edit template",
      }}
    >
      <div className="app-page app-page--reading">
        <PageHeader
          title={readOnly ? "Interview template" : editing ? "Edit interview template" : "Create interview template"}
          description={disabled ? "Review the settings and question set used for new interviews." : "Choose how the interview runs and which topics it should cover."}
          meta={template.data && <span className="text-sm text-muted-foreground">Version {template.data.version}{template.data.archived && " · Archived"}</span>}
        />
        {!(id && (template.isLoading || template.isError)) && <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex flex-wrap items-center gap-3"><Button type="button" variant="outline" disabled={save.isPending} onClick={() => navigate("/interview-templates")}><ArrowLeft />Back</Button>{!id && <p className="text-muted-foreground">{draftAvailable ? "Your draft is saved in this tab until you create the template." : "Draft storage is unavailable in this browser."}</p>}</div>
          <div className="ml-auto flex flex-wrap justify-end gap-2">
            {!id && <Button type="button" disabled={save.isPending} onClick={discardDraft}><Trash2 />Discard draft</Button>}
            {!readOnly && step === 2 && <Button type="button" variant="outline" onClick={() => { setStep(1); setFormError(""); }}>Previous</Button>}
            {readOnly && canEdit && !template.data?.archived && <Button type="button" onClick={() => navigate(`/interview-templates/${id}/edit`)}>Edit template</Button>}
            {!disabled && <Button type="submit" form="interview-template-form" disabled={save.isPending || uncertain || (step === 2 && (sets.isLoading || sets.isError || sourceChanged || (audit && (!approved || !validOutcomes(outcomes)))))}>{save.isPending ? "Saving…" : step === 1 ? "Continue" : "Save template"}</Button>}
          </div>
          {!id && uncertain && !save.isPending && <p role="alert" className="w-full text-destructive">Template creation could not be confirmed. Check the template list before trying again to avoid duplicates.</p>}
        </div>}
        {id && template.isLoading ? (
          <InterviewSkeleton label="Loading template…" layout="detail" />
        ) : id && template.isError ? (
          <div role="alert" className="space-y-3">
            <p>Could not load interview templates.</p>
            <Button variant="outline" onClick={() => void template.refetch()}>
              Retry
            </Button>
          </div>
        ) : (
          <form id="interview-template-form" onSubmit={submit} className="min-w-0 space-y-6">
            {!disabled && <div aria-label="Template steps" className="rounded-lg border bg-muted/30 p-4 text-sm">
              <p className="font-medium">Step {step} of 2 · {step === 1 ? "Template details" : "Question set"}</p>
              <p className="mt-1 text-muted-foreground">Review the question set in step 2 before saving the template.</p>
            </div>}
            {(disabled || step === 1) && (
            <>
            <Card>
              <CardHeader>
                <CardTitle>Template details</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
                <InterviewModeField allowAudit value={purpose} disabled={disabled} onChange={next => {
                  if (audit !== (next === "COURSE_AUDIT")) {
                    selectSet("");
                    setRubricId("");
                    setPracticeLevel(null);
                  }
                  setPurpose(next);
                }} />
                <label className="grid gap-1.5 text-sm font-medium">
                  Template name
                  <Input
                    value={name}
                    maxLength={200}
                    required
                    disabled={disabled}
                    onChange={(event) => setName(event.target.value)}
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  Topic
                  <Input required value={topic} maxLength={500} disabled={disabled}
                    placeholder={audit ? "e.g. Java Core · Collections" : "e.g. Java backend development"}
                    onChange={event => setTopic(event.target.value)} />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  Department
                  <span className="font-normal">
                    {profile.isLoading && !id ? "Loading department…" :
                      (id ? readableTenants : tenantOptions).find(
                        (tenant) => tenant.id === Number(effectiveTenantId),
                      )?.name ?? "Department unavailable"}
                  </span>
                  {!id && profile.isError && (
                    <span className="text-xs text-destructive" role="alert">
                      Could not load your profile. <button type="button" className="underline" onClick={() => void profile.refetch()}>Retry</button>
                    </span>
                  )}
                  {!id && profile.isSuccess && !profile.data.departmentId && (
                    <span className="text-xs text-destructive" role="alert">Your account has no primary department.</span>
                  )}
                  {!readOnly && (isAccessError || departmentsQuery.isError) && (
                    <span className="text-xs text-destructive" role="alert">
                      Could not load your department.{" "}
                      <button
                        type="button"
                        className="underline"
                        onClick={() => {
                          if (isAccessError) void refetchAccess();
                          else void departmentsQuery.refetch();
                        }}
                      >
                        Retry
                      </button>
                    </span>
                  )}
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  Duration (minutes)
                  <select
                    className="h-9 w-full min-w-0 rounded-md border bg-background px-3 font-normal focus-visible:ring-2 focus-visible:ring-ring"
                    required
                    disabled={disabled}
                    value={duration}
                    onChange={(event) => setDuration(event.target.value)}
                  >
                    <option value="">Choose a duration</option>
                    {duration && ![5, 15, 30, 45, 60, 75, 90, 105, 120].includes(Number(duration)) && (
                      <option value={duration}>{duration} min</option>
                    )}
                    {[5, 15, 30, 45, 60, 75, 90, 105, 120].map((minutes) => (
                      <option key={minutes} value={minutes}>{minutes} min</option>
                    ))}
                  </select>
                </label>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Interview delivery</CardTitle>
                {purpose === "TECHNICAL_INTERVIEW" && <p className="text-sm text-muted-foreground">A rubric is required before sending invitations. You can set a default here.</p>}
              </CardHeader>
              <CardContent className="grid gap-6 md:grid-cols-2 [&>*]:min-w-0">
                {!audit && <InterviewStandard standard={standard} value={rubricId} onChange={setRubricId} optional disabled={disabled} />}
                {!rubricId && interviewMode === "COACHING" && <PracticeTarget value={practiceLevel} onChange={setPracticeLevel} disabled={disabled} />}
                {effectiveTenantId && <fieldset disabled={disabled}>
                  <InterviewRecordingPolicy departmentId={Number(effectiveTenantId)} {...policy} />
                </fieldset>}
                <InterviewStyleField value={pressureId} onChange={setPressureId}
                  readOnlyName={disabled ? template.data?.pressureProfileName ?? "Standard" : undefined} />
                <fieldset className="grid content-start gap-3 border-t pt-5 text-sm" disabled={disabled}>
                  <legend className="mb-1 font-medium">Interviewer voice and avatar</legend>
                  <label className="grid gap-1.5 font-medium">Voice
                    <select className="h-9 w-full min-w-0 rounded-md border bg-background px-3 font-normal focus-visible:ring-2 focus-visible:ring-ring" value={voiceProvider} onChange={(event) => setVoiceProvider(event.target.value as VoiceProvider)}>
                      <option value="GEMINI">Gemini - basic</option>
                      <option value="ELEVENLABS">ElevenLabs - premium</option>
                    </select>
                  </label>
                  <p className="text-xs text-muted-foreground">Voice orb is free. Gemini uses the interview allowance. ElevenLabs reserves credit from the interview owner.</p>
                  {estimate.data && <p role="status">Estimated credit reservation (not the final charge): {formatUsd(estimate.data.reservedUsd)}</p>}
                  {estimate.isError && <p role="alert">The credit estimate is unavailable. Please check again before starting the interview.</p>}
                </fieldset>
                <fieldset className="grid content-start gap-2 border-t pt-5 text-sm" disabled={disabled}>
                  <legend className="mb-1 font-medium">Interview language</legend>
                  <label className="grid gap-1.5 font-medium">
                    Primary language
                    <select
                      className="h-9 w-full min-w-0 rounded-md border bg-background px-3 font-normal focus-visible:ring-2 focus-visible:ring-ring"
                      value={primaryLanguage}
                      onChange={(event) => setLanguages(joinLanguages(event.target.value, extraLanguages))}
                    >
                      {LANGUAGE_OPTIONS.map((option) => (
                        <option key={option.code} value={option.code}>{option.label}</option>
                      ))}
                    </select>
                  </label>
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="font-medium">Additional answer languages</span>
                    {LANGUAGE_OPTIONS.filter((option) => option.code !== primaryLanguage).map((option) => (
                      <label key={option.code} className="flex items-center gap-2 font-normal">
                        <input
                          type="checkbox"
                          checked={extraLanguages.includes(option.code)}
                          onChange={(event) => setLanguages(joinLanguages(primaryLanguage, event.target.checked
                            ? [...extraLanguages, option.code]
                            : extraLanguages.filter((code) => code !== option.code)))}
                        />
                        {option.label}
                      </label>
                    ))}
                  </div>
                  <span className="text-xs font-normal text-muted-foreground">
                    The primary language is used for questions, speech and reports. Candidates can also answer in the selected languages.
                  </span>
                </fieldset>
              </CardContent>
            </Card>
            </>
            )}
            {!disabled && step === 2 && estimate.data && <p role="status" className="text-sm">Estimated credit reservation (not the final charge): {formatUsd(estimate.data.reservedUsd)}</p>}
            {!disabled && step === 2 && estimate.isError && <p role="alert" className="text-sm">The credit estimate is unavailable. Please check again before starting the interview.</p>}
            {(disabled || step === 2) && (
            <Card>
              <CardHeader>
                <CardTitle>Question scope</CardTitle>
                <p className="text-sm text-muted-foreground">Guide questions set the scope. The interviewer can ask follow-ups while time remains.</p>
                {setVersion && !Number.isNaN(Date.parse(setVersion)) && <p className="text-xs text-muted-foreground">Question set updated {new Date(setVersion).toLocaleString("en-GB")}</p>}
              </CardHeader>
              <CardContent className="space-y-4">
                {readOnly ? (
                  <p className="text-sm font-medium">
                    {source?.title ?? "Question set unavailable"}
                  </p>
                ) : (
                  <label className="grid gap-1.5 text-sm font-medium">
                    {audit ? "Course audit set" : "Question set"}
                    <select
                      required
                      value={setId}
                      disabled={disabled || sets.isLoading || sets.isError}
                      onChange={(event) => selectSet(event.target.value)}
                      className="h-9 w-full min-w-0 rounded-md border bg-background px-3 font-normal focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="">Choose a question set</option>
                      {sets.data?.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </select>
                    {sets.isLoading && (
                      <span className="text-xs text-muted-foreground">
                        Loading question sets…
                      </span>
                    )}
                    {sets.isError && (
                      <span role="alert" className="text-xs text-destructive">
                        {errorMessage(sets.error, "Could not load question sets. Try again.")}{" "}
                        <button
                          type="button"
                          className="underline"
                          onClick={() => void sets.refetch()}
                        >
                          Retry
                        </button>
                      </span>
                    )}
                    {sets.isSuccess && !sets.data.length && (
                      <span className="text-xs text-muted-foreground">
                        You have no question sets yet.
                      </span>
                    )}
                  </label>
                )}
                {audit && !disabled && hasPermission("QUESTION_READ") && (
                  <a className="text-sm text-primary underline" href="/audit-course" target="_blank" rel="noopener noreferrer">Manage course audit sets</a>
                )}
                {audit && source && (disabled ? <OutcomeSummary rows={outcomes} /> :
                  <OutcomeEditor key={setId + setVersion} setId={setId} rows={outcomes} approved={approved} onApprove={setApproved}
                    onChange={rows => { setOutcomes(rows); setApproved(false); }} />)}
                {sourceChanged && (
                  <div
                    role="alert"
                    className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
                  >
                    <p>
                      The source changed or is unavailable.
                      The saved questions are shown below.
                    </p>
                    {currentSet && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-2"
                        onClick={() => selectSet(currentSet.id)}
                      >
                        Use latest version
                      </Button>
                    )}
                  </div>
                )}
                {source && (
                  <>
                    <label className="grid max-w-xs gap-1.5 text-sm font-medium">
                      Guide question count
                      <Input
                        type="number"
                        min={1}
                        max={Math.min(10, source.questions.length)}
                        step={1}
                        required
                        disabled={disabled}
                        value={count}
                        placeholder={`1 to ${Math.min(10, source.questions.length)}`}
                        onChange={(event) => setCount(event.target.value)}
                      />
                    </label>
                    <p className="text-sm text-muted-foreground">
                      {source.questions.length} available · {required.length} required
                      {count && ` · ${Math.max(0, Number(count) - required.length)} optional`}
                    </p>
                    {count && Number(count) === source.questions.length && <p className="text-sm text-muted-foreground">All questions are included in the guide.</p>}
                    <fieldset disabled={disabled} className="space-y-3">
                      <legend className="mb-2 text-sm font-semibold">
                        Mark required questions
                      </legend>
                      {source.questions.map((question, index) => (
                        <div key={index} className="rounded-lg border p-4">
                          <label className="flex items-start gap-3 text-sm">
                            <input
                              type="checkbox"
                              className="mt-1"
                              checked={required.includes(index)}
                              onChange={(event) =>
                                setRequired((current) =>
                                  event.target.checked
                                    ? [...current, index]
                                    : current.filter(
                                        (value) => value !== index,
                                      ),
                                )
                              }
                            />
                            <span>
                              <span className="font-medium">
                                {question.question}
                              </span>
                              <span className="mt-1 block text-xs text-muted-foreground">
                                {audit ? "Course material" : categoryLabels[question.category] ?? question.category}{" "}
                                · Required
                              </span>
                            </span>
                          </label>
                          <p className="ml-7 mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                            Suggested answer: {question.suggestedAnswer}
                          </p>
                        </div>
                      ))}
                    </fieldset>
                  </>
                )}
              </CardContent>
            </Card>
            )}
            {formError && (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            )}
          </form>
        )}
      </div>
    </MainLayout>
  );
}
