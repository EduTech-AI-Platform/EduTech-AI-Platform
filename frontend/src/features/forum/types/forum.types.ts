export type QuestionStatus = "OPEN" | "RESOLVED";

export type InstructorReviewAction = "VERIFY" | "WARN" | "CLEAR";

export type ReportTargetType = "QUESTION" | "ANSWER";

export type ReportStatus = "PENDING" | "RESOLVED" | "DISMISSED";

export type ModerationAction = "RESOLVE" | "DISMISS";

export type TrendRange = "7d" | "4w";

export type AdminWorkspaceTab = "posts" | "reports" | "tags";

export type QuestionSortOption =
  | "newest"
  | "most_voted"
  | "most_stuck"
  | "most_answered"
  | "most_viewed";

export interface TagResponse {
  id: number;
  name: string;
  slug: string;
  questionCount: number;
}

export interface HotspotQuestionSummary {
  id: number;
  title: string;
  stuckCount: number;
}

export interface ForumStatsResponse {
  totalQuestions: number;
  openQuestions: number;
  resolvedQuestions: number;
  hotspotQuestions: number;
  openHotspotQuestions: number;
  lockedQuestions: number;
  pendingReports: number;
  myQuestions: number;
  myAnsweredQuestions: number;
  resolvedPercentage: number;
  topHotspot: HotspotQuestionSummary | null;
}

export interface ForumTrendResponse {
  range: string;
  labels: string[];
  openCounts: number[];
  resolvedCounts: number[];
  answerCounts: number[];
  totalQuestions: number;
  totalResolved: number;
  totalAnswers: number;
}

export interface AnswerResponse {
  id: number;
  questionId: number;
  content: string;
  codeSnippet: string | null;
  authorId: number;
  authorName: string;
  authorRole: string;
  voteCount: number;
  votedByCurrentUser: boolean;
  reportedByCurrentUser: boolean;
  isAccepted: boolean;
  isInstructorVerified: boolean;
  verifiedById: number | null;
  instructorWarning: string | null;
  createdAt: string;
  editedAt: string | null;
}

export interface QuestionSummaryResponse {
  id: number;
  title: string;
  contentPreview: string;
  status: QuestionStatus;
  isLocked: boolean;
  lockedReason: string | null;
  authorId: number;
  authorName: string;
  authorRole: string;
  voteCount: number;
  answerCount: number;
  stuckCount: number;
  viewCount: number;
  votedByCurrentUser: boolean;
  stuckByCurrentUser: boolean;
  reportedByCurrentUser: boolean;
  tags: TagResponse[];
  createdAt: string;
  editedAt: string | null;
}

export interface QuestionDetailResponse {
  id: number;
  title: string;
  content: string;
  codeSnippet: string | null;
  status: QuestionStatus;
  isLocked: boolean;
  lockedReason: string | null;
  authorId: number;
  authorName: string;
  authorEmail: string | null;
  authorRole: string;
  voteCount: number;
  answerCount: number;
  stuckCount: number;
  viewCount: number;
  votedByCurrentUser: boolean;
  stuckByCurrentUser: boolean;
  reportedByCurrentUser: boolean;
  tags: TagResponse[];
  answers: AnswerResponse[];
  createdAt: string;
  editedAt: string | null;
}

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface CreateTagRequest {
  name: string;
}

export interface CreateQuestionRequest {
  title: string;
  content: string;
  codeSnippet?: string | null;
  tagIds: number[];
}

export interface UpdateQuestionRequest {
  title: string;
  content: string;
  codeSnippet?: string | null;
  tagIds: number[];
}

export interface CreateAnswerRequest {
  content: string;
  codeSnippet?: string | null;
}

export interface UpdateAnswerRequest {
  content: string;
  codeSnippet?: string | null;
}

export interface InstructorReviewRequest {
  action: InstructorReviewAction;
  instructorWarning?: string | null;
}

export interface ToggleReactionResponse {
  active: boolean;
  count: number;
  hotspotTriggered: boolean;
}

export interface MediaUploadResponse {
  url: string;
}

export interface LockQuestionRequest {
  locked: boolean;
  lockedReason?: string | null;
}

export interface CreateReportRequest {
  targetType: ReportTargetType;
  targetId: number;
  reason: string;
}

export interface ReportResponse {
  id: number;
  reporterId: number;
  targetType: ReportTargetType;
  targetId: number;
  questionId: number | null;
  targetPreview: string;
  targetAuthorName: string | null;
  targetDeleted: boolean;
  reason: string;
  status: ReportStatus;
  createdAt: string;
}

export interface ModerationDecisionResponse {
  targetType: ReportTargetType;
  targetId: number;
  action: ModerationAction;
  updatedReportsCount: number;
}

export interface QuestionListParams {
  q?: string;
  status?: QuestionStatus;
  tagId?: number;
  tagSlug?: string;
  minStuckCount?: number;
  locked?: boolean;
  mine?: boolean;
  answeredByMe?: boolean;
  sort?: QuestionSortOption;
  page?: number;
  size?: number;
}

