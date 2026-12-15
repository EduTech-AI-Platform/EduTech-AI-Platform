import http from "@/shared/api/axios";
import { reviewApiError } from "./learner_review_http.api";

export interface ReceivedReview {
  type: string;
  anonymous: boolean;
  assessmentTitle: string;
  scoreSummary?: import("../types/review_scoring").ReviewScoreSummary;
  questions: { answerId: string; questionOrder: number; questionContent: string; answerContent: string }[];
  answers: { answerId: string; totalScore: number; criteria: {
    criterionId: string; name: string; maxScore: number; score: number; comment: string | null;
  }[] }[];
}
export async function loadReceivedReviews(submissionId: string): Promise<ReceivedReview[]> {
  try {
    return (await http.get<ReceivedReview[]>(`/api/v1/answer-reviews/submissions/${encodeURIComponent(submissionId)}/received-reviews`,
      { baseURL: import.meta.env.VITE_GRADING_API_URL || "/grading-api", timeout: 15000 })).data;
  } catch (error) { throw reviewApiError(error); }
}
