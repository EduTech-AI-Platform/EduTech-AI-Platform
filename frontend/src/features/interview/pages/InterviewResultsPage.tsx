import { SCORE_BANDS } from "../utils/reportScores";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Button } from "@/shared/components/ui/button";
import { ReportColumnPicker, ReportExportControls, ReportFilterPanel, ReportKpis, ReportPagination, ReportPurpose, ReportSummaryTable, ReportTable,
  ReportViewSwitch, type ReportFormat, type ReportGroup } from "@/shared/components/report";
import { interviewError, type InterviewStatus, type Rank } from "../api/interview_http.api";
import { createInterviewResultsGateway, type InterviewResultCriteria, type InterviewResultsGateway, type InterviewResultView } from "../api/interview_results.api";
import { SHARE_LABEL } from "../api/interview_share.api";

const STATUSES: Partial<Record<InterviewStatus, string>> = {
  PRACTICE_COMPLETED: "Practice completed", REPORTING: "AI grading", REPORT_FAILED: "Grading failed", PENDING_REVIEW: "Waiting for review", APPROVED: "Approved", REJECTED: "Rejected",
};
const RANKS: Rank[] = ["Beginner", "Intermediate", "Experienced", "Proficient"];
const COLUMNS = [
  { key: "candidateName", label: "Candidate" }, { key: "candidateEmail", label: "Email" }, { key: "position", label: "Position" },
  { key: "department", label: "Department" }, { key: "status", label: "Status" }, { key: "score100", label: "Score" },
  { key: "rank", label: "Score band" }, { key: "resultShare", label: "Candidate result" }, { key: "finishedAt", label: "Finished" },
];
const VIEWS = [["DETAIL", "Candidate results"], ["POSITION", "By position"], ["RANK", "By score band"], ["STATUS", "By status"]] as const;
const finishedFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" });
const statusLabel = (status: string) => STATUSES[status as InterviewStatus] ?? status;

/** Bỏ trường trống để so sánh điều kiện và gửi server đúng những gì đang lọc. */
function clean(criteria: InterviewResultCriteria): InterviewResultCriteria {
  return Object.fromEntries(Object.entries({ ...criteria, search: criteria.search?.trim() }).filter(([, value]) => value !== undefined && value !== ""));
}
const same = (a: InterviewResultCriteria, b: InterviewResultCriteria) =>
  JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

function save(blob: Blob, format: ReportFormat) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `interview-results.${format.toLowerCase()}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function InterviewResultsContent({ gateway }: { gateway: InterviewResultsGateway }) {
  const [draft, setDraft] = useState<InterviewResultCriteria>({});
  const [applied, setApplied] = useState<InterviewResultCriteria | null>(null);
  const [page, setPage] = useState(0);
  const [view, setView] = useState<InterviewResultView>("DETAIL");
  const [format, setFormat] = useState<ReportFormat>("XLSX");
  const [excluded, setExcluded] = useState<string[]>([]);
  const [problem, setProblem] = useState("");

  const enabled = applied !== null;
  const options = useQuery({ queryKey: ["interview-results", "options"], queryFn: ({ signal }) => gateway.options(signal) });
  const preview = useQuery({ queryKey: ["interview-results", "preview", applied, page], queryFn: ({ signal }) => gateway.preview(applied!, page, signal), enabled, retry: false });
  const summary = useQuery({ queryKey: ["interview-results", "summary", applied], queryFn: ({ signal }) => gateway.summary(applied!, signal), enabled, retry: false });
  const download = useMutation({
    mutationFn: async () => {
      const fields = view === "DETAIL" ? COLUMNS.map(column => column.key).filter(key => !excluded.includes(key)) : [];
      return { format, blob: await gateway.download({ criteria: applied!, kind: view, format, fields }) };
    },
    onSuccess: file => save(file.blob, file.format),
  });

  const set = <K extends keyof InterviewResultCriteria>(key: K, value: InterviewResultCriteria[K]) => setDraft(current => ({ ...current, [key]: value }));
  const reload = () => { void preview.refetch(); void summary.refetch(); };
  const apply = () => {
    if (draft.finishedFrom && draft.finishedTo && draft.finishedFrom > draft.finishedTo) { setProblem("Start date must not be after end date."); return; }
    const next = clean(draft);
    setProblem(""); setPage(0); setDraft(next); setApplied(next); download.reset();
    if (applied && same(next, applied)) reload();
  };

  const dirty = applied !== null && !same(clean(draft), applied);
  const fetching = preview.isFetching || summary.isFetching;
  const totals = summary.data;
  const ready = enabled && !dirty && preview.isSuccess && summary.isSuccess && !fetching;
  const departmentLabel = (id: number | null) => id === null ? "—" : options.data?.departments.find(item => item.id === id)?.label ?? `Department #${id}`;
  const groups: Record<Exclude<InterviewResultView, "DETAIL">, { label: string; items: ReportGroup[] }> = {
    POSITION: { label: "Position", items: totals?.positions ?? [] },
    RANK: { label: "Score band", items: (totals?.ranks ?? []).map(item => ({ ...item, label: SCORE_BANDS[item.key as Rank] ?? item.label })) },
    STATUS: { label: "Interview status", items: (totals?.statuses ?? []).map(item => ({ ...item, label: statusLabel(item.key) })) },
  };

  return <div className="ur-page">
    <ReportPurpose id="interview-results-title" title="Interview results">Review approved scores by candidate, position and score band. Scores appear only after a report is approved.</ReportPurpose>
    <ReportFilterPanel onApply={apply} onReset={() => { setDraft({}); setProblem(""); }} pending={fetching} error={problem} help="Date filters use Vietnam time and cover the day the candidate finished.">
      <label>Department<select value={draft.departmentId ?? ""} onChange={event => set("departmentId", event.target.value ? Number(event.target.value) : undefined)}>
        <option value="">All permitted departments</option>{options.data?.departments.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      <label>Position<select value={draft.position ?? ""} onChange={event => set("position", event.target.value || undefined)}>
        <option value="">All positions</option>{options.data?.positions.map(item => <option key={item}>{item}</option>)}
      </select></label>
      <label>Interview status<select value={draft.status ?? ""} onChange={event => set("status", (event.target.value || undefined) as InterviewStatus | undefined)}>
        <option value="">All finished interviews</option>{Object.entries(STATUSES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label>Score band<select value={draft.rank ?? ""} onChange={event => set("rank", (event.target.value || undefined) as Rank | undefined)}>
        <option value="">All score bands</option>{RANKS.map(rank => <option key={rank} value={rank}>{SCORE_BANDS[rank]}</option>)}
      </select></label>
      <label>Finished from<input type="date" value={draft.finishedFrom ?? ""} onChange={event => set("finishedFrom", event.target.value || undefined)} /></label>
      <label>Finished through<input type="date" value={draft.finishedTo ?? ""} onChange={event => set("finishedTo", event.target.value || undefined)} /></label>
      <label className="ur-search">Search candidates<input type="search" maxLength={200} placeholder="Name or email" value={draft.search ?? ""} onChange={event => set("search", event.target.value || undefined)} /></label>
    </ReportFilterPanel>
    {options.isError && <p role="alert">Could not load filter options. <Button variant="outline" size="sm" onClick={() => options.refetch()}>Retry options</Button></p>}

    <section className="ur-section" aria-labelledby="interview-records-title">
      <div className="ur-section-heading"><h2 id="interview-records-title">Interview records</h2>
        <ReportExportControls idPrefix="interview-results" format={format} onFormat={setFormat} formatDisabled={download.isPending}
          disabled={!ready || download.isPending} busyLabel={download.isPending ? "Exporting…" : undefined} onExport={() => download.mutate()}>
          {view === "DETAIL" && <ReportColumnPicker idPrefix="interview-results" columns={COLUMNS} excludedFields={excluded} onChange={setExcluded} disabled={download.isPending} />}
        </ReportExportControls></div>
      <ReportViewSwitch views={VIEWS} value={view} onChange={setView} />
      {download.isError && <p role="alert" className="text-sm text-destructive">{download.error.message}</p>}
      {dirty && <p role="status" className="ur-notice">Filters changed. Choose View report before exporting.</p>}
      {!enabled ? <p className="ur-empty">Choose conditions above, then select View report.</p>
        : preview.isError || summary.isError ? <div role="alert" className="ur-empty"><p>{interviewError(preview.error ?? summary.error)}</p><Button variant="outline" onClick={reload}>Retry report</Button></div>
        : !preview.data || !totals ? <p role="status" className="ur-empty">Loading report…</p>
        : !totals.total ? <p className="ur-empty">No interviews match these conditions.</p>
        : <>
          <p className="ur-help">{totals.total.toLocaleString()} interviews. Queried {new Date(totals.generatedAt).toLocaleString()}.</p>
          <ReportKpis label="Interview result totals" items={[
            { label: "Approved", value: totals.approved.toLocaleString() }, { label: "Waiting for review", value: totals.pendingReview.toLocaleString() },
            { label: "Rejected", value: totals.rejected.toLocaleString() }, { label: "Average approved score", value: totals.averageScore ?? "—" },
          ]} />
          {view !== "DETAIL" ? groups[view].items.length
            ? <ReportSummaryTable groups={groups[view].items} label={groups[view].label} countLabel="Interviews" />
            : <p className="ur-empty">No approved interviews have a score band yet.</p>
            : <>
              <ReportTable caption="Interview results" headers={["Candidate", "Position", "Department", "Status", "Score", "Score band", "Candidate result", "Finished"]}>
                {preview.data.content.map(item => <tr key={item.sessionId}>
                  <td><Link className="font-medium hover:underline" to={`/interviews/${item.sessionId}/report`}>{item.candidateName || "Unnamed candidate"}</Link>
                    {item.candidateEmail && <span className="ur-subline">{item.candidateEmail}</span>}</td>
                  <td>{item.position || "—"}</td><td>{departmentLabel(item.departmentId)}</td><td>{statusLabel(item.status)}</td>
                  <td>{item.score100 ?? "—"}</td><td>{item.rank ? SCORE_BANDS[item.rank] : "—"}</td><td>{item.resultShare ? SHARE_LABEL[item.resultShare] : "—"}</td><td>{item.finishedAt ? finishedFormat.format(new Date(item.finishedAt)) : "—"}</td>
                </tr>)}
              </ReportTable>
              <ReportPagination page={page} totalPages={preview.data.totalPages || 1} pending={preview.isFetching} onPage={setPage} />
            </>}
        </>}
    </section>
  </div>;
}

const liveGateway = createInterviewResultsGateway();

export default function InterviewResultsPage() {
  return <PageScaffold title="Interview Reports" description="Results of AI interviews within your department scope." pathName={{ "interview-reports": "Interview Reports" }}>
    <InterviewResultsContent gateway={liveGateway} />
  </PageScaffold>;
}
