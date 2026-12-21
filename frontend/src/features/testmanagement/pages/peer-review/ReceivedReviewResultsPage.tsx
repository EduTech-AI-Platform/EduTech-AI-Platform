import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { ReviewStitchLayout } from "../../components/peer-review/ReviewStitchLayout";
import { loadReceivedReviews } from "../../api/received_review_http.api";

export default function ReceivedReviewResultsPage() {
  const { submissionId = "" } = useParams();
  const query = useQuery({ queryKey: ["received-reviews", submissionId], queryFn: () => loadReceivedReviews(submissionId), enabled: !!submissionId, retry: false });
  return <ReviewStitchLayout><section className="mx-auto max-w-5xl space-y-5 p-6">
    <h1 className="text-3xl font-bold text-blue-950">Your approved review results</h1>
    <p className="text-sm text-muted-foreground">Scores and feedback confirmed by your instructor.</p>
    {query.isPending && <p role="status">Loading your results...</p>}
    {query.isError && <div role="alert" className="space-y-3 rounded-lg border border-red-200 p-4"><p>{query.error.message}</p><Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></div>}
    {query.data?.length === 0 && <p>No approved results are available yet. Check again after your instructor approves and releases the results.</p>}
    {query.data?.map((review, index) => {
      const total = review.answers.reduce((sum, answer) => sum + answer.totalScore, 0);
      const max = review.answers.reduce((sum, answer) => sum + answer.criteria.reduce((points, criterion) => points + criterion.maxScore, 0), 0);
      const score = review.scoreSummary ? review.scoreSummary.reviewScore : max > 0 ? total / max * 10 : null;
      return <article key={index} className="space-y-5 rounded-xl border bg-background p-6">
        <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">{review.assessmentTitle}</h2><p className="text-sm text-muted-foreground">{review.type} review</p></div><div className="rounded-lg bg-blue-50 px-4 py-3 text-blue-950"><p className="text-xs">Instructor-approved overall score</p><strong className="text-2xl">{score == null ? "--" : score.toFixed(2)} / 10</strong></div></header>
        {review.scoreSummary?.assessmentContribution != null && <div className="rounded-lg bg-blue-50 p-4 text-blue-950">
          <p className="text-sm font-semibold">Approved assessment contribution</p>
          <strong>{review.scoreSummary.assessmentContribution.toFixed(2)} / {review.scoreSummary.assessmentMaximum?.toFixed(2)} points</strong>
          <p className="mt-1 text-xs">On the assessment's 10-point scale; other sections are graded separately.</p>
        </div>}
        {review.answers.map((answer, number) => {
          const question = review.questions?.find(item => item.answerId === answer.answerId);
          const maximum = answer.criteria.reduce((sum, criterion) => sum + criterion.maxScore, 0);
          const questionWeightPercent = max > 0 ? Math.round((maximum / max) * 1000) / 10 : 0;
          return <section key={answer.answerId} className="space-y-3 border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Question {question?.questionOrder ?? number + 1}: {answer.totalScore.toFixed(2)} / {maximum.toFixed(2)}</h3>
              {questionWeightPercent > 0 && <span className="rounded bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-900">Weight: {questionWeightPercent}%</span>}
            </div>
            {question && <><p className="whitespace-pre-wrap font-medium">{question.questionContent}</p><div className="rounded-lg bg-slate-50 p-4"><h4 className="mb-2 text-sm font-semibold">Your answer</h4><p className="whitespace-pre-wrap text-sm">{question.answerContent}</p></div></>}
            {answer.criteria.map(criterion => {
              const criterionWeight = maximum > 0 ? Math.round((criterion.maxScore / maximum) * 1000) / 10 : 0;
              return <div key={criterion.criterionId} className="rounded-lg border p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap items-center gap-2"><h4 className="font-semibold">{criterion.name}</h4>{criterionWeight > 0 && <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-900">Weight: {criterionWeight}%</span>}</div><strong className="shrink-0 text-black">{criterion.score.toFixed(2)} / {criterion.maxScore.toFixed(2)}</strong></div><p className="mt-2 whitespace-pre-wrap text-sm">{criterion.comment}</p></div>;
            })}
          </section>;
        })}
      </article>;
    })}
  </section></ReviewStitchLayout>;
}
