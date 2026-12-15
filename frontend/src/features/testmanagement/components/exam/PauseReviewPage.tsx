import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, FileText, Hourglass, Play, ShieldAlert, UserRound, XCircle } from "lucide-react";

export type PauseReviewView = "WAITING" | "APPROVED" | "CANCELLED";

interface PauseReviewPageProps {
  view: PauseReviewView;
  assessmentTitle: string;
  candidateName?: string;
  remainingExamSeconds: number;
  violationType: string | null;
  incidentLevel: string | null;
  reviewDeadlineAt: string | null;
  cancellationReason: string | null;
  rejoining: boolean;
  rejoinError: string | null;
  onRejoin: () => void;
}

function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(Math.max(0, totalSeconds) / 60);
  const seconds = Math.max(0, totalSeconds) % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function useReviewSeconds(deadline: string | null) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);

  if (!deadline) return null;
  const deadlineTime = Date.parse(deadline);
  if (!Number.isFinite(deadlineTime)) return null;
  return Math.max(0, Math.ceil((deadlineTime - now) / 1000));
}

export function PauseReviewPage({
  view,
  assessmentTitle,
  candidateName,
  remainingExamSeconds,
  violationType,
  incidentLevel,
  reviewDeadlineAt,
  cancellationReason,
  rejoining,
  rejoinError,
  onRejoin,
}: PauseReviewPageProps) {
  const reviewSeconds = useReviewSeconds(reviewDeadlineAt);
  const cancelled = view === "CANCELLED";
  const approved = view === "APPROVED";
  const severityTone = incidentLevel === "CRITICAL" || incidentLevel === "HIGH"
    ? "bg-red-100 text-red-700"
    : incidentLevel === "MEDIUM"
      ? "bg-amber-100 text-amber-800"
      : "bg-emerald-100 text-emerald-700";
  const title = cancelled
    ? "Exam canceled"
    : approved
      ? "You may continue the exam"
      : "Exam paused";
  const subtitle = cancelled
    ? "Your attempt has ended and cannot be reopened."
    : approved
      ? "Your teacher approved your request to continue."
      : "A violation was recorded. Please wait while your teacher reviews your attempt.";
  const resolvedAssessmentTitle = assessmentTitle || "Assessment";
  const violationLabel = violationType
    ? violationType.replaceAll("_", " ")
    : "Recorded policy violation";

  return (
    <main className="min-h-screen bg-[#F5F7FB] px-4 py-8 text-slate-900 sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-2xl">
        <header className="mb-6 text-center sm:mb-8">
          <div className={`mx-auto flex size-16 items-center justify-center rounded-2xl ${cancelled ? "bg-red-100 text-red-600" : approved ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600"}`}>
            {cancelled ? <XCircle className="size-9" /> : approved ? <CheckCircle2 className="size-9" /> : <Hourglass className="size-9" />}
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">{subtitle}</p>
        </header>

        {!cancelled && !approved && (
          <section className="mt-5 flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 sm:p-5">
            <Clock3 className="size-5 shrink-0 text-red-600" aria-hidden="true" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-red-900">Teacher review deadline</p>
              <p className="mt-0.5 text-sm text-red-800">
                {reviewSeconds === null
                  ? "Waiting for the teacher's decision."
                  : reviewSeconds === 0
                    ? "Checking the review deadline with the server…"
                    : "Waiting for the teacher's decision."}
              </p>
            </div>
            <span className="text-lg font-bold tabular-nums text-red-900">
              {reviewSeconds === null ? "—" : formatDuration(reviewSeconds)}
            </span>
          </section>
        )}

        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="attempt-details-heading">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <FileText className="size-5 text-slate-700" aria-hidden="true" />
            <h2 id="attempt-details-heading" className="font-semibold">Attempt details</h2>
          </div>
          <dl className="divide-y divide-slate-100">
            <div className="flex min-w-0 items-start gap-3 py-2.5">
              <UserRound className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
              <dt className="w-32 shrink-0 text-sm text-slate-500">Candidate</dt>
              <dd className="min-w-0 flex-1 break-words text-right text-sm font-medium text-slate-800">{candidateName || "Candidate"}</dd>
            </div>
            <div className="flex min-w-0 items-start gap-3 py-2.5">
              <FileText className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
              <dt className="w-32 shrink-0 text-sm text-slate-500">Assessment</dt>
              <dd className="min-w-0 flex-1 break-words text-right text-sm font-medium text-slate-800">{resolvedAssessmentTitle}</dd>
            </div>
            <div className="flex min-w-0 items-start gap-3 py-2.5">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-red-600" aria-hidden="true" />
              <dt className="w-32 shrink-0 text-sm text-slate-500">Violation</dt>
              <dd className="min-w-0 flex-1 break-words text-right text-sm font-medium text-slate-800">{violationLabel}</dd>
            </div>
            <div className="flex min-w-0 items-center gap-3 py-2.5">
              <AlertTriangle className="size-4 shrink-0 text-red-600" aria-hidden="true" />
              <dt className="w-32 shrink-0 text-sm text-slate-500">Incident level</dt>
              <dd className="min-w-0 flex-1 text-right">
                <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${severityTone}`}>{incidentLevel || "RECORDED"}</span>
              </dd>
            </div>
            <div className="flex min-w-0 items-center gap-3 py-2.5">
              <Clock3 className="size-4 shrink-0 text-slate-500" aria-hidden="true" />
              <dt className="w-32 shrink-0 text-sm text-slate-500">Exam time left</dt>
              <dd className="min-w-0 flex-1 text-right text-sm font-semibold tabular-nums text-slate-800">{formatDuration(remainingExamSeconds)}</dd>
            </div>
          </dl>
        </section>

        {approved && (
          <div className="mt-5">
            <button
              type="button"
              onClick={onRejoin}
              disabled={rejoining}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#18365D] px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-[#102A4B] disabled:cursor-wait disabled:opacity-60"
            >
              <Play className="size-4 fill-current" aria-hidden="true" />
              {rejoining ? "Continuing exam…" : "Continue Exam"}
            </button>
            {rejoinError && <p className="mt-3 text-sm text-red-700" role="alert">{rejoinError}</p>}
            <p className="mt-3 text-center text-sm text-slate-500">Your exam timer will resume only after you select Rejoin exam.</p>
          </div>
        )}

        {cancelled && (
          <p className="mt-4 text-center text-sm text-slate-500">
            {cancellationReason || "This attempt is closed. Your saved answers have been submitted for review."}
          </p>
        )}
      </div>
    </main>
  );
}
