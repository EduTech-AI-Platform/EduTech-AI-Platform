import type { KnowledgeCitation } from "@/features/coursemanagement/types/knowledge-base.types";
import type { SlideStyleConfig } from "@/features/coursemanagement/types/slide-studio.types";

export type LessonType = "VIDEO" | "SLIDE" | "READING" | "QUIZ";

export type CourseLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

export type OnlineCourseStatus = "DRAFT" | "ACTIVE" | "INACTIVE";

export interface OnlineSlideItem {
  id: string;
  order: number;
  title: string;
  subtitle?: string;
  bullets: string[];
  narrationScript: string;
  visualHint?: string;
  layoutKey?: string | null;
  style?: SlideStyleConfig | null;
  durationSeconds?: number;
  citations?: KnowledgeCitation[];
}

export interface OnlineQuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface OnlineQuizMeta {
  questionCount: number;
  passingScore: number;
  timeLimitMinutes: number;
  questions: OnlineQuizQuestion[];
}

export interface OnlineTranscriptCue {
  timestamp: string;
  text: string;
  startSeconds?: number;
  sceneId?: string;
  beatId?: string;
}

export interface OnlineLessonResource {
  label: string;
  size: string;
  type: string;
}

export interface OnlineLesson {
  id: string;
  moduleId: string;
  order: number;
  title: string;
  type: LessonType;
  durationMinutes: number;
  summary: string;
  videoUrl?: string;
  voiceId?: string;
  mediaVersion?: number;
  transcript?: OnlineTranscriptCue[];
  slides?: OnlineSlideItem[];
  readingSections?: Array<{
    heading: string;
    paragraphs: string[];
    codeSnippet?: string;
    callout?: string;
  }>;
  resources?: OnlineLessonResource[];
  assessmentId?: number;
  quizMeta?: OnlineQuizMeta;
}

export interface OnlineModule {
  id: string;
  courseId: string;
  order: number;
  title: string;
  description: string;
  lessons: OnlineLesson[];
}

export interface OnlineCourseInstructor {
  name: string;
  title: string;
  avatarInitials: string;
}

export interface OnlineCourse {
  id: string;
  courseCode?: string;
  versionNumber?: number;
  status?: OnlineCourseStatus;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: CourseLevel;
  instructor: OnlineCourseInstructor;
  rating: number;
  reviewCount: number;
  enrolledCount: number;
  estimatedHours: number;
  price?: number;
  currency?: string;
  thumbnailGradient: string;
  skills: string[];
  learningOutcomes: string[];
  published: boolean;
  modules: OnlineModule[];
}

export interface LearnerEnrollmentState {
  courseId: string;
  enrolledAt: string;
  lastAccessedAt: string;
  lastLessonId?: string;
  completedLessonIds: string[];
  quizScores: Record<string, number>;
  certificateCode?: string | null;
  certificateIssuedAt?: string | null;
}

export interface OnlineCourseWithProgress extends OnlineCourse {
  isEnrolled: boolean;
  enrolledAt?: string;
  lastAccessedAt?: string;
  totalLessons: number;
  completedCount: number;
  progressPercent: number;
  isCompleted: boolean;
  lastLessonId?: string;
  nextLessonId?: string;
  completedLessonIds: string[];
  quizScores: Record<string, number>;
  certificateCode?: string | null;
  certificateIssuedAt?: string | null;
}

export interface OnlineCourseFilters {
  search?: string;
  category?: string;
  level?: CourseLevel | "ALL";
  enrollmentStatus?: "ALL" | "ENROLLED" | "NOT_ENROLLED";
}

export interface CourseUpsertInput {
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: CourseLevel;
  estimatedHours: number;
  price?: number;
  currency?: string;
  instructorName: string;
  instructorTitle: string;
  thumbnailGradient: string;
  skills: string[];
  learningOutcomes: string[];
  published?: boolean;
}

export interface ModuleUpsertInput {
  id?: string;
  title: string;
  description: string;
}

export interface LessonUpsertInput {
  id?: string;
  title: string;
  type: LessonType;
  durationMinutes: number;
  summary: string;
  videoUrl?: string;
  voiceId?: string;
  mediaVersion?: number;
  transcript?: OnlineTranscriptCue[];
  slides?: OnlineSlideItem[];
  readingSections?: OnlineLesson["readingSections"];
  resources?: OnlineLessonResource[];
  assessmentId?: number;
  quizMeta?: OnlineQuizMeta;
}

export interface StudioCourseSummary extends OnlineCourse {
  moduleCount: number;
  lessonCount: number;
  totalMinutes: number;
}

export interface CourseCategory {
  id: string;
  name: string;
}

export interface CourseCheckoutResponse {
  orderCode: number;
  checkoutUrl: string;
  amount: number;
  currency: string;
  status: string;
  expiresAt?: string | null;
}
