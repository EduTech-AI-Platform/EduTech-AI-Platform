import { RankScale } from "../components/RankScale";
import { ReviewPlayback } from "../components/ReviewPlayback";
import { TranscriptPanel } from "../components/TranscriptPanel";
import { SCORE_BANDS } from "../utils/reportScores";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Button } from "@/shared/components/ui/button";
import { createResultShareGateway, shareDay, type CandidateResult } from "../api/interview_share.api";

const STORAGE_KEY = "interview.result.token";
const UNAVAILABLE = "This result link is not available. Ask the person who invited you for a new one.";

/** Token trên địa chỉ được ưu tiên; tải lại trang thì lấy bản đã giữ trong tab. */
function readToken(): string {
  const fromLink = new URLSearchParams(window.location.search).get("token");
  if (fromLink) return fromLink;
  try { return sessionStorage.getItem(STORAGE_KEY) ?? ""; } catch { return ""; }
}

/** Đưa token ra khỏi địa chỉ để không lọt vào lịch sử duyệt web, ảnh chụp màn hình hay header Referer. */
function hideToken(token: string) {
  try { sessionStorage.setItem(STORAGE_KEY, token); } catch { return; }
  window.history.replaceState(window.history.state, "", window.location.pathname);
}

function Card({ children }: { children: ReactNode }) {
  return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
    <div className="mx-auto max-w-[810px] overflow-hidden print:overflow-visible print:border-0 print:shadow-none rounded-xl border border-t-[6px] border-slate-200 border-t-emerald-600 bg-white p-6 shadow-sm sm:p-8">{children}</div>
  </main>;
}

function Points({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return <section><h2 className="font-semibold">{title}</h2>
    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{items.map((item, index) => <li key={index}>{item}</li>)}</ul></section>;
}

/** Trang công khai: ứng viên xem kết quả bằng link riêng trong mail. */
export function CandidateResultContent({ open }: { open: (token: string) => Promise<CandidateResult> }) {
  const [token] = useState(readToken);
  const [result, setResult] = useState<CandidateResult>();
  const [problem, setProblem] = useState<"unavailable" | "offline" | undefined>(token ? undefined : "unavailable");

  const load = useCallback(() => open(token).then(setResult).catch(reason => {
    const status = (reason as { response?: { status?: number } })?.response?.status;
    setProblem(status === 404 || status === 400 ? "unavailable" : "offline");
  }), [open, token]);
  useEffect(() => {
    if (!token) return;
    hideToken(token);
    void load();
  }, [token, load]);

  if (problem) return <Card><h1 className="text-2xl font-bold tracking-tight">Your interview result</h1>
    <p role="alert" className="mt-4 text-sm text-slate-700">{problem === "unavailable" ? UNAVAILABLE : "Your result could not be loaded. Check your connection and try again."}</p>
    {problem === "offline" && <Button className="mt-4" variant="outline" onClick={() => { setProblem(undefined); void load(); }}>Try again</Button>}</Card>;
  if (!result) return <Card><p role="status" className="text-sm text-slate-600">Loading your result…</p></Card>;

  return <Card><CandidateView result={result} /></Card>;
}

export function CandidateView({ result, preview = false }: { result: CandidateResult; preview?: boolean }) {
  const practice = result.purpose === "MOCK_INTERVIEW";
  const deadline = result.replay && Date.parse(result.replay.expiresAt);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!deadline || deadline <= Date.now()) return;
    const timer = setTimeout(() => setNow(Date.now()), deadline - Date.now() + 10);
    return () => clearTimeout(timer);
  }, [deadline]);
  return <>
    {result.pdfAllowed && !preview && <Button className="mb-4 print:hidden" variant="outline" onClick={() => window.print()}>Print / Save as PDF</Button>}
    <h1 className="text-2xl font-bold tracking-tight">{practice ? "Your practice feedback" : "Your interview result"}</h1>
    <p className="mt-1 text-sm text-slate-600">{[result.candidateName, result.title, result.interviewedAt && shareDay(result.interviewedAt)].filter(Boolean).join(" · ")}</p>
    <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-slate-200 p-5">
      {result.score100 != null && <p className="whitespace-nowrap tabular-nums"><span className="text-5xl font-bold tracking-tight">{result.score100}</span><span className="ml-1 text-slate-600">/ 100</span></p>}
      <div className="text-sm">{result.rank && <p className="font-semibold text-emerald-700">Score band · {SCORE_BANDS[result.rank]}</p>}
        {result.targetLevel && <p>Target level · {result.targetLevel.replaceAll("_", " ")}</p>}
        <p className="text-slate-600">{preview ? "Candidate preview" : practice ? "Practice only · No score issued" : result.reviewedByInterviewer == null ? null : result.reviewedByInterviewer ? "Reviewed by your interviewer" : result.purpose ? "Automatically approved" : "Scored by AI and shared by your interviewer"}</p></div>
    </div>
    {!practice && result.purpose !== "COURSE_AUDIT" && result.rank && result.score100 != null && <RankScale labels={!result.targetLevel && !result.purpose} rank={result.rank} score={result.score100} tone="bg-emerald-700" />}
    {result.summary && <section className="mt-8"><h2 className="font-semibold">Summary</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{result.summary}</p></section>}
    {!!result.criteria.length && <section className="mt-8"><h2 className="font-semibold">{practice || result.score100 == null ? "Skills" : "Score by criterion"}</h2>
      <ul className="mt-2 divide-y divide-slate-200 border-t border-slate-200">{result.criteria.map((item, index) => <li key={index} className="py-3">
        <div className="flex justify-between gap-4 text-sm font-medium"><span className="min-w-0 break-words">{item.name}{item.demonstratedLevel && <small className="block">Demonstrated · {item.demonstratedLevel.replaceAll("_", " ")}</small>}</span>
          {!practice && result.score100 != null && <span className="shrink-0 tabular-nums">{item.score === null ? "Not scored" : `${item.score} / ${item.maxScore}`}</span>}</div>
        {item.score !== null && <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.min(100, (item.score / item.maxScore) * 100)}%` }} /></div>}
      </li>)}</ul></section>}
    <div className="mt-6 grid gap-6 sm:grid-cols-2"><Points title="What went well" items={result.strengths} /><Points title="To improve" items={result.improvements} /></div>
    <div className="mt-6">
      {!!result.replay?.media.length && deadline && deadline > now ? <>
        <p className="mb-2 text-sm print:hidden">Replay available until {shareDay(result.replay.expiresAt)}.</p>
        <ReviewPlayback media={result.replay.media} transcript={result.transcript ?? []} download={result.replay.download} />
      </> : !!result.transcript?.length && <TranscriptPanel transcript={result.transcript} />}
    </div>
    {!preview && result.expiresAt && <p className="mt-8 border-t border-slate-200 pt-4 text-xs leading-5 text-slate-600">This link is personal and works until {shareDay(result.expiresAt)}. Questions? Contact the person who invited you.</p>}
  </>;
}

const { open } = createResultShareGateway();

export default function CandidateResultPage() {
  return <CandidateResultContent open={open} />;
}
