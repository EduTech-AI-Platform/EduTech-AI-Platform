import { InterviewStandard, useInterviewStandard, PracticeTarget } from "@/features/interviewmanagement/components/InterviewStandard";
import type { InterviewTargetLevel } from "@/features/testmanagement/utils/interview_target_levels";
import { useInterviewRecordingPolicy } from "../hooks/useInterviewRecordingPolicy";
import { InterviewRecordingPolicy } from "../components/InterviewRecordingPolicy";
import { isDemoMode } from "../api/interview.api";
import { useAssessmentDepartments } from "@/features/testmanagement/hooks/useAssessmentDepartments";
import { ArrowLeft, TriangleAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PageHeader } from "@/shared/components/page/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import {
    DEFAULT_DEPARTMENT_ID,
    INTERVIEW_PATHS,
    POSITION_MAX_LENGTH,
    QUESTION_COUNT,
} from "../constants/interview.constants";
import { useAiSettings, useCreateInterview } from "../hooks/useInterviewQueries";
import { InterviewStyleField } from "../components/InterviewStyleField";
import { InterviewModeField } from "../components/InterviewModeField";
import type { VoiceProvider, InterviewMode } from "../types/interview.types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function NewInterviewPage() {
    return isDemoMode ? <InvitationForm departments={[{ id: DEFAULT_DEPARTMENT_ID, name: "Demo" }]} /> : <ScopedInvitation />;
}

function ScopedInvitation() {
    const { tenantOptions, departmentsQuery, isAccessLoading, isAccessError, refetchAccess } = useAssessmentDepartments("INTERVIEW_CREATE", "tree");
    if (isAccessLoading || departmentsQuery.isLoading) return <p role="status">Loading departments…</p>;
    if (isAccessError || departmentsQuery.isError) return (
        <Alert variant="destructive">
            <AlertTitle>Departments could not be loaded</AlertTitle>
            <AlertDescription><Button variant="outline" onClick={() => isAccessError ? void refetchAccess() : void departmentsQuery.refetch()}>Retry</Button></AlertDescription>
        </Alert>
    );
    return <InvitationForm departments={tenantOptions} />;
}

function InvitationForm({ departments }: { departments: { id: number; name: string }[] }) {
    const [department, setDepartment] = useState("");
    const selectedDepartment = departments.length === 1 ? departments[0] : departments.find(item => String(item.id) === department);
    const navigate = useNavigate();
    const { data: settings } = useAiSettings();
    const create = useCreateInterview();
    const [pressureProfileId, setPressureProfileId] = useState("");
    const [interviewMode, setInterviewMode] = useState<InterviewMode>("ASSESSMENT");
    const policy = useInterviewRecordingPolicy(selectedDepartment?.id);
    const [rubricId, setRubricId] = useState("");
    const [practiceTarget, setPracticeTarget] = useState<InterviewTargetLevel | null>(null);
    const standard = useInterviewStandard(rubricId, selectedDepartment?.id);
    const [voiceProvider, setVoiceProvider] = useState<VoiceProvider>("GEMINI");
    const [candidateName, setCandidateName] = useState("");
    const [candidateEmail, setCandidateEmail] = useState("");
    const [position, setPosition] = useState("");
    const [durationMinutes, setDurationMinutes] = useState(15);
    const [questionCount, setQuestionCount] = useState<number>(QUESTION_COUNT.default);

    const keyMissing = settings !== undefined && ![...settings.ownKeys, ...settings.systemKeys].some((key) => key.configured);
    const valid = !!selectedDepartment &&
        policy.ready &&
        (rubricId ? standard.valid : interviewMode === "COACHING") &&
        candidateName.trim().length > 0 &&
        EMAIL_PATTERN.test(candidateEmail.trim()) &&
        position.trim().length > 0 &&
        questionCount >= QUESTION_COUNT.min &&
        questionCount <= QUESTION_COUNT.max &&
        durationMinutes >= 1 && durationMinutes <= 180;

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (!selectedDepartment || !valid || keyMissing) return;
        create.mutate(
            {
                departmentId: selectedDepartment.id,
                ...policy.request,
                participantId: crypto.randomUUID(),
                candidateName: candidateName.trim(),
                candidateEmail: candidateEmail.trim(),
                position: position.trim(),
                questionCount,
                durationMinutes,
                pressureProfileId: pressureProfileId || undefined,
                interviewMode,
                enterprise: true,
                ...(rubricId ? standard.request : { targetLevel: practiceTarget ?? undefined }),
                voiceProvider,
                avatarProvider: "AUDIO_ORB",
            },
            { onSuccess: (created) => navigate(INTERVIEW_PATHS.teacherDetail(created.id)) },
        );
    };

    return (
        <div className="mx-auto w-full max-w-4xl space-y-6">
            <div>
                <Link to={INTERVIEW_PATHS.teacher} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden="true" /> All interviews</Link>
                <PageHeader title="New interview" description="Set up a private voice interview and send the candidate a link." />
            </div>

            {keyMissing && (
                <Alert variant="destructive">
                    <TriangleAlert aria-hidden="true" />
                    <AlertTitle>Set up the AI first</AlertTitle>
                    <AlertDescription>
                        The AI interviewer needs a key, yours or the system's. <Link className="underline" to={INTERVIEW_PATHS.teacherSettings}>Open Settings</Link>.
                    </AlertDescription>
                </Alert>
            )}

            <Card>
                <CardContent>
                    <form onSubmit={submit} className="space-y-5">
                        <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
                            <legend className="mb-4 text-base font-semibold">Candidate details</legend>
                            <div className="space-y-1.5">
                                <label htmlFor="candidate-name" className="text-sm font-medium">Candidate name</label>
                                <Input id="candidate-name" value={candidateName} maxLength={200} onChange={(event) => setCandidateName(event.target.value)} />
                            </div>
                            <div className="space-y-1.5">
                                <label htmlFor="candidate-email" className="text-sm font-medium">Candidate email</label>
                                <Input id="candidate-email" type="email" value={candidateEmail} maxLength={254} onChange={(event) => setCandidateEmail(event.target.value)} />
                            </div>
                            <div className="space-y-1.5">
                                <label htmlFor="position" className="text-sm font-medium">Position</label>
                                <Input id="position" value={position} maxLength={POSITION_MAX_LENGTH} placeholder="Junior Java Developer" onChange={(event) => setPosition(event.target.value)} />
                                <p className="text-xs text-muted-foreground">The AI writes its questions for this position.</p>
                            </div>
                            <div className="space-y-1.5">
                                <label htmlFor="interview-department" className="text-sm font-medium">Department</label>
                                <select id="interview-department" value={selectedDepartment?.id ?? ""} disabled={departments.length < 2}
                                    className="h-9 w-full rounded-md border bg-background px-3 text-sm" onChange={event => { setDepartment(event.target.value); policy.onChange(null); }}>
                                    {!selectedDepartment && <option value="">Select a department</option>}
                                    {departments.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                                </select>
                                {!departments.length && <p role="alert" className="text-sm text-destructive">No department is available for interview creation.</p>}
                            </div>
                        </fieldset>
                        <fieldset className="grid min-w-0 gap-5 border-t pt-4 sm:grid-cols-2">
                            <legend className="pr-3 text-base font-semibold">Conversation</legend>
                            <div className="space-y-1.5">
                                <label htmlFor="question-count" className="block text-sm font-medium">Guide topics</label>
                                <Input
                                    id="question-count"
                                    type="number"
                                    className="w-28"
                                    min={QUESTION_COUNT.min}
                                    max={QUESTION_COUNT.max}
                                    value={questionCount}
                                    onChange={(event) => setQuestionCount(Number(event.target.value))}
                                />
                                <p className="text-xs text-muted-foreground">Choose {QUESTION_COUNT.min}-{QUESTION_COUNT.max} guide topics. Follow-ups adapt to the candidate’s answers.</p>
                            </div>
                            <div className="space-y-1.5">
                                <label htmlFor="interview-duration" className="block text-sm font-medium">Duration (minutes)</label>
                                <Input id="interview-duration" type="number" className="w-28" min={1} max={180} value={durationMinutes} onChange={(event) => setDurationMinutes(Number(event.target.value))}/>
                                <button type="button" className="block text-xs text-primary underline" onClick={() => setDurationMinutes(5)}>Use 5 minutes</button>
                                <p className="text-xs text-muted-foreground">Your daily allowance limits the available time.</p>
                            </div>
                            <InterviewStyleField value={pressureProfileId} onChange={setPressureProfileId} />
                            <InterviewModeField value={interviewMode === "COACHING" ? "MOCK_INTERVIEW" : "TECHNICAL_INTERVIEW"}
                                onChange={next => setInterviewMode(next === "MOCK_INTERVIEW" ? "COACHING" : "ASSESSMENT")} />
                        </fieldset>
                        <fieldset className="grid min-w-0 gap-4 rounded-lg border bg-muted/20 p-4 sm:grid-cols-2">
                            <legend className="px-1 text-sm font-medium">Interviewer</legend>
                            <label className="space-y-1.5 text-sm font-medium">Voice
                                <select aria-label="Voice" className="block min-w-0 w-full rounded-md border bg-background px-3 py-2 font-normal" value={voiceProvider} onChange={(event) => setVoiceProvider(event.target.value as VoiceProvider)}>
                                    <option value="GEMINI">Gemini — included in allowance</option>
                                    <option value="ELEVENLABS">ElevenLabs — uses credit</option>
                                </select>
                            </label>
                            <p className="text-xs font-normal text-muted-foreground sm:col-span-2">{voiceProvider === "GEMINI"
                                ? "No app credit required. Your daily interview allowance still applies."
                                : "ElevenLabs reserves the creator's credit before starting. Unused credit is released after settlement."}</p>
                        </fieldset>
                        <InterviewStandard standard={standard} value={rubricId} onChange={setRubricId} optional={interviewMode === "COACHING"} />
                        {interviewMode === "COACHING" && !rubricId && <PracticeTarget value={practiceTarget} onChange={setPracticeTarget} />}
                        {!isDemoMode && selectedDepartment && (
                            <InterviewRecordingPolicy departmentId={selectedDepartment.id} {...policy} />
                        )}
                        <div className="flex flex-wrap justify-end gap-2 border-t pt-5">
                            <Button type="submit" disabled={!valid || keyMissing || create.isPending}>
                                {create.isPending ? "Sending..." : "Send invitation"}
                            </Button>
                            <Button type="button" variant="ghost" asChild>
                                <Link to={INTERVIEW_PATHS.teacher}>Cancel</Link>
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
