import { demonstratedLevelLabel } from "@/features/interviewmanagement/utils/report";
import { targetLevelLabel } from "@/features/testmanagement/utils/interview_target_levels";
import { InterviewSkeleton } from "@/features/interview/components/InterviewSkeleton";
import { ReportHeader } from "../components/ReportHeader";
import { changed, needsGrounds, type Filter } from "../utils/reportScores";
import "./interview-report.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import type { SeekRequest } from "@/features/interviewmanagement/components/RecordingPlayer";
import { LoaderCircle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { createInterviewHttpGateway, interviewError, rankOf, score100, type AiReport, type Evidence, type InterviewReport, type InterviewReportGateway, type InterviewSubject, type TranscriptSegment } from "../api/interview_http.api";
import { ReportCriteriaList } from "../components/ReportCriteriaList";
import { ResultOverview } from "../components/ResultOverview";
import { SCORE_BANDS, scoreProblem } from "../utils/reportScores";
import { RubricAttachCard } from "../components/RubricAttachCard";
import { ReviewPlayback } from "../components/ReviewPlayback";
import { ReportCriteriaTable, type DraftScore } from "../components/ReportCriteriaTable";
import { TranscriptPanel, ReviewTranscriptPanel } from "../components/TranscriptPanel";
import { DevToolsPanel } from "../components/DevToolsPanel";
import { ResultSharePanel } from "../components/ResultSharePanel";
import { createResultShareGateway, type ResultShareGateway } from "../api/interview_share.api";

const POLL_MS = 10000;
const NO_SEGMENTS: TranscriptSegment[] = [];
const surface = "min-w-0 rounded-xl border bg-card shadow-sm p-5";

function draftFrom(report: AiReport | null): Record<string, DraftScore> {
  return Object.fromEntries((report?.criteria ?? []).map(item => [item.key, { score: item.score === null ? "" : String(item.score), levelLabel: item.levelLabel ?? null, rationale: item.rationale, evidence: item.evidence }]));
}

function initialReview(report: InterviewReport): AiReport | null {
  if (report.purpose !== "MOCK_INTERVIEW" && report.enterprise && report.status === "REPORT_FAILED" && report.rubric) {
    return {
      criteria: report.rubric.criteria.map(c => ({ key: c.key, score: null, rationale: "", evidence: [] })),
      summary: "", strengths: [], concerns: [], notes: [],
    };
  }
  return report.review ?? report.ai;
}

/** Đoạn transcript chứa mốc thời gian này, hoặc đoạn gần nhất; -1 khi không có mốc hay transcript. */
function segmentAt(segments: TranscriptSegment[], at?: number | null): number {
  if (at === undefined || at === null || !segments.length) return -1;
  // Câu hỏi và câu trả lời có thể cùng mốc bắt đầu: bằng chứng luôn là lời ứng viên.
  const exact = segments.findIndex(segment => segment.speaker === "CANDIDATE" && segment.startMs === at);
  if (exact >= 0) return exact;
  const inside = segments.findIndex(segment => at >= segment.startMs && at <= segment.endMs);
  if (inside >= 0) return inside;
  return segments.reduce((best, segment, index) => Math.abs(segment.startMs - at) < Math.abs(segments[best].startMs - at) ? index : best, 0);
}

/** Trang báo cáo phỏng vấn: gắn rubric, theo dõi AI chấm, người tạo buổi sửa điểm rồi duyệt hoặc từ chối. */
export function InterviewReportContent({ gateway, shares, devTools = false }: { gateway: InterviewReportGateway; shares?: ResultShareGateway; devTools?: boolean }) {
  const { interviewId = "" } = useParams();
  const [report, setReport] = useState<InterviewReport>();
  const [loadError, setLoadError] = useState("");
  const [draft, setDraft] = useState<Record<string, DraftScore>>({});
  const [summary, setSummary] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  const [highlighted, setHighlighted] = useState<number>();
  const [delivery, setDelivery] = useState<string>();
  const [subject, setSubject] = useState<InterviewSubject>();
  const [seek, setSeek] = useState<SeekRequest | null>(null);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [reason, setReason] = useState("");
  const [editReason, setEditReason] = useState("");

  const [filter, setFilter] = useState<Filter>("all");
  const [collapsed, setCollapsed] = useState(false);
  const storageKey = "interview-review:v3:" + interviewId;
  const clearDraft = useCallback(() => {
    try { sessionStorage.removeItem(storageKey); } catch { return; }
  }, [storageKey]);
  const saveDraft = () => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ version: report?.version, generatedAt: report?.generatedAt, draft, summary, editReason }));
      toast.success("Draft saved in this tab.");
    } catch { toast.error("Unable to save a draft in this tab."); }
  };
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    const close = () => { if (window.innerWidth >= 1340) setTranscriptOpen(false); };
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, []);
  const accept = useCallback((next: InterviewReport, restore = false) => {
    setReport(next);
    const current = initialReview(next);
    setEditReason("");
    setHighlighted(undefined);
    setDraft(draftFrom(current));
    setSummary(current?.summary ?? "");
    setDirty(false);
    if (restore && next.owner && next.version != null && next.status === "PENDING_REVIEW") {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey) || "null");
        if (saved?.version === next.version && saved.generatedAt === next.generatedAt && next.rubric?.criteria.every(c => {
          const item = saved.draft?.[c.key];
          return typeof item?.score === "string" && typeof item.rationale === "string" && Array.isArray(item.evidence);
        })) {
          setDraft(saved.draft);
          setSummary(saved.summary);
          setEditReason(saved.editReason);
          setDirty(true);
          return;
        }
      } catch { clearDraft(); }
    }
    if (!restore || next.status !== "PENDING_REVIEW" || next.owner) clearDraft();
  }, [storageKey, clearDraft]);
  // Lỗi tải chỉ chặn trang khi chưa có báo cáo; lần tải sau thành công thì xoá lỗi để trang tự hồi phục.
  const reload = useCallback(() => gateway.getReport(interviewId)
    .then(next => { setLoadError(""); accept(next); })
    .catch(reason => setLoadError(interviewError(reason))), [gateway, interviewId, accept]);
  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    const load = (retry: boolean) => {
      void gateway.getReport(interviewId).then(next => {
        if (!active) return;
        setLoadError("");
        accept(next, true);
      }).catch(reason => {
        if (!active) return;
        if (retry && reason?.response?.status === 503) {
          timer = window.setTimeout(() => load(false), 750 + Math.random() * 500);
        } else setLoadError(interviewError(reason));
      });
    };
    load(true);
    return () => { active = false; window.clearTimeout(timer); };
  }, [gateway, interviewId, accept]);
  useEffect(() => { gateway.getSubject?.(interviewId).then(setSubject).catch(() => setSubject(undefined)); }, [gateway, interviewId]);
  // Trong lúc phỏng vấn hoặc AI đang chấm, tải lại định kỳ để thấy kết quả mà không phải bấm.
  useEffect(() => {
    if (!report || dirty || !["IN_PROGRESS", "REPORTING"].includes(report.status)) return;
    let pending = false;
    const timer = window.setInterval(() => {
      if (pending) return;
      pending = true;
      void reload().finally(() => { pending = false; });
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [report, dirty, reload]);

  const rubric = report?.rubric ?? null;
  const practice = report?.purpose === "MOCK_INTERVIEW";
  const course = report?.purpose === "COURSE_AUDIT";
  const manual = !practice && !!report?.enterprise && report.status === "REPORT_FAILED" && !!rubric;
  const reviewing = !practice && !!report?.owner && (report.status === "PENDING_REVIEW" || manual);
  const grounded = rubric?.criteria.filter(c => {
    const evidence = draft[c.key]?.evidence ?? [];
    return evidence.length > 0 && evidence.length <= 20 && evidence.every(citation =>
      report?.transcript?.some(segment => segment.speaker === "CANDIDATE" && segment.startMs === citation.startMs
        && !!citation.quote?.trim() && segment.text.includes(citation.quote.trim())));
  }).length ?? 0;
  const evidenceMissing = report?.enterprise && (grounded !== rubric?.criteria.length
    || rubric?.criteria.some(c => !draft[c.key]?.rationale?.trim()));
  const proposal = (key: string) => report?.ai?.criteria.find(item => item.key === key);
  const grounds = rubric?.criteria.some(c => draft[c.key] && needsGrounds(draft[c.key], proposal(c.key)));
  const visible = (rubric?.criteria ?? []).filter(c => {
    const item = draft[c.key];
    const ai = proposal(c.key);
    if (!item || filter === "all") return true;
    if (filter === "changed") return changed(item, ai);
    return !!scoreProblem(item.score, c) || ai?.assistance === "INSUFFICIENT_EVIDENCE" || needsGrounds(item, ai);
  }).map(c => c.key);
  const blocked = grounds || evidenceMissing || (report?.enterprise && dirty && !editReason.trim());
  const problems = useMemo(() => rubric ? rubric.criteria.filter(criterion => !draft[criterion.key] || scoreProblem(draft[criterion.key].score, criterion)) : [], [rubric, draft]);
  const preview = useMemo(() => {
    if (!report || report.purpose === "MOCK_INTERVIEW") return undefined;
    // Đã quyết: chỉ hiện điểm đã lưu (bị từ chối thì không có điểm), kể cả cho người không tạo buổi phỏng vấn.
    if (report.decidedAt) return report.score100 !== null ? { score: report.score100, rank: report.rank } : undefined;
    if (!rubric) return undefined;
    if (!Object.keys(draft).length || problems.length) return report.score100 !== null ? { score: report.score100, rank: report.rank } : undefined;
    const total = rubric.criteria.reduce((sum, criterion) => sum + Math.round(Number(draft[criterion.key]?.score ?? 0) * 100), 0) / 100;
    const max = rubric.criteria.reduce((sum, criterion) => sum + criterion.maxScore, 0);
    const score = score100(total, max);
    return { score, rank: report.purpose === "COURSE_AUDIT" ? null : rankOf(score) };
  }, [rubric, report, draft, problems]);

  async function act(action: () => Promise<void>, success?: string) {
    setBusy(true);
    try { await action(); if (success) toast.success(success); }
    catch (reason) { toast.error(interviewError(reason)); }
    finally { setBusy(false); }
  }

  function reviewBody() {
    const source = initialReview(report!)!;
    return {
      expectedVersion: report!.version ?? 0,
      ...(report?.enterprise ? { reason: editReason.trim() } : {}),
      criteria: rubric!.criteria.map(criterion => ({
        ...source.criteria.find(item => item.key === criterion.key),
        key: criterion.key, score: Number(draft[criterion.key].score), levelLabel: draft[criterion.key].levelLabel, rationale: draft[criterion.key].rationale.trim(),
        evidence: draft[criterion.key].evidence,
      })),
      summary: summary.trim(), strengths: source.strengths, concerns: source.concerns,
    };
  }
  const saveEdits = () => act(async () => accept(await gateway.saveReview(interviewId, reviewBody())), "Your edits were saved. The AI proposal is kept.");
  const approve = () => act(async () => {
    // Nhận ngay bản đã lưu (version mới): nếu bước duyệt lỗi, bấm lại sẽ không gửi lại version cũ.
    const latest = dirty ? await gateway.saveReview(interviewId, reviewBody()) : report!;
    if (dirty) accept(latest);
    accept(latest.enterprise ? await gateway.approve(interviewId, latest.version ?? undefined) : await gateway.approve(interviewId));
    setConfirmApprove(false);
  }, "Report approved.");
  const reject = () => act(async () => { accept(await gateway.reject(interviewId, reason.trim())); setRejecting(false); }, "Report rejected.");
  const reopen = () => act(async () => { accept(await gateway.reopen(interviewId)); setReopening(false); }, "The report is open for review again.");

  const transcript = report?.transcript ?? NO_SEGMENTS;
  const citations = useMemo(() => {
    const found = new Map<number, { key: string; name: string }[]>();
    for (const criterion of rubric?.criteria ?? []) {
      const cited = new Set((report?.ai?.criteria.find(item => item.key === criterion.key)?.evidence ?? []).map(item => segmentAt(transcript, item.startMs)));
      cited.forEach(index => { if (index >= 0) found.set(index, [...found.get(index) ?? [], { key: criterion.key, name: criterion.name }]); });
    }
    return found;
  }, [rubric, report, transcript]);

  function showEvidence(evidence: Evidence) {
    const segments = report?.transcript ?? [];
    if (evidence.startMs === undefined || evidence.startMs === null || !segments.length) return;
    const at = evidence.startMs;
    let index = segments.findIndex(segment => segment.speaker === "CANDIDATE" && segment.startMs === at && segment.text.includes(evidence.quote.trim()));
    if (index < 0 && report?.enterprise) return;
    if (index < 0) index = segments.findIndex(segment => at >= segment.startMs && at <= segment.endMs);
    if (index < 0) index = segments.reduce((best, segment, i) => Math.abs(segment.startMs - at) < Math.abs(segments[best].startMs - at) ? i : best, 0);
    setSeek(prev => ({ milliseconds: at, nonce: (prev?.nonce ?? 0) + 1 }));
    setTranscriptOpen(window.innerWidth < 1340);
    setHighlighted(index);
    // Chỉ cuộn trong khung transcript, để trang không nhảy khỏi tiêu chí đang chấm.
    const segment = document.getElementById(`segment-${index}`);
    segment?.closest("ol")?.scrollTo({ top: segment.offsetTop - 64, behavior: "smooth" });
  }

  function showCriterion(key: string) {
    setTranscriptOpen(false);
    setFilter("all");
    setCollapsed(false);
    const jump = () => document.getElementById(`criterion-${key}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (collapsed || filter !== "all") requestAnimationFrame(jump);
    else jump();
  }

  if (loadError && !report) return <div className="mx-auto max-w-3xl space-y-3 py-10">
    <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{loadError}</p>
    <Button variant="outline" onClick={() => { setLoadError(""); void reload(); }}><RefreshCw className="size-4" />Try again</Button>
  </div>;
  if (!report) return <InterviewSkeleton label="Loading the interview report…" layout="detail" />;
  const finalReport = initialReview(report);
  const targets = new Set(rubric?.criteria.map(c => c.targetLevel));
  const target = report.targetLevel ?? (targets.size === 1 ? rubric?.criteria[0]?.targetLevel : null);
  const targeted = !course && !practice && !!(target || rubric?.criteria.some(c => c.targetLevel));
  const legacyRank = !course && !practice && !targeted && !report.enterprise && !report.purpose && preview?.rank;

  const decided = report.status === "APPROVED" || report.status === "REJECTED";
  const empty = problems.filter(item => !draft[item.key]?.score.trim());
  const stillToScore = empty.length ? `Still to score: ${empty.map(item => item.name).join(", ")}` : `Fix the score of ${problems.map(item => item.name).join(", ")}`;

  return <div className="app-page interview-report !gap-4 bg-slate-50 [overflow-wrap:anywhere] dark:bg-background">
    <div className={surface}>
      <ReportHeader report={report} subject={subject} dirty={dirty} onDiscard={clearDraft} actions={
        report.owner && report.status === "APPROVED" && report.autoApproved &&
          <Button variant="outline" size="sm" disabled={busy} onClick={() => setReopening(true)}><RefreshCw />Reopen for review</Button>
      } />
      {course && <h2>Course audit report</h2>}
      {practice && <h2>Mock interview feedback</h2>}
      {report.owner && decided && !report.autoApproved && <p>Reviewed by you</p>}
    </div>
    {loadError && <p role="status" className="rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-900">Could not refresh the report ({loadError}). It will try again shortly.</p>}

    {report.owner && report.status === "PRACTICE_COMPLETED" && <section className={surface}>
      <h2 className="font-semibold">Coaching session completed</h2>
      <p className="mt-1 text-sm text-muted-foreground">{!rubric && "This practice session had no scoring rubric. "}No score or rank was issued.</p>
      {(!finalReport || !rubric) && !report.media?.length && <TranscriptPanel transcript={report.transcript ?? []} />}
    </section>}
    {report.owner && rubric && <section aria-label="Assessment context" className={`${surface} space-y-3`}>
      <dl className={`grid grid-cols-2 gap-3 text-sm ${targeted && finalReport ? "lg:grid-cols-6" : "lg:grid-cols-5"}`}>
        {[
          [course ? "Course" : "Position", report.position || "Not specified"],
          course ? ["Standard", "Module learning outcomes (Bloom)"] : ["Target level", targetLevelLabel(target)],
          ...(targeted && finalReport ? [["Demonstrated level", demonstratedLevelLabel(rubric.criteria, finalReport.criteria)]] : []),
          ["Mode", report.interviewMode === "COACHING" ? "Coaching" : report.interviewMode === "ASSESSMENT" ? "Assessment" : "Not specified"],
          ["Recording policy", report.recordingPolicy || "Not specified"],
          ["Rubric version", `${rubric.title} · v${rubric.version}`],
        ].map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-medium">{value}</dd></div>)}
      </dl>
      {finalReport && <p className="text-sm text-muted-foreground">{grounded} of {rubric.criteria.length} criteria have matching transcript citations.{legacyRank && " Rank describes the score against this rubric."}</p>}
      {!course && !practice && !target && <p className="text-sm text-amber-800">No single target level was established. Check the target for each skill before drawing a conclusion.</p>}
      {!!report.revisions?.length && <details className="text-sm"><summary className="cursor-pointer font-medium">Review history ({report.revisions.length})</summary>
        <ol className="mt-2 space-y-2">{report.revisions.map(revision =>
          <li key={revision.version}><p>{new Date(revision.changedAt).toLocaleString()} · {revision.previousScores} → {revision.updatedScores}</p><p className="break-words text-muted-foreground">{revision.reason}</p></li>)}</ol></details>}
    </section>}

    {shares && report.owner && (report.status === "APPROVED" || report.status === "PRACTICE_COMPLETED" || (report.status === "PENDING_REVIEW" && shares.preview)) && <ResultSharePanel onDelivery={setDelivery} pending={report.status === "PENDING_REVIEW"} dirty={dirty} key={interviewId + report.status + report.decidedAt} interviewId={interviewId} gateway={shares} />}
    {!report.owner && <p className={`${surface} text-sm text-muted-foreground`}>Only the person who created this interview can see the AI report and review it.{report.status === "APPROVED" ? " The approved result is shown below." : ""}</p>}

    {!report.owner && preview && <section aria-label="Result" className={surface}><p>{Number(preview.score.toFixed(2))} / 100</p>{legacyRank && <p>Score band · {SCORE_BANDS[legacyRank]}</p>}</section>}

    {report.owner && !report.enterprise && (report.status === "INVITED" || report.status === "READY" || (report.status === "REPORT_FAILED" && !rubric)) && <RubricAttachCard rubric={rubric} editable load={gateway.listInterviewRubrics}
      onAttach={async rubricId => { await gateway.attachRubric(interviewId, rubricId); toast.success("Rubric attached."); await reload(); }} />}
    {report.owner && report.status === "IN_PROGRESS" && (practice || (report.enterprise && !rubric)) && <p className={surface}>Coaching is in progress. This practice session is ungraded.</p>}
    {report.owner && report.status === "IN_PROGRESS" && !practice && (!report.enterprise || !!rubric) && <p className={`${surface} text-sm text-muted-foreground`}>The interview is in progress. The AI starts grading as soon as it ends{rubric ? ` against "${rubric.title}"` : ""}.</p>}
    {report.owner && report.status === "REPORTING" && <p role="status" className={`${surface} flex items-center gap-2 text-sm text-blue-900`}><LoaderCircle className="size-4 animate-spin" />{practice ? "The AI is preparing feedback." : "The AI is grading this interview."} This page refreshes on its own.{report.lastError ? ` Last attempt failed: ${report.lastError}. Retrying.` : ""}</p>}
    {report.owner && report.status === "REPORT_FAILED" && <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-5">
      <p role="alert" className="text-sm text-red-800"><strong>{practice ? "Feedback unavailable." : "AI grading failed."}</strong> {report.lastError}</p>
      {manual && <p className="text-sm">You can score the transcript below instead of retrying. Save your review before approving it.</p>}
      <Button variant="outline" className="bg-card" disabled={busy || dirty} onClick={() => act(async () => { await gateway.retry(interviewId); await reload(); }, practice ? "Feedback was requested again." : "Grading was queued again.")}><RefreshCw />{practice ? "Retry feedback" : "Retry grading"}</Button>
    </div>}

    {report.owner && rubric && finalReport && <>
      {/* Ghi chú của AI (bản sửa của người duyệt không mang ghi chú), để lý do bị giữ lại không mất sau khi lưu sửa. */}
      {!!report.ai?.notes.length && <div className="rounded-lg bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
        {report.status === "PENDING_REVIEW" && <p className="font-semibold">Held for review because the AI flagged:</p>}
        <ul className="list-inside list-disc">{report.ai.notes.map(note => <li key={note}>{note}</li>)}</ul></div>}
      <div className="grid items-start gap-5 min-[1340px]:grid-cols-[minmax(0,1fr)_370px]">
        <div className="min-w-0 space-y-6">
          <ResultOverview score={preview && { ...preview, rank: legacyRank || null }} label={decided ? "Final score" : "Total"} strengths={finalReport.strengths} concerns={finalReport.concerns}
            pending={reviewing && problems.length ? `${rubric.criteria.length - problems.length} of ${rubric.criteria.length} criteria scored` : undefined}>
            <div className="min-w-0"><h2 className="text-base font-semibold">Summary</h2>
              {reviewing ? <Textarea aria-label="Summary" rows={5} className="mt-2" value={summary} onChange={event => { setSummary(event.target.value); setDirty(true); }} />
                : <p className="mt-1.5 max-w-prose whitespace-pre-wrap text-sm leading-6">{finalReport.summary}</p>}</div>
          </ResultOverview>
        {reviewing && problems.length > 0 && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          Check scores before approval: {problems.map(item => item.name).join(", ")}.
        </p>}
          <section aria-labelledby="criteria-title" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 id="criteria-title" className="text-base font-semibold">Score by criterion</h2>
              <p className="text-[13px] text-muted-foreground">{rubric.title}</p></div>
              <Button variant="outline" size="sm" className="min-[1340px]:hidden" onClick={() => setTranscriptOpen(true)}>Transcript</Button></div>
            {!course && !practice && <div className="flex flex-wrap gap-2">
              {(["all", "attention", "changed"] as const).map(key => <Button key={key} size="sm"
                variant={filter === key ? "default" : "outline"} aria-pressed={filter === key} onClick={() => { setFilter(key); setCollapsed(false); }}>
                {{ all: "All criteria", attention: "Needs attention", changed: "Changed" }[key]}</Button>)}
              <Button size="sm" variant="ghost" onClick={() => setCollapsed(!collapsed)}>{collapsed ? "Expand" : "Collapse"}</Button>
            </div>}
            {course || practice ? <ReportCriteriaTable enterprise={report.enterprise} transcript={transcript} course={course} practice={practice} rubric={rubric} ai={report.ai?.criteria ?? []} draft={draft} editable={reviewing} onEvidence={showEvidence}
              onChange={(key, next) => { setDraft(current => ({ ...current, [key]: { ...current[key], ...next } })); setDirty(true); }} /> : !collapsed && <ReportCriteriaList enterprise={report.enterprise} answers={transcript.filter(s => s.speaker === "CANDIDATE")} visible={visible} rubric={rubric} ai={report.ai?.criteria ?? []} draft={draft} editable={reviewing} onEvidence={showEvidence}
              onChange={(key, next) => { setDraft(current => ({ ...current, [key]: { ...current[key], ...next } })); setDirty(true); }} />
            }
          </section>
        {reviewing && report.enterprise && <section className={`${surface} space-y-2`}>
          <Label htmlFor="review-reason">Reason for edits</Label>
          <Textarea id="review-reason" maxLength={500} value={editReason} onChange={event => setEditReason(event.target.value)} placeholder="Explain the score or correction for the review history." />
          {evidenceMissing && <p className="text-sm text-amber-800">Each score needs a rationale and a matching candidate citation. Leave unsupported criteria unscored.</p>}
        </section>}

        </div>
        <ReviewTranscriptPanel transcript={transcript} media={report.media ?? []} highlighted={highlighted} seek={seek} citations={citations} onCriterion={showCriterion}
          open={transcriptOpen} onClose={() => setTranscriptOpen(false)} />
      </div>
    </>}

    {report.owner && !!report.media?.length && (!rubric || !finalReport) &&
      <ReviewPlayback key={interviewId} media={report.media} transcript={report.transcript ?? []} />}

    {devTools && report.owner && <DevToolsPanel status={report.status}
      onStart={() => act(async () => { await gateway.devStart(interviewId); await reload(); }, "Interview started.")}
      onComplete={body => act(async () => { await gateway.complete(interviewId, body); await reload(); }, "Sent for AI grading.")} />}

    {/* -bottom-6 và -mb-14 bù phần đệm dưới của layout, để nội dung không lộ ra dưới thanh này. */}
    {reviewing && rubric && <div className="sticky -bottom-6 z-10 -mb-14 flex flex-wrap items-center gap-2 border-t border-border bg-card py-3 sm:gap-3">
      <div className="mr-auto min-w-0 max-sm:w-full">{preview && !problems.length ? <p className="text-sm text-muted-foreground"><span className="text-xl font-bold text-foreground tabular-nums">{Number(preview.score.toFixed(2))} / 100</span> <span className="ml-1 font-semibold text-blue-800 dark:text-blue-300">{legacyRank}</span></p>
        : <p role="status" className="text-sm text-amber-800 dark:text-amber-300">{stillToScore}</p>}</div>
      {!manual && <Button variant="outline" disabled={busy || !dirty} onClick={saveDraft}>Save draft</Button>}
      <Button variant="outline" className="max-sm:h-11 max-sm:flex-1" disabled={busy || blocked || !dirty || problems.length > 0 || !summary.trim()} onClick={saveEdits}>Save edits</Button>
      <Button variant="outline" className="border-red-200 text-red-700 max-sm:h-11 max-sm:flex-1 dark:text-red-400" disabled={busy || manual} onClick={() => { setReason(""); setRejecting(true); }}>Reject</Button>
      <Button className="bg-[#1e40af] text-white hover:bg-blue-900 max-sm:h-11 max-sm:flex-1" disabled={busy || blocked || manual || problems.length > 0 || !summary.trim()} onClick={() => setConfirmApprove(true)}>Approve</Button>
    </div>}

    <Dialog open={confirmApprove} onOpenChange={setConfirmApprove}><DialogContent><DialogHeader><DialogTitle>Approve this report?</DialogTitle>
      <DialogDescription>{preview ? `The final score will be ${Number(preview.score.toFixed(2))} / 100${legacyRank ? ` (${legacyRank})` : ""}.` : ""}{dirty ? " Your unsaved edits are saved first." : ""} The report cannot be changed afterwards.{delivery === "AFTER_APPROVAL" && " Approval also emails the candidate a private result link."}</DialogDescription></DialogHeader>
      <DialogFooter><Button variant="outline" onClick={() => setConfirmApprove(false)}>Cancel</Button><Button disabled={busy} onClick={approve}>Approve</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={reopening} onOpenChange={setReopening}><DialogContent><DialogHeader><DialogTitle>Reopen this report for review?</DialogTitle>
      <DialogDescription>The report goes back to waiting for review and its score is cleared here. A result not yet delivered to other services is cancelled; one already delivered stands until you approve again (a new result replaces it) or reject (other services are told it no longer stands).</DialogDescription></DialogHeader>
      <DialogFooter><Button variant="outline" onClick={() => setReopening(false)}>Cancel</Button><Button disabled={busy} onClick={reopen}>Reopen</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={rejecting} onOpenChange={setRejecting}><DialogContent><DialogHeader><DialogTitle>Reject this report?</DialogTitle>
      <DialogDescription>No result is recorded for the candidate. The reason is kept in the interview history.</DialogDescription></DialogHeader>
      <div className="space-y-2"><Label htmlFor="reject-reason">Reason *</Label><Textarea id="reject-reason" maxLength={500} rows={3} value={reason} onChange={event => setReason(event.target.value)} /></div>
      <DialogFooter><Button variant="outline" onClick={() => setRejecting(false)}>Cancel</Button><Button variant="destructive" disabled={busy || !reason.trim()} onClick={reject}>Reject</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}

const liveGateway = createInterviewHttpGateway();
const liveShares = createResultShareGateway();

export default function InterviewReportPage() {
  const { interviewId } = useParams();
  return <MainLayout pathName={{ interviews: "Interviews", report: "Report" }}>
    <InterviewReportContent key={interviewId} gateway={liveGateway} shares={liveShares} devTools={import.meta.env.VITE_INTERVIEW_DEV_TOOLS === "true"} />
  </MainLayout>;
}
