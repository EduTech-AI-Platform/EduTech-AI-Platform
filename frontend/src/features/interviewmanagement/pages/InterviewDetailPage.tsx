import { purposeLabels, purposeOf } from "@/features/interviewmanagement/components/InterviewModeField";
import { targetLevelLabel } from "../../testmanagement/utils/interview_target_levels";
import { ArrowLeft, Ban, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PageHeader } from "@/shared/components/page/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/utils";
import { messageOf, statusOf, HTTP } from "../api/interview.errors";
import { AiUsagePanel } from "../components/AiUsagePanel";
import { DemoMailbox } from "../components/DemoMailbox";
import { FlowDiagram } from "../components/FlowDiagram";
import { InterviewStatusBadge } from "../components/InterviewStatusBadge";
import { InterviewRubricPanel } from "../components/InterviewRubricPanel";
import { InvitationList } from "../components/InvitationList";
import { ConsentRecordPanel } from "../components/ConsentRecordPanel";
import { RecordingDeletePanel } from "../components/RecordingDeletePanel";
import { RecordingPlayer, type SeekRequest } from "../components/RecordingPlayer";
import { ReportPanel } from "../components/ReportPanel";
import { ResendForm } from "../components/ResendForm";
import { ScorecardPanel } from "../components/ScorecardPanel";
import { ReopenPanel, ReviewPanel } from "../components/ReviewPanel";
import { StatusTimeline } from "../components/StatusTimeline";
import { TranscriptPanel } from "../components/TranscriptPanel";
import {
    CANCELLABLE_STATUSES,
    INTERVIEW_PATHS,
    RESENDABLE_STATUSES,
    STATUS_PRESENTATION,
} from "../constants/interview.constants";
import {
    useAiUsage,
    useApproveReport,
    useCancelInterview,
    useDeleteRecording,
    useDemoMailbox,
    useInterview,
    useInterviewRubric,
    useInvitations,
    useRejectReport,
    useReopenReport,
    useReport,
    useResendInvitation,
    useRetryReport,
} from "../hooks/useInterviewQueries";
import type { EvidenceSelection } from "../types/interview.types";
import { formatDateTime } from "../utils/format";
import { activeSegmentIndex } from "../utils/playback";
import { reportViewOf } from "../utils/report";
import { segmentElementId, segmentIndexOf } from "../utils/transcriptAnchors";

export default function InterviewDetailPage() {
    const { id = "" } = useParams();
    const interviewQuery = useInterview(id);
    const interview = interviewQuery.data;
    const report = useReport(id, interview?.status).data;
    const owner = report?.owner === true;
    const rubric = useInterviewRubric(id, owner);
    const aiUsage = useAiUsage(id, interview?.status).data;
    const invitations = useInvitations(id, interview?.status).data ?? [];
    const mails = (useDemoMailbox().data ?? []).filter((mail) => mail.interviewId === id);
    const resend = useResendInvitation(id);
    const cancel = useCancelInterview(id);
    const approve = useApproveReport(id);
    const reject = useRejectReport(id);
    const reopen = useReopenReport(id);
    const retry = useRetryReport(id);
    const deleteRecording = useDeleteRecording(id);
    const [selected, setSelected] = useState<EvidenceSelection | null>(null);
    const [position, setPosition] = useState(0);
    const [seek, setSeek] = useState<SeekRequest | null>(null);

    const showEvidence = (selection: EvidenceSelection) => {
        setSelected(selection);
        const index = segmentIndexOf(report?.transcript ?? [], selection.quote);
        document.getElementById(segmentElementId(index))?.scrollIntoView({ behavior: "smooth", block: "center" });
    };

    if (interviewQuery.isError) {
        const missing = statusOf(interviewQuery.error) === HTTP.notFound;
        return (
            <Alert variant="destructive">
                <AlertTitle>{missing ? "This interview does not exist" : "The interview could not be loaded"}</AlertTitle>
                <AlertDescription><Link className="underline" to={INTERVIEW_PATHS.teacher}>Back to the list</Link></AlertDescription>
            </Alert>
        );
    }
    if (!interview) {
        return <div className="space-y-3"><Skeleton className="h-10 w-72" /><Skeleton className="h-32" /></div>;
    }

    const targeted = purposeOf(interview) === "TECHNICAL_INTERVIEW" && (!!interview.targetLevel || !!report?.rubric?.criteria.some(item => item.targetLevel));
    const draft = report ? reportViewOf(report) : null;
    const requiresScores = draft?.criteria.some(item => item.score === null);
    const recorded = report?.media ?? [];
    const deciding = approve.isPending || reject.isPending || reopen.isPending;
    const presentation = STATUS_PRESENTATION[interview.status];
    const canCancel = CANCELLABLE_STATUSES.includes(interview.status);
    const canResend = RESENDABLE_STATUSES.includes(interview.status);
    const candidateName = interview.candidateName ?? "Candidate";

    return (
        <div className="space-y-6">
            <Link to={INTERVIEW_PATHS.teacher} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                <ArrowLeft className="size-4" aria-hidden="true" /> All interviews
            </Link>

            <PageHeader
                title={candidateName}
                description={<>{interview.position ?? "No position"} · {purposeLabels[purposeOf(interview)]} · {interview.targetLevel && <>Target {targetLevelLabel(interview.targetLevel)} · </>}{interview.questionCount} topics · created {formatDateTime(interview.createdAt)}</>}
                badge={<InterviewStatusBadge status={interview.status} />}
            />

            <section aria-label="Interview progress" className="min-w-0 space-y-3 rounded-xl border bg-card p-4 shadow-sm">
                <div className="overflow-x-auto"><FlowDiagram currentStatus={interview.status} /></div>
                <p className="text-sm text-muted-foreground">{presentation.meaning}</p>
            </section>

            {owner && <InterviewRubricPanel frozen={interview.enterprise} id={id} status={interview.status} />}

            {interview.status === "REPORT_FAILED" && (
                <Alert variant="destructive">
                    <AlertTitle>The report could not be written</AlertTitle>
                    <AlertDescription className="space-y-2">
                        <p>{report?.lastError ?? "The AI did not answer in time."} The answers are saved. You can ask for the report again.</p>
                        {owner && <Button size="sm" disabled={retry.isPending || !rubric.data} onClick={() => retry.mutate()}>
                            <RefreshCw aria-hidden="true" /> Write the report again
                        </Button>}
                    </AlertDescription>
                </Alert>
            )}

            {interview.status === "PENDING_REVIEW" && owner && report && (
                <Card>
                    <CardHeader>
                        <CardTitle>Your decision</CardTitle>
                        <CardDescription>The AI report is a draft. Read the transcript below before you decide.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {requiresScores && <p className="mb-3 text-sm text-amber-800">
                            Some criteria need a reviewer score. <Link className="underline" to={`/interviews/${id}/report`}>Review missing scores</Link>
                        </p>}
                        <ReviewPanel requiresScores={requiresScores} busy={deciding} onApprove={() => approve.mutate()} onReject={(reason) => reject.mutate(reason)} />
                    </CardContent>
                </Card>
            )}

            {interview.status === "APPROVED" && owner && report?.autoApproved && (
                <Card>
                    <CardHeader><CardTitle>Approved by the system</CardTitle></CardHeader>
                    <CardContent><ReopenPanel busy={deciding} onReopen={() => reopen.mutate()} /></CardContent>
                </Card>
            )}

            {report && draft && (
                <Card>
                    <CardHeader><CardTitle>AI report</CardTitle></CardHeader>
                    <CardContent><ReportPanel report={report} targeted={targeted} /></CardContent>
                </Card>
            )}

            {report && !draft && report.score100 !== null && (
                <Card>
                    <CardHeader><CardTitle>Result</CardTitle></CardHeader>
                    <CardContent>
                        <p className="text-sm">Score {report.score100} out of 100{!targeted && report.rank ? `, rank ${report.rank}` : ""}. Only the person who created the interview sees the details.</p>
                    </CardContent>
                </Card>
            )}

            {owner && recorded.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle>Recording</CardTitle>
                        <CardDescription>Recordings are available for up to 21 days after the interview. Select a transcript timestamp to jump to that moment. Each view is logged.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <RecordingPlayer media={recorded} seek={seek} onPosition={setPosition} />
                        <div className="mt-4 border-t pt-4">
                            <RecordingDeletePanel busy={deleteRecording.isPending} onDelete={() => deleteRecording.mutate()} />
                        </div>
                    </CardContent>
                </Card>
            )}

            {owner && report?.consents && (
                <Card>
                    <CardHeader>
                        <CardTitle>What the candidate agreed to</CardTitle>
                        <CardDescription>Kept word for word before the interview started. It cannot be changed.</CardDescription>
                    </CardHeader>
                    <CardContent><ConsentRecordPanel consents={report.consents} /></CardContent>
                </Card>
            )}

            {owner && recorded.length === 0 && report?.recordingDeletedAt && (
                <Alert>
                    <AlertTitle>The recording was deleted</AlertTitle>
                    <AlertDescription>It was removed on {formatDateTime(report.recordingDeletedAt)}, after the retention time or at the request of the interviewer. The transcript and the report are kept.</AlertDescription>
                </Alert>
            )}

            {owner && (report?.transcript?.length ?? 0) > 0 && (
                <div className={cn("grid items-start gap-6", draft && "lg:grid-cols-2")}>
                    <Card>
                        <CardHeader><CardTitle>Transcript</CardTitle></CardHeader>
                        <CardContent>
                            <TranscriptPanel
                                segments={report?.transcript ?? []}
                                selected={selected}
                                activeIndex={recorded.length > 0 ? activeSegmentIndex(report?.transcript ?? [], position) : -1}
                                onSeek={recorded.length > 0 ? (milliseconds) => setSeek({ milliseconds, nonce: Date.now() }) : undefined}
                            />
                        </CardContent>
                    </Card>
                    {report && draft && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Scorecard</CardTitle>
                                <CardDescription>Click a quote to see where the candidate said it.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <ScorecardPanel report={report} selected={selected} onSelect={showEvidence} />
                            </CardContent>
                        </Card>
                    )}
                </div>
            )}

            {aiUsage && (
                <Card>
                    <CardHeader>
                        <CardTitle>AI usage</CardTitle>
                        <CardDescription>Every AI call this interview made. The cost is what the provider charges, measured to keep an eye on spending.</CardDescription>
                    </CardHeader>
                    <CardContent><AiUsagePanel usage={aiUsage} /></CardContent>
                </Card>
            )}

            <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
                <Card>
                    <CardHeader><CardTitle>History</CardTitle></CardHeader>
                    <CardContent><StatusTimeline history={interview.history} /></CardContent>
                </Card>
                <Card>
                    <CardHeader><CardTitle>Invitations</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                        <InvitationList invitations={invitations} />
                        {canResend && (
                            <div className="space-y-2 border-t pt-4">
                                <p className="text-sm font-medium">Candidate lost the link?</p>
                                <p className="text-xs text-muted-foreground">A new link replaces the old one. Their answers so far are kept.</p>
                                <ResendForm defaultName={candidateName} busy={resend.isPending} onSend={(recipient) => resend.mutate(recipient)} />
                                {resend.isError && <p role="alert" className="text-sm text-destructive">{messageOf(resend.error)}</p>}
                            </div>
                        )}
                        {canCancel && (
                            <Button variant="outline" size="sm" disabled={cancel.isPending} onClick={() => cancel.mutate(null)}>
                                <Ban aria-hidden="true" /> Cancel this interview
                            </Button>
                        )}
                    </CardContent>
                </Card>
            </div>

            {mails.length > 0 && <DemoMailbox mails={mails} />}
        </div>
    );
}
