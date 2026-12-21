import { SCORE_BANDS } from "../utils/reportScores";
import { InterviewSkeleton } from "@/features/interview/components/InterviewSkeleton";
import { PageHeader } from "@/shared/components/page/PageHeader";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCheck, LoaderCircle, RefreshCw, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import {
  createPendingReviewHttpGateway, interviewError,
  type BulkApproveOutcome, type BulkGradeItemResult, type GradingNow, type BulkGradeOutcome, type FailedGrading, type PendingReview, type PendingReviewGateway,
} from "../api/interview_http.api";

const PAGE_SIZE = 50;
const FAILURE: Record<Exclude<BulkApproveOutcome, "APPROVED">, string> = {
  VERSION_CHANGED: "Changed since this list was loaded — open it to check.",
  NOT_PENDING: "Already decided elsewhere.",
  FORBIDDEN: "Only the creator can approve it.",
  NOT_FOUND: "Not found.",
};
const GRADE_FAILURE: Record<Exclude<BulkGradeOutcome, "QUEUED">, string> = {
  VERSION_CHANGED: "Changed since this list was loaded — open it to check.",
  NOT_PENDING: "Already decided elsewhere.",
  NOT_FAILED: "No longer failed — it may already be grading.",
  FORBIDDEN: "Only the creator can have it graded.",
  NOT_FOUND: "Not found.",
};
const surface = "min-w-0 rounded-xl border bg-card shadow-sm";

function ended(value: string | null) {
  return value ? new Date(value).toLocaleString() : "—";
}

function plural(count: number, word: string, many = `${word}s`) {
  return `${count} ${count === 1 ? word : many}`;
}

/** Tóm tắt một lần gửi chấm lại + lý do của từng buổi không gửi được. */
function gradeOutcome(results: BulkGradeItemResult[]) {
  const sent = results.filter(result => result.outcome === "QUEUED").length;
  const failed: Record<string, string> = {};
  results.forEach(result => { if (result.outcome !== "QUEUED") failed[result.sessionId] = GRADE_FAILURE[result.outcome]; });
  const message = `Sent ${sent} of ${results.length} for AI grading.`;
  if (sent === results.length) toast.success(message); else toast.warning(message);
  return { sent: new Set(results.filter(result => result.outcome === "QUEUED").map(result => result.sessionId)), failed, message };
}

/** Danh sách có phân trang + chọn nhiều dòng, dùng chung cho hai tab. */
function useSelectableList<T extends { sessionId: string }>(fetch: (page: number) => Promise<{ content: T[]; totalElements: number; totalPages: number }>) {
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<T[]>();
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loadError, setLoadError] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const load = useCallback(() => fetch(page)
    .then(result => { setLoadError(""); setRows(result.content); setTotal(result.totalElements); setPages(Math.max(result.totalPages, 1)); })
    .catch(reason => setLoadError(interviewError(reason))), [fetch, page]);
  useEffect(() => { void load(); }, [load]);
  const visible = rows ?? [];
  const allSelected = visible.length > 0 && visible.every(item => selected.has(item.sessionId));
  return {
    rows, setRows, visible, total, pages, page, loadError, setLoadError, load, selected, setSelected, allSelected,
    toggle: (id: string) => setSelected(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; }),
    toggleAll: () => setSelected(allSelected ? new Set() : new Set(visible.map(item => item.sessionId))),
    goTo: (next: number) => { setSelected(new Set()); setPage(next); },
  };
}

function Pager({ page, pages, goTo }: { page: number; pages: number; goTo: (page: number) => void }) {
  if (pages <= 1) return null;
  return <div className="flex items-center justify-end gap-2 text-sm">
    <Button variant="outline" size="sm" disabled={page === 0} onClick={() => goTo(page - 1)}>Previous</Button>
    <span>{`Page ${page + 1} of ${pages}`}</span>
    <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => goTo(page + 1)}>Next</Button>
  </div>;
}

function LoadState({ error, onRetry, what }: { error: string; onRetry: () => void; what: string }) {
  if (error) return <div className="mx-auto max-w-3xl space-y-3 py-10">
    <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</p>
    <Button variant="outline" onClick={onRetry}><RefreshCw className="size-4" />Try again</Button>
  </div>;
  return <InterviewSkeleton label={`Loading ${what}…`} />;
}

/** Một buổi đang được AI chấm, hiện trên trang cho tới khi chấm xong. */
interface Tracked { sessionId: string; name: string | null; email: string | null }
interface TrackingProps {
  /** Buổi của tab này đang được AI chấm. */
  grading: Tracked[];
  /** Buổi vừa chấm xong: tô sáng một lúc. */
  justDone: Set<string>;
  /** Tăng lên khi có buổi chấm xong: tải lại danh sách. */
  refreshKey: number;
  onSent: (rows: Tracked[]) => void;
}

/** Hàng "AI đang chấm": vòng xoay + thanh chạy, không chọn được. */
function GradingRows({ rows, columns }: { rows: Tracked[]; columns: number }) {
  return <>{rows.map(item => <tr key={item.sessionId} aria-busy="true" className="bg-blue-50/60">
    <td className="px-4 py-3 align-top"><input type="checkbox" disabled aria-label={`Select ${item.name ?? item.sessionId}`} className="size-4" /></td>
    <td className="px-4 py-3 align-top">
      <p className="font-semibold">{item.name ?? "Unknown candidate"}</p>
      {item.email && <p className="text-xs text-muted-foreground">{item.email}</p>}
    </td>
    <td colSpan={columns - 2} className="px-4 py-3 align-top">
      <p className="flex items-center gap-2 font-medium text-blue-900"><LoaderCircle className="size-4 animate-spin" />AI is grading…</p>
      <div className="mt-2 h-1.5 w-56 max-w-full overflow-hidden rounded-full bg-blue-100"><div className="h-full w-2/3 animate-pulse rounded-full bg-blue-600" /></div>
    </td>
  </tr>)}</>;
}

const doneRow = "bg-emerald-50 transition-colors duration-700";
const doneBadge = "mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800";

/** Báo cáo AI đã chấm nhưng giữ lại: duyệt nguyên trạng hoặc bắt AI chấm lại nhiều buổi trong một request. */
function HeldReports({ gateway, onTotal, grading, justDone, refreshKey, onSent }: { gateway: PendingReviewGateway; onTotal: (total: number) => void } & TrackingProps) {
  const fetch = useCallback((page: number) => gateway.listPending(page, PAGE_SIZE), [gateway]);
  const list = useSelectableList<PendingReview>(fetch);
  const [failures, setFailures] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState<"approve" | "regrade" | null>(null);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState("");
  const { rows, total, load } = list;
  useEffect(() => { if (rows) onTotal(total); }, [rows, total, onTotal]);
  useEffect(() => { if (refreshKey) void load(); }, [refreshKey, load]);

  async function run(action: "approve" | "regrade") {
    const chosen = list.visible.filter(item => list.selected.has(item.sessionId))
      .map(item => ({ sessionId: item.sessionId, expectedVersion: item.version ?? 0 }));
    setBusy(true);
    try {
      let done: Set<string>;
      if (action === "approve") {
        const results = await gateway.approveMany(chosen);
        const approved = results.filter(result => result.outcome === "APPROVED");
        const failed: Record<string, string> = {};
        results.forEach(result => { if (result.outcome !== "APPROVED") failed[result.sessionId] = FAILURE[result.outcome]; });
        const message = `Approved ${approved.length} of ${results.length}.`;
        if (approved.length === results.length) toast.success(message); else toast.warning(message);
        setSummary(message);
        setFailures(failed);
        done = new Set(approved.map(result => result.sessionId));
      } else {
        const outcome = gradeOutcome(await gateway.regradeMany(chosen));
        setSummary(outcome.message);
        setFailures(outcome.failed);
        done = outcome.sent;
        onSent(list.visible.filter(item => done.has(item.sessionId))
          .map(item => ({ sessionId: item.sessionId, name: item.candidateName, email: item.candidateEmail })));
      }
      list.setSelected(new Set());
      setConfirming(null);
      list.setRows(current => current?.filter(item => !done.has(item.sessionId)));
      await list.load();
    } catch (reason) {
      toast.error(interviewError(reason));
    } finally {
      setBusy(false);
    }
  }

  if (!rows) return <LoadState error={list.loadError} what="reports" onRetry={() => { list.setLoadError(""); void list.load(); }} />;

  const count = list.selected.size;
  const missingScores = list.visible.some(item => item.score100 === null && list.selected.has(item.sessionId));
  return <div className="space-y-5">
    {list.visible.length > 0 && <div className="flex flex-wrap items-end justify-between gap-4">
      <p className="text-sm text-muted-foreground">Open a report to review individual scores or select reports for a group action.</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={count === 0 || busy} onClick={() => setConfirming("regrade")}><Sparkles className="size-4" />{`Re-grade ${count} with AI`}</Button>
        <Button disabled={count === 0 || busy || missingScores} onClick={() => setConfirming("approve")}><CheckCheck className="size-4" />{`Approve ${plural(count, "report")}`}</Button>
      </div>
    </div>}

    {missingScores && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">Open the selected reports with missing scores and grade them before approval.</p>}
    {summary && <p role="status" className="rounded-lg bg-blue-50 px-4 py-2 text-sm text-blue-900">{summary}</p>}
    {list.loadError && <p role="status" className="rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-900">Could not refresh the list ({list.loadError}).</p>}

    {list.visible.length === 0 && grading.length === 0
      ? <p className={`${surface} p-8 text-center text-sm text-muted-foreground`}>No reports are waiting for review.</p>
      : <div className={`${surface} overflow-x-auto`}>
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="bg-muted/50 text-xs font-medium text-muted-foreground">
            <tr>
              <th className="w-10 px-4 py-3"><input type="checkbox" aria-label="Select all" checked={list.allSelected} onChange={list.toggleAll} className="size-4" /></th>
              <th className="px-4 py-3">Candidate</th>
              <th className="px-4 py-3">Finished</th>
              <th className="px-4 py-3">AI score</th>
              <th className="px-4 py-3">Why it was held</th>
              <th className="px-4 py-3"><span className="sr-only">Open</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <GradingRows rows={grading} columns={6} />
            {list.visible.map(item => <tr key={item.sessionId} className={failures[item.sessionId] ? "bg-red-50/60" : justDone.has(item.sessionId) ? doneRow : undefined}>
              <td className="px-4 py-3 align-top"><input type="checkbox" aria-label={`Select ${item.candidateName ?? item.sessionId}`} checked={list.selected.has(item.sessionId)} onChange={() => list.toggle(item.sessionId)} className="size-4" /></td>
              <td className="px-4 py-3 align-top">
                <p className="font-semibold">{item.candidateName ?? "Unknown candidate"}</p>
                {item.candidateEmail && <p className="text-xs text-muted-foreground">{item.candidateEmail}</p>}
                {justDone.has(item.sessionId) && <span className={doneBadge}><Sparkles className="size-3" />New result</span>}
                {item.edited && <span className="mt-1 inline-block rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">Edited</span>}
              </td>
              <td className="px-4 py-3 align-top whitespace-nowrap text-muted-foreground">{ended(item.endedAt)}</td>
              <td className="px-4 py-3 align-top whitespace-nowrap">
                {item.score100 !== null ? <><p className="font-semibold tabular-nums">{`${Number(item.score100.toFixed(2))} / 100`}</p>{item.rank && <p className="text-xs text-muted-foreground">Score band · {SCORE_BANDS[item.rank]}</p>}</> : <span className="rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900">{item.unscored?.length && item.criteriaCount ? `${item.criteriaCount - item.unscored.length} of ${item.criteriaCount} scored` : "No score"}</span>}
              </td>
              <td className="px-4 py-3 align-top">
                {item.notes.length > 0 && <ul className="space-y-1 text-amber-900">{item.notes.map(note => <li key={note}>{note}</li>)}</ul>}
                {!!item.unscored?.length && <details className="max-w-prose"><summary className="cursor-pointer text-amber-900">{`Not enough evidence for ${plural(item.unscored.length, "criterion", "criteria")}`}</summary>
                  <ul className="mt-2 space-y-2">{item.unscored.map(({ name, reason }) => <li key={name}><span className="font-medium">{name}:</span> {reason}</li>)}</ul></details>}
                {!item.notes.length && !item.unscored?.length && <span className="text-muted-foreground">No reason given</span>}
                {failures[item.sessionId] && <p className="mt-1 font-medium text-red-700">{failures[item.sessionId]}</p>}
              </td>
              <td className="px-4 py-3 align-top text-right"><Link className="font-semibold text-primary underline underline-offset-4" to={`/interviews/${item.sessionId}/report`}>Open</Link></td>
            </tr>)}
          </tbody>
        </table>
      </div>}

    <Pager page={list.page} pages={list.pages} goTo={list.goTo} />

    <Dialog open={confirming !== null} onOpenChange={open => !busy && !open && setConfirming(null)}>
      <DialogContent>
        {confirming === "regrade"
          ? <DialogHeader>
            <DialogTitle>{`Have the AI grade ${plural(count, "report")} again?`}</DialogTitle>
            <DialogDescription>Your edits to these reports are dropped and the AI grades each interview from the start, using a Gemini request each. The new results come back here for you to review.</DialogDescription>
          </DialogHeader>
          : <DialogHeader>
            <DialogTitle>{`Approve ${plural(count, "report")} as they are?`}</DialogTitle>
            <DialogDescription>Scores are not changed; open a report to edit it first.</DialogDescription>
          </DialogHeader>}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => setConfirming(null)}>Cancel</Button>
          <Button disabled={busy} onClick={() => void run(confirming ?? "approve")}>{busy && <LoaderCircle className="size-4 animate-spin" />}{confirming === "regrade" ? "Re-grade" : "Approve"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}

/** Buổi PV mà lượt chấm AI thất bại: xem lý do, sửa nguyên nhân rồi chấm lại nhiều buổi trong một request. */
function FailedGradings({ gateway, onTotal, grading, justDone, refreshKey, onSent }: { gateway: PendingReviewGateway; onTotal: (total: number) => void } & TrackingProps) {
  const fetch = useCallback((page: number) => gateway.listFailed(page, PAGE_SIZE), [gateway]);
  const list = useSelectableList<FailedGrading>(fetch);
  const [failures, setFailures] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState("");
  const { rows, total, load } = list;
  useEffect(() => { if (rows) onTotal(total); }, [rows, total, onTotal]);
  useEffect(() => { if (refreshKey) void load(); }, [refreshKey, load]);

  async function gradeAgain() {
    setBusy(true);
    try {
      const outcome = gradeOutcome(await gateway.retryMany(list.visible.filter(item => list.selected.has(item.sessionId)).map(item => item.sessionId)));
      onSent(list.visible.filter(item => outcome.sent.has(item.sessionId))
        .map(item => ({ sessionId: item.sessionId, name: item.candidateName, email: item.candidateEmail })));
      setSummary(outcome.message);
      setFailures(outcome.failed);
      list.setSelected(new Set());
      list.setRows(current => current?.filter(item => !outcome.sent.has(item.sessionId)));
      await list.load();
    } catch (reason) {
      toast.error(interviewError(reason));
    } finally {
      setBusy(false);
    }
  }

  if (!rows) return <LoadState error={list.loadError} what="failed gradings" onRetry={() => { list.setLoadError(""); void list.load(); }} />;

  const count = list.selected.size;
  return <div className="space-y-5">
    {list.visible.length > 0 && <div className="flex flex-wrap items-end justify-between gap-4">
      <p className="text-sm text-muted-foreground">Resolve the reported issue before retrying grading. {total} failed.</p>
      <Button disabled={count === 0 || busy} onClick={() => void gradeAgain()}>{busy ? <LoaderCircle className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}{`Grade ${count} again`}</Button>
    </div>}

    {summary && <p role="status" className="rounded-lg bg-blue-50 px-4 py-2 text-sm text-blue-900">{summary}</p>}
    {list.loadError && <p role="status" className="rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-900">Could not refresh the list ({list.loadError}).</p>}

    {list.visible.length === 0 && grading.length === 0
      ? <p className={`${surface} p-8 text-center text-sm text-muted-foreground`}>No AI grading has failed.</p>
      : <div className={`${surface} overflow-x-auto`}>
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="bg-muted/50 text-xs font-medium text-muted-foreground">
            <tr>
              <th className="w-10 px-4 py-3"><input type="checkbox" aria-label="Select all" checked={list.allSelected} onChange={list.toggleAll} className="size-4" /></th>
              <th className="px-4 py-3">Candidate</th>
              <th className="px-4 py-3">Finished</th>
              <th className="px-4 py-3">Why grading failed</th>
              <th className="px-4 py-3"><span className="sr-only">Open</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <GradingRows rows={grading} columns={5} />
            {list.visible.map(item => <tr key={item.sessionId} className={failures[item.sessionId] ? "bg-red-50/60" : justDone.has(item.sessionId) ? "bg-amber-50 transition-colors duration-700" : undefined}>
              <td className="px-4 py-3 align-top"><input type="checkbox" aria-label={`Select ${item.candidateName ?? item.sessionId}`} checked={list.selected.has(item.sessionId)} onChange={() => list.toggle(item.sessionId)} className="size-4" /></td>
              <td className="px-4 py-3 align-top">
                <p className="font-semibold">{item.candidateName ?? "Unknown candidate"}</p>
                {item.candidateEmail && <p className="text-xs text-muted-foreground">{item.candidateEmail}</p>}
                {justDone.has(item.sessionId) && <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Failed again</span>}
              </td>
              <td className="px-4 py-3 align-top whitespace-nowrap text-muted-foreground">{ended(item.endedAt)}</td>
              <td className="px-4 py-3 align-top">
                <p className="text-red-800">{item.error ?? "No reason recorded"}</p>
                {failures[item.sessionId] && <p className="mt-1 font-medium text-red-700">{failures[item.sessionId]}</p>}
              </td>
              <td className="px-4 py-3 align-top text-right"><Link className="font-semibold text-primary underline underline-offset-4" to={`/interviews/${item.sessionId}/report`}>Open</Link></td>
            </tr>)}
          </tbody>
        </table>
      </div>}

    <Pager page={list.page} pages={list.pages} goTo={list.goTo} />
  </div>;
}

type TabId = "held" | "failed";
const DONE_HIGHLIGHT_MS = 6000;

/**
 * Hai tab: báo cáo chờ duyệt và buổi chấm lỗi. Cả hai luôn được tải để nhãn tab có số lượng.
 * Sau khi gửi chấm lại, trang hỏi danh sách "đang chấm" mỗi {@code pollMs} (một request cho mọi buổi, tránh bị
 * user-service chặn vì kiểm tra quyền quá nhiều) cho tới khi các buổi chấm xong, rồi tải lại hai danh sách.
 */
export function PendingReviewsContent({ gateway, pollMs = 3000 }: { gateway: PendingReviewGateway; pollMs?: number }) {
  const [tab, setTab] = useState<TabId>("held");
  const [heldTotal, setHeldTotal] = useState<number>();
  const [failedTotal, setFailedTotal] = useState<number>();
  const [grading, setGrading] = useState<Map<string, Tracked & { tab: TabId | null }>>(new Map());
  const [justDone, setJustDone] = useState<Set<string>>(new Set());
  const [refreshKey, setRefreshKey] = useState(0);
  const [finished, setFinished] = useState("");
  const tracked = useRef(grading);
  useEffect(() => { tracked.current = grading; }, [grading]);
  const tabClass = (active: boolean) => `rounded-md px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring ${active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`;

  // Buổi đang chấm từ trước (vd. vừa tải lại trang): chỉ hiện trên banner.
  useEffect(() => {
    gateway.listGrading(0, 100).then(result => setGrading(current => {
      const next = new Map(current);
      result.content.forEach((item: GradingNow) => { if (!next.has(item.sessionId)) next.set(item.sessionId, { sessionId: item.sessionId, name: item.candidateName, email: item.candidateEmail, tab: null }); });
      return next;
    })).catch(() => undefined);
  }, [gateway]);

  const trackedIds = [...grading.keys()].sort().join(",");
  useEffect(() => {
    if (!trackedIds) return;
    const timer = setInterval(() => {
      gateway.listGrading(0, 100).then(result => {
        const still = new Set(result.content.map(item => item.sessionId));
        const done = [...tracked.current.keys()].filter(id => !still.has(id));
        if (!done.length) return;
        setGrading(current => { const next = new Map(current); done.forEach(id => next.delete(id)); return next; });
        setJustDone(new Set(done));
        setRefreshKey(key => key + 1);
        const message = `Finished grading ${plural(done.length, "interview")}.`;
        setFinished(message);
        toast.success(message);
      }).catch(() => undefined);
    }, pollMs);
    return () => clearInterval(timer);
  }, [trackedIds, gateway, pollMs]);

  useEffect(() => {
    if (!justDone.size) return;
    const timer = setTimeout(() => setJustDone(new Set()), DONE_HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [justDone]);

  const sent = useCallback((from: TabId) => (rows: Tracked[]) => {
    if (!rows.length) return;
    setFinished("");
    setGrading(current => { const next = new Map(current); rows.forEach(row => next.set(row.sessionId, { ...row, tab: from })); return next; });
  }, []);
  const onHeldSent = useCallback((rows: Tracked[]) => sent("held")(rows), [sent]);
  const onFailedSent = useCallback((rows: Tracked[]) => sent("failed")(rows), [sent]);
  const all = [...grading.values()];
  const of = (id: TabId) => all.filter(item => item.tab === id);

  return <div className="app-page">
    <PageHeader title="Pending reviews" description="Check the evidence, resolve missing scores and retry failed grading." />
    {all.length > 0 && <div role="status" className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950">
      <p className="flex items-center gap-2 font-semibold"><Sparkles className="size-4 animate-pulse" />{`AI is grading ${plural(all.length, "interview")}…`}</p>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-blue-100"><div className="h-full w-full animate-pulse rounded-full bg-blue-600/70" /></div>
      <ul className="mt-2 flex flex-wrap gap-2">
        {all.map(item => <li key={item.sessionId} className="inline-flex items-center gap-1.5 rounded-full bg-card px-2.5 py-1 text-xs shadow-sm"><LoaderCircle className="size-3 animate-spin text-blue-700" />{item.name ?? "Unknown candidate"}</li>)}
      </ul>
    </div>}
    {finished && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-900">{finished}</p>}
    <div role="tablist" aria-label="Interview reports" className="inline-flex w-fit max-w-full rounded-lg bg-muted p-1"
      onKeyDown={event => {
        if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === "Home" ? "held" : event.key === "End" ? "failed" : tab === "held" ? "failed" : "held";
        setTab(next);
        event.currentTarget.querySelector<HTMLButtonElement>(`#reviews-${next}`)?.focus();
      }}>
      <button type="button" role="tab" id="reviews-held" aria-controls="panel-held" tabIndex={tab === "held" ? 0 : -1} aria-selected={tab === "held"} className={tabClass(tab === "held")} onClick={() => setTab("held")}>{`Waiting for review (${heldTotal ?? "…"})`}</button>
      <button type="button" role="tab" id="reviews-failed" aria-controls="panel-failed" tabIndex={tab === "failed" ? 0 : -1} aria-selected={tab === "failed"} className={tabClass(tab === "failed")} onClick={() => setTab("failed")}>{`Grading failed (${failedTotal ?? "…"})`}</button>
    </div>
    <div role="tabpanel" id="panel-held" aria-labelledby="reviews-held" hidden={tab !== "held"}><HeldReports gateway={gateway} onTotal={setHeldTotal} grading={of("held")} justDone={justDone} refreshKey={refreshKey} onSent={onHeldSent} /></div>
    <div role="tabpanel" id="panel-failed" aria-labelledby="reviews-failed" hidden={tab !== "failed"}><FailedGradings gateway={gateway} onTotal={setFailedTotal} grading={of("failed")} justDone={justDone} refreshKey={refreshKey} onSent={onFailedSent} /></div>
  </div>;
}

const liveGateway = createPendingReviewHttpGateway();

export default function PendingReviewsPage() {
  return <MainLayout pathName={{ interviews: "Interviews", review: "Pending reviews" }}>
    <PendingReviewsContent gateway={liveGateway} />
  </MainLayout>;
}
