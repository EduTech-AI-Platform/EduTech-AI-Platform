export type LessonType = "VIDEO" | "SLIDE" | "READING" | "QUIZ";

export type CourseLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

export interface OnlineSlideItem {
  id: string;
  order: number;
  title: string;
  subtitle?: string;
  bullets: string[];
  narrationScript: string;
  visualHint?: string;
  durationSeconds?: number;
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
