import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { LoaderCircle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { createInterviewHttpGateway, interviewError, rankOf, score100, type AiReport, type Evidence, type InterviewReport, type InterviewReportGateway, type InterviewStatus } from "../api/interview_http.api";
import { ReportCriteriaTable, type DraftScore } from "../components/ReportCriteriaTable";
import { scoreProblem } from "../utils/reportScores";
import { RubricAttachCard } from "../components/RubricAttachCard";
import { TranscriptPanel } from "../components/TranscriptPanel";
import { DevToolsPanel } from "../components/DevToolsPanel";

const STATUS_LABEL: Record<InterviewStatus, string> = {
  INVITED: "Invited", READY: "Ready", IN_PROGRESS: "In progress", REPORTING: "AI grading", REPORT_FAILED: "Grading failed",
  PENDING_REVIEW: "Waiting for review", APPROVED: "Approved", REJECTED: "Rejected", EXPIRED: "Expired", CANCELLED: "Cancelled", ABANDONED: "Abandoned", FAILED: "Failed",
};
const STATUS_TONE: Partial<Record<InterviewStatus, string>> = {
  PENDING_REVIEW: "bg-amber-50 text-amber-800", APPROVED: "bg-emerald-50 text-emerald-800", REJECTED: "bg-red-50 text-red-800",
  REPORT_FAILED: "bg-red-50 text-red-800", REPORTING: "bg-blue-50 text-blue-800",
};
const POLL_MS = 10000;
const surface = "rounded-xl border border-slate-200 bg-white p-5";
const primary = "bg-[#1e40af] text-white hover:bg-blue-900";

function draftFrom(report: AiReport | null): Record<string, DraftScore> {
  return Object.fromEntries((report?.criteria ?? []).map(item => [item.key, { score: String(item.score), levelLabel: item.levelLabel ?? null, rationale: item.rationale }]));
}

/** Trang báo cáo phỏng vấn: gắn rubric, theo dõi AI chấm, người tạo buổi sửa điểm rồi duyệt hoặc từ chối. */
export function InterviewReportContent({ gateway, devTools = false }: { gateway: InterviewReportGateway; devTools?: boolean }) {
  const { interviewId = "" } = useParams();
  const [report, setReport] = useState<InterviewReport>();
  const [loadError, setLoadError] = useState("");
  const [draft, setDraft] = useState<Record<string, DraftScore>>({});
  const [summary, setSummary] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [highlighted, setHighlighted] = useState<number>();
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [reason, setReason] = useState("");

  const accept = useCallback((next: InterviewReport) => {
    setReport(next);
    const current = next.review ?? next.ai;
    setDraft(draftFrom(current));
    setSummary(current?.summary ?? "");
    setDirty(false);
  }, []);
  // Lỗi tải chỉ chặn trang khi chưa có báo cáo; lần tải sau thành công thì xoá lỗi để trang tự hồi phục.
  const reload = useCallback(() => gateway.getReport(interviewId)
    .then(next => { setLoadError(""); accept(next); })
    .catch(reason => setLoadError(interviewError(reason))), [gateway, interviewId, accept]);
  useEffect(() => { void reload(); }, [reload]);
  // Trong lúc phỏng vấn hoặc AI đang chấm, tải lại định kỳ để thấy kết quả mà không phải bấm.
  useEffect(() => {
    if (!report || dirty || !["IN_PROGRESS", "REPORTING"].includes(report.status)) return;
    const timer = window.setInterval(() => { void reload(); }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [report, dirty, reload]);

  const rubric = report?.rubric ?? null;
  const reviewing = !!report?.owner && report.status === "PENDING_REVIEW";
  const problems = useMemo(() => rubric ? rubric.criteria.filter(criterion => draft[criterion.key] && scoreProblem(draft[criterion.key].score, criterion)) : [], [rubric, draft]);
  const preview = useMemo(() => {
    if (!report) return undefined;
    // Đã quyết: chỉ hiện điểm đã lưu (bị từ chối thì không có điểm), kể cả cho người không tạo buổi phỏng vấn.
    if (report.decidedAt) return report.score100 !== null ? { score: report.score100, rank: report.rank } : undefined;
    if (!rubric) return undefined;
    if (!Object.keys(draft).length || problems.length) return report.score100 !== null ? { score: report.score100, rank: report.rank } : undefined;
    const total = rubric.criteria.reduce((sum, criterion) => sum + Math.round(Number(draft[criterion.key]?.score ?? 0) * 100), 0) / 100;
    const max = rubric.criteria.reduce((sum, criterion) => sum + criterion.maxScore, 0);
    const score = score100(total, max);
    return { score, rank: rankOf(score) };
  }, [rubric, report, draft, problems]);

  async function act(action: () => Promise<void>, success?: string) {
    setBusy(true);
    try { await action(); if (success) toast.success(success); }
    catch (reason) { toast.error(interviewError(reason)); }
    finally { setBusy(false); }
  }

  function reviewBody() {
    const source = report!.review ?? report!.ai!;
    return {
      expectedVersion: report!.version ?? 0,
      criteria: rubric!.criteria.map(criterion => ({
        key: criterion.key, score: Number(draft[criterion.key].score), levelLabel: draft[criterion.key].levelLabel, rationale: draft[criterion.key].rationale.trim(),
        evidence: source.criteria.find(item => item.key === criterion.key)?.evidence ?? [],
      })),
      summary: summary.trim(), strengths: source.strengths, concerns: source.concerns,
    };
  }
  const saveEdits = () => act(async () => accept(await gateway.saveReview(interviewId, reviewBody())), "Your edits were saved. The AI proposal is kept.");
  const approve = () => act(async () => {
    // Nhận ngay bản đã lưu (version mới): nếu bước duyệt lỗi, bấm lại sẽ không gửi lại version cũ.
    if (dirty) accept(await gateway.saveReview(interviewId, reviewBody()));
    accept(await gateway.approve(interviewId));
    setConfirmApprove(false);
  }, "Report approved.");
  const reject = () => act(async () => { accept(await gateway.reject(interviewId, reason.trim())); setRejecting(false); }, "Report rejected.");
  const reopen = () => act(async () => { accept(await gateway.reopen(interviewId)); setReopening(false); }, "The report is open for review again.");

  function showEvidence(evidence: Evidence) {
    const segments = report?.transcript ?? [];
    if (evidence.startMs === undefined || evidence.startMs === null || !segments.length) return;
    const at = evidence.startMs;
    let index = segments.findIndex(segment => at >= segment.startMs && at <= segment.endMs);
    if (index < 0) index = segments.reduce((best, segment, i) => Math.abs(segment.startMs - at) < Math.abs(segments[best].startMs - at) ? i : best, 0);
    setHighlighted(index);
    document.getElementById(`segment-${index}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  if (loadError && !report) return <div className="mx-auto max-w-3xl space-y-3 py-10">
    <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{loadError}</p>
    <Button variant="outline" onClick={() => { setLoadError(""); void reload(); }}><RefreshCw className="size-4" />Try again</Button>
  </div>;
  if (!report) return <p role="status" className="flex items-center gap-2 py-10 text-sm text-slate-500"><LoaderCircle className="size-4 animate-spin" />Loading the interview report…</p>;
  const finalReport = report.review ?? report.ai;
  const decided = report.status === "APPROVED" || report.status === "REJECTED";

  return <div className="mx-auto max-w-[1440px] space-y-6 py-7 text-[#0b1c30]">
    <div className="flex flex-wrap items-end justify-between gap-4"><div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-800">Interviews / Report</p>
      <h1 className="text-3xl font-bold tracking-tight">Interview report</h1>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_TONE[report.status] ?? "bg-slate-100 text-slate-700"}`}>{STATUS_LABEL[report.status]}</span>
        {report.status === "APPROVED" && report.autoApproved && <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-800">Approved automatically</span>}
        {report.model && <span className="text-xs">Graded by {report.model}</span>}
        {report.owner && report.status === "APPROVED" && report.autoApproved && <Button variant="outline" size="sm" disabled={busy} onClick={() => setReopening(true)}><RefreshCw />Reopen for review</Button>}</p></div>
      {preview && <div className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-right"><p className="text-xs uppercase tracking-wide text-slate-500">{decided ? "Final score" : "Total"}</p>
        <p className="text-2xl font-bold tabular-nums">{`${Number(preview.score.toFixed(2))} / 100`}</p><p className="text-sm font-semibold text-blue-900">{preview.rank}</p></div>}
    </div>

    {loadError && <p role="status" className="rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-900">Could not refresh the report ({loadError}). It will try again shortly.</p>}

    {!report.owner && <p className={`${surface} text-sm text-slate-600`}>Only the person who created this interview can see the AI report and review it.{report.status === "APPROVED" ? " The approved result is shown above." : ""}</p>}

    {report.owner && (report.status === "INVITED" || report.status === "READY" || (report.status === "REPORT_FAILED" && !rubric)) && <RubricAttachCard rubric={rubric} editable load={gateway.listInterviewRubrics}
      onAttach={async rubricId => { await gateway.attachRubric(interviewId, rubricId); toast.success("Rubric attached."); await reload(); }} />}
    {report.owner && report.status === "IN_PROGRESS" && <p className={`${surface} text-sm text-slate-600`}>The interview is in progress. The AI starts grading as soon as it ends{rubric ? ` against "${rubric.title}"` : ""}.</p>}
    {report.owner && report.status === "REPORTING" && <p role="status" className={`${surface} flex items-center gap-2 text-sm text-blue-900`}><LoaderCircle className="size-4 animate-spin" />The AI is grading this interview. This page refreshes on its own.{report.lastError ? ` Last attempt failed: ${report.lastError}. Retrying.` : ""}</p>}
    {report.owner && report.status === "REPORT_FAILED" && <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-5">
      <p role="alert" className="text-sm text-red-800"><strong>AI grading failed.</strong> {report.lastError}</p>
      <Button variant="outline" className="bg-white" disabled={busy} onClick={() => act(async () => { await gateway.retry(interviewId); await reload(); }, "Grading was queued again.")}><RefreshCw />Retry grading</Button>
    </div>}

    {report.owner && rubric && finalReport && <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-5">
        {/* Ghi chú của AI (bản sửa của người duyệt không mang ghi chú), để lý do bị giữ lại không mất sau khi lưu sửa. */}
        {!!report.ai?.notes.length && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {report.status === "PENDING_REVIEW" && <p className="font-semibold">Held for review because the AI flagged:</p>}
          <ul className="list-inside list-disc">{report.ai.notes.map(note => <li key={note}>{note}</li>)}</ul></div>}
        <ReportCriteriaTable rubric={rubric} ai={report.ai?.criteria ?? []} draft={draft} editable={reviewing} onEvidence={showEvidence}
          onChange={(key, next) => { setDraft(current => ({ ...current, [key]: next })); setDirty(true); }} />
        <section className={`${surface} space-y-3`}><h2 className="text-lg font-semibold">Summary</h2>
          {reviewing ? <Textarea aria-label="Summary" rows={4} value={summary} onChange={event => { setSummary(event.target.value); setDirty(true); }} /> : <p className="whitespace-pre-wrap text-sm text-slate-700">{finalReport.summary}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div><h3 className="text-sm font-semibold text-emerald-800">Strengths</h3><ul className="mt-1 list-inside list-disc text-sm text-slate-700">{finalReport.strengths.map(item => <li key={item}>{item}</li>)}</ul></div>
            <div><h3 className="text-sm font-semibold text-amber-800">Concerns</h3><ul className="mt-1 list-inside list-disc text-sm text-slate-700">{finalReport.concerns.map(item => <li key={item}>{item}</li>)}</ul></div>
          </div></section>
        {reviewing && <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-3 rounded-xl border border-slate-200 bg-white/95 p-4 backdrop-blur">
          {problems.length > 0 && <p className="mr-auto text-sm text-red-700">Fix {problems.length} score{problems.length > 1 ? "s" : ""} before saving.</p>}
          <Button variant="outline" disabled={busy || !dirty || problems.length > 0 || !summary.trim()} onClick={saveEdits}>Save edits</Button>
          <Button variant="outline" className="border-red-200 text-red-700" disabled={busy} onClick={() => { setReason(""); setRejecting(true); }}>Reject</Button>
          <Button className={primary} disabled={busy || problems.length > 0 || !summary.trim()} onClick={() => setConfirmApprove(true)}>Approve</Button>
        </div>}
        {!!report.media?.length && <section className={surface}><h2 className="text-lg font-semibold">Recordings</h2><ul className="mt-2 space-y-1 text-sm">{report.media.map(item =>
          <li key={item.url}><a className="text-blue-800 hover:underline" href={item.url} target="_blank" rel="noreferrer">{item.kind === "AUDIO" ? "Audio" : "Video"} recording</a></li>)}</ul>
          <p className="mt-2 text-xs text-slate-500">Links come from the recording storage and may expire.</p></section>}
      </div>
      <div className="xl:sticky xl:top-4"><TranscriptPanel transcript={report.transcript ?? []} highlighted={highlighted} /></div>
    </div>}

    {devTools && report.owner && <DevToolsPanel status={report.status}
      onStart={() => act(async () => { await gateway.devStart(interviewId); await reload(); }, "Interview started.")}
      onComplete={body => act(async () => { await gateway.complete(interviewId, body); await reload(); }, "Sent for AI grading.")} />}

    <Dialog open={confirmApprove} onOpenChange={setConfirmApprove}><DialogContent><DialogHeader><DialogTitle>Approve this report?</DialogTitle>
      <DialogDescription>{preview ? `The candidate gets ${Number(preview.score.toFixed(2))} / 100 (${preview.rank}).` : ""}{dirty ? " Your unsaved edits are saved first." : ""} The report cannot be changed afterwards.</DialogDescription></DialogHeader>
      <DialogFooter><Button variant="outline" onClick={() => setConfirmApprove(false)}>Cancel</Button><Button className={primary} disabled={busy} onClick={approve}>Approve</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={reopening} onOpenChange={setReopening}><DialogContent><DialogHeader><DialogTitle>Reopen this report for review?</DialogTitle>
      <DialogDescription>The report goes back to waiting for review and its score is cleared here. A result not yet delivered to other services is cancelled; one already delivered stands until you approve again (a new result replaces it) or reject (other services are told it no longer stands).</DialogDescription></DialogHeader>
      <DialogFooter><Button variant="outline" onClick={() => setReopening(false)}>Cancel</Button><Button className={primary} disabled={busy} onClick={reopen}>Reopen</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={rejecting} onOpenChange={setRejecting}><DialogContent><DialogHeader><DialogTitle>Reject this report?</DialogTitle>
      <DialogDescription>No result is recorded for the candidate. The reason is kept in the interview history.</DialogDescription></DialogHeader>
      <div className="space-y-2"><Label htmlFor="reject-reason">Reason *</Label><Textarea id="reject-reason" maxLength={500} rows={3} value={reason} onChange={event => setReason(event.target.value)} /></div>
      <DialogFooter><Button variant="outline" onClick={() => setRejecting(false)}>Cancel</Button><Button variant="destructive" disabled={busy || !reason.trim()} onClick={reject}>Reject</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}

const liveGateway = createInterviewHttpGateway();

export default function InterviewReportPage() {
  return <MainLayout pathName={{ interviews: "Interviews", report: "Report" }}>
    <InterviewReportContent gateway={liveGateway} devTools={import.meta.env.VITE_INTERVIEW_DEV_TOOLS === "true"} />
  </MainLayout>;
}
