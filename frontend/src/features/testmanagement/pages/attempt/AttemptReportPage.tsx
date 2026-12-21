import { QuestionMediaContext } from "@/features/testmanagement/components/QuestionMediaContext";
import { renderQuestionMediaText } from "@/features/testmanagement/components/renderQuestionMedia";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { getAttemptReport } from "../../api/attemptReport.api";
import { WindowProctoringSummary } from "../../components/WindowProctoringSummary";
import { AttemptSkillInsightsCard } from "@/features/learningassistant/components/AttemptSkillInsightsCard";
import { useForcedLightTheme } from "../../hooks/useForcedLightTheme";
import type { AttemptReportDTO, ReportSummary } from "../../types/attemptReport";
import { getAssessmentErrorMessage } from "../../utils/assessment.utils";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";

const number = (value: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
const date = (value: string | null) => value ? new Date(value).toLocaleString() : "—";
const difficultyNames: Record<string, string> = { EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" };
const difficultyColors: Record<string, string> = { EASY: "text-emerald-700", MEDIUM: "text-amber-700", HARD: "text-rose-700" };

function releaseMessage(releaseAt: string | null, subject: string) {
  return releaseAt ? `${subject} will be available from ${date(releaseAt)}.` : `${subject} have not been released for this attempt.`;
}

function gradingMessage(report: AttemptReportDTO) {
  if (!report.scoreVisible) return releaseMessage(report.scoreReleaseAt, "Scores");
  switch (report.scoreStatus) {
    case "NOT_GRADED": return "Grading in progress. Your score will appear when grading is complete.";
    case "PENDING_MANUAL": return "Pending manual grading. The final score is not yet available.";
    case "UNAVAILABLE": return "Scores are temporarily unavailable. Please try again.";
    default: return null;
  }
}

function Analysis({ title, rows, showScore }: {
  title: string;
  rows: { id: string; name: string; summary: ReportSummary }[];
  showScore: boolean;
}) {
  return <Card>
    <CardHeader><CardTitle className="text-lg">{title}</CardTitle></CardHeader>
    <CardContent className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{title}</caption>
        <thead className="border-b text-slate-500"><tr>
          <th scope="col" className="pb-3 pr-4 font-medium">{title === "Section analysis" ? "Section" : "Difficulty"}</th>
          <th scope="col" className="pb-3 pr-4 font-medium">Questions</th>
          <th scope="col" className="pb-3 pr-4 font-medium">Answered</th>
          <th scope="col" className="pb-3 pr-4 font-medium">Unanswered</th>
          {showScore && <><th scope="col" className="pb-3 pr-4 font-medium">Score</th>
            <th scope="col" className="pb-3 pr-4 font-medium">Correct / Partial / Wrong</th>
            <th scope="col" className="pb-3 font-medium">Pending</th></>}
        </tr></thead>
        <tbody>{rows.map(({ id, name, summary: value }) => <tr key={id} className="border-b last:border-0">
          <th scope="row" className={`py-3 pr-4 font-medium ${difficultyColors[id] ?? "text-slate-900"}`}>{name}</th>
          <td className="py-3 pr-4">{value.questionCount}</td>
          <td className="py-3 pr-4">{value.answeredCount}</td>
          <td className="py-3 pr-4">{value.questionCount - value.answeredCount}</td>
          {showScore && <><td className="whitespace-nowrap py-3 pr-4 font-semibold">
            {value.score == null ? "—" : number(value.score)}{value.maxScore != null && ` / ${number(value.maxScore)}`}
          </td><td className="whitespace-nowrap py-3 pr-4">
            {value.correctCount == null ? "—" : `${value.correctCount} / ${value.partialCount} / ${value.wrongCount}`}
          </td><td className="py-3">{value.pendingCount ?? "—"}</td></>}
        </tr>)}</tbody>
      </table>
    </CardContent>
  </Card>;
}

export default function AttemptReportPage({ guest = false }: { guest?: boolean }) {
  useForcedLightTheme();
  const { attemptId } = useParams<{ attemptId: string }>();
  const reportQuery = useQuery({
    queryKey: ["attempt-report", guest, attemptId],
    queryFn: () => getAttemptReport(attemptId as string, guest),
    enabled: Boolean(attemptId),
    retry: false,
    gcTime: 0,
    refetchOnMount: "always",
    refetchInterval: (query) => {
      const value = query.state.data;
      if (query.state.error || !value) return false;
      const scheduled = (!value.scoreVisible && value.scoreReleaseAt) || (!value.answersVisible && value.answersReleaseAt);
      return scheduled || ["NOT_GRADED", "PENDING_MANUAL"].includes(value.scoreStatus ?? "") ? 10_000 : false;
    },
  });
  const report = reportQuery.data;
  const message = report ? gradingMessage(report) : null;
  return <QuestionMediaContext.Provider value={{ guest }}><main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-8">
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={guest ? "/exam" : "/my-assessments"} className="inline-flex items-center gap-2 text-sm text-blue-700 hover:underline">
          <ArrowLeft className="size-4" />{guest ? "Back to assessment" : "My assessments"}
        </Link>
        <Button variant="outline" disabled={reportQuery.isFetching || !attemptId} onClick={() => { void reportQuery.refetch(); }}>
          <RefreshCw className={`size-4 ${reportQuery.isFetching ? "animate-spin" : ""}`} />Refresh report
        </Button>
      </div>
      <h1 className="text-2xl font-bold">Your report</h1>
      {!attemptId ? <p role="alert">The attempt ID is missing from the link.</p>
        : reportQuery.isError ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
          {getAssessmentErrorMessage(reportQuery.error, "Could not load your report. Please sign in or reopen your invitation link.")}
        </p> : reportQuery.isPending ? <p role="status">Loading your report…</p> : report && <>
          <Card><CardContent className="flex flex-wrap justify-between gap-6 pt-6">
            <div><p className="text-sm text-slate-500">Candidate</p><p className="mt-1 text-lg font-semibold">{report.candidateName}</p></div>
            <div><p className="text-sm text-slate-500">Assessment</p><p className="mt-1 text-lg font-semibold">{report.assessmentTitle}</p></div>
            <div><p className="text-sm text-slate-500">Attempt</p><p className="mt-1 text-lg font-semibold">#{report.attemptNumber}</p></div>
          </CardContent></Card>
          <Card><CardHeader><CardTitle className="text-lg">Your performance</CardTitle></CardHeader>
            <CardContent>
              <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <div><dt className="text-sm text-slate-500">Your score</dt><dd className="mt-1 text-2xl font-bold text-blue-800">
                  {!report.scoreVisible ? "Not released" : report.scoreStatus === "UNAVAILABLE" ? "Unavailable" : report.score == null ? "Pending" : number(report.score)}
                  {report.scoreVisible && report.maxScore != null && <span className="text-lg font-normal"> / {number(report.maxScore)}</span>}
                </dd></div>
                <div><dt className="text-sm text-slate-500">Questions</dt><dd className="mt-1 text-2xl font-semibold">{report.questionCount}</dd></div>
                <div><dt className="text-sm text-slate-500">Answered / Unanswered</dt><dd className="mt-1 text-2xl font-semibold">{report.answeredCount} / {report.questionCount - report.answeredCount}</dd></div>
                <div><dt className="text-sm text-slate-500" title="Time from starting to submission, including pauses">Elapsed time</dt><dd className="mt-1 text-2xl font-semibold">{Math.floor(report.elapsedSeconds / 60)}m {report.elapsedSeconds % 60}s</dd></div>
              </dl>
              <p className="mt-5 text-sm text-slate-500">Started: {date(report.startedAt)} · Submitted: {date(report.submittedAt)}</p>
              {message && <p role="status" className="mt-4 rounded-md bg-slate-50 p-3 text-sm text-slate-700">{message}</p>}
            </CardContent></Card>
          <Analysis title="Section analysis" showScore={report.scoreVisible}
            rows={report.sections.map(section => ({ id: section.bankId, name: section.bankName, summary: section.summary }))} />
          <Analysis title="Difficulty analysis" showScore={report.scoreVisible}
            rows={report.difficulties.map(value => ({ id: value.difficulty, name: difficultyNames[value.difficulty] ?? value.difficulty, summary: value.summary }))} />
          <WindowProctoringSummary {...report.windowProctoring} />
          {!guest &&
            attemptId &&
            report.scoreVisible &&
            !["NOT_GRADED", "PENDING_MANUAL", "UNAVAILABLE"].includes(report.scoreStatus ?? "") && (
              <AttemptSkillInsightsCard attemptId={attemptId} />
            )}
          <Card><CardHeader><CardTitle className="text-lg">Answer review</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {!report.answersVisible ? <p className="text-sm text-slate-600">{releaseMessage(report.answersReleaseAt, "Answers")}</p>
                : report.questions.map((question, index) => <article key={question.id} className="rounded-lg border border-slate-200 p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
                    <span>{question.sectionName} · {difficultyNames[question.difficulty] ?? question.difficulty}</span>
                    {report.scoreVisible && question.points != null && <span>{question.awarded == null ? "Pending" : number(question.awarded)} / {number(question.points)} points</span>}
                  </div>
                  <h3 className="whitespace-pre-wrap font-semibold">{index + 1}. {renderQuestionMediaText(question.content, attemptId ? { reportId: attemptId } : undefined)}</h3>
                  {question.type === "CODING" ? <div className="mt-3 space-y-2 text-sm">
                    <p className="font-medium">Your code{question.language ? ` · ${question.language}` : ""}</p>
                    <pre className="max-h-96 overflow-auto rounded-md bg-slate-100 p-4 text-slate-900"><code>{question.answerText || "Unanswered"}</code></pre>
                  </div> : question.options.length > 0 ? <ul className="mt-3 space-y-2">{question.options.map((option, optionIndex) => <li key={optionIndex}
                    className={`rounded-md border px-3 py-2 text-sm ${option.correct ? "border-emerald-200 bg-emerald-50" : "border-slate-200"}`}>
                    <span className="whitespace-pre-wrap">{renderQuestionMediaText(option.content, attemptId ? { reportId: attemptId } : undefined)}</span>
                    {option.selected && <span className="ml-2 font-semibold text-blue-700">Your choice</span>}
                    {option.correct && <span className="ml-2 font-semibold text-emerald-700">Correct answer</span>}
                  </li>)}</ul> : <div className="mt-3 space-y-2 text-sm">
                    <p className="whitespace-pre-wrap"><span className="font-medium">Your answer: </span>{question.answerText || "Unanswered"}</p>
                    {question.expectedAnswer && <p className="whitespace-pre-wrap"><span className="font-medium text-emerald-700">Expected answer: </span>{question.expectedAnswer}</p>}
                  </div>}
                  {question.type !== "CODING" && question.explanation && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-600"><span className="font-medium">Explanation: </span>{renderQuestionMediaText(question.explanation, attemptId ? { reportId: attemptId } : undefined)}</p>}
                </article>)}
            </CardContent></Card>
        </>}
    </div>
  </main></QuestionMediaContext.Provider>;
}
