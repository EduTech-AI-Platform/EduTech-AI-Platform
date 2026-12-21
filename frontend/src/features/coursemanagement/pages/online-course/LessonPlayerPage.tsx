import { CertificatePreviewDialog } from "@/features/coursemanagement/components/certificate/CertificatePreviewDialog";
import { LessonCommentSection } from "@/features/coursemanagement/components/lesson-comment/LessonCommentSection";
import { CourseSyllabusAccordion } from "@/features/coursemanagement/components/online-course/CourseSyllabusAccordion";
import { LessonQuizCard } from "@/features/coursemanagement/components/online-course/LessonQuizCard";
import { LessonReadingViewer } from "@/features/coursemanagement/components/online-course/LessonReadingViewer";
import { LessonSlideViewer } from "@/features/coursemanagement/components/online-course/LessonSlideViewer";
import { LessonVideoPlayer } from "@/features/coursemanagement/components/online-course/LessonVideoPlayer";
import { LESSON_TYPE_META } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import { flattenCourseLessons } from "@/features/coursemanagement/api/online-course.api";
import { useClaimCertificateMutation } from "@/features/coursemanagement/hooks/useCertificates";
import {
  useEnrollOnlineCourseMutation,
  useOnlineCourseDetailQuery,
  useSetActiveLessonMutation,
  useSubmitLessonQuizMutation,
  useToggleLessonCompleteMutation,
} from "@/features/coursemanagement/hooks/useOnlineCourses";
import type { CertificateResponse } from "@/features/coursemanagement/types/certificate.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Progress } from "@/shared/components/ui/progress";
import { ScrollArea } from "@/shared/components/ui/scroll-area";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/utils";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { NotificationBell } from "@/shared/notification";
import {
  INSTRUCTOR_DASHBOARD_PERMISSION,
  normalizeRole,
  STUDENT_ROLE,
  TRAINEE_ROLE,
} from "@/shared/utils/rbac.utils";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Circle,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

export default function LessonPlayerPage() {
  const { courseId, lessonId } = useParams<{
    courseId: string;
    lessonId?: string;
  }>();
  const navigate = useNavigate();
  const { activeRole, hasPermission } = usePermissions();
  const isMentorOrStaff =
    ![TRAINEE_ROLE, STUDENT_ROLE].includes(normalizeRole(activeRole)) &&
    (hasPermission(INSTRUCTOR_DASHBOARD_PERMISSION) || hasPermission("CERTIFICATE_READ"));

  const { data: course, isLoading, isError } = useOnlineCourseDetailQuery(courseId);
  const enrollMutation = useEnrollOnlineCourseMutation();
  const setActiveMutation = useSetActiveLessonMutation();
  const toggleCompleteMutation = useToggleLessonCompleteMutation();
  const submitQuizMutation = useSubmitLessonQuizMutation();
  const claimCertificateMutation = useClaimCertificateMutation();

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeCertificate, setActiveCertificate] = useState<CertificateResponse | null>(null);
  const [certDialogOpen, setCertDialogOpen] = useState(false);

  const orderedLessons = useMemo(
    () => (course ? flattenCourseLessons(course) : []),
    [course],
  );

  const currentIndex = useMemo(() => {
    if (!lessonId) return -1;
    return orderedLessons.findIndex((item) => item.id === lessonId);
  }, [lessonId, orderedLessons]);

  const activeLesson =
    currentIndex >= 0 ? orderedLessons[currentIndex] : orderedLessons[0];
  const prevLesson = currentIndex > 0 ? orderedLessons[currentIndex - 1] : undefined;
  const nextLesson =
    currentIndex >= 0 && currentIndex < orderedLessons.length - 1
      ? orderedLessons[currentIndex + 1]
      : undefined;

  useEffect(() => {
    if (!course || !activeLesson || !course.isEnrolled) return;
    if (course.lastLessonId !== activeLesson.id) {
      setActiveMutation.mutate({ courseId: course.id, lessonId: activeLesson.id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course?.id, course?.isEnrolled, activeLesson?.id]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col bg-background p-6">
        <Skeleton className="mb-4 h-14 w-full rounded-lg" />
        <Skeleton className="h-[75vh] w-full rounded-lg" />
      </div>
    );
  }

  if (isError || !course) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center">
        <h1 className="text-xl font-semibold">Course not available</h1>
        <Button asChild>
          <Link to="/courses">Return to Catalog</Link>
        </Button>
      </div>
    );
  }

  if (!lessonId && activeLesson) {
    const targetLessonId = course.nextLessonId ?? activeLesson.id;
    return <Navigate to={`/courses/${course.id}/learn/${targetLessonId}`} replace />;
  }

  if (!activeLesson) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center">
        <h1 className="text-xl font-semibold">No lessons found in this course</h1>
        <Button asChild>
          <Link to={`/courses/${course.id}`}>Back to Course Overview</Link>
        </Button>
      </div>
    );
  }

  const isCompleted = course.completedLessonIds.includes(activeLesson.id);
  const lessonMeta = LESSON_TYPE_META[activeLesson.type];
  const LessonTypeIcon = lessonMeta.icon;

  const handleOpenCertificate = async () => {
    try {
      const cert = await claimCertificateMutation.mutateAsync(course.id);
      setActiveCertificate(cert);
      setCertDialogOpen(true);
    } catch {
      toast.error("Certificate is available once course progress reaches 100%.");
    }
  };

  const handleToggleComplete = async () => {
    try {
      const wasCompletedCourse = course.isCompleted;
      const updated = await toggleCompleteMutation.mutateAsync({
        courseId: course.id,
        lessonId: activeLesson.id,
      });
      const nowCompleted = updated.completedLessonIds.includes(activeLesson.id);
      if (!wasCompletedCourse && updated.isCompleted) {
        toast.success("Congratulations! 100% completed — your certificate has been issued!");
      } else {
        toast.success(
          nowCompleted ? "Lesson marked as complete!" : "Lesson marked as incomplete",
        );
      }
    } catch {
      toast.error("Could not update lesson progress.");
    }
  };

  const handleQuizSubmit = async (scorePercent: number) => {
    try {
      const wasCompletedCourse = course.isCompleted;
      const result = await submitQuizMutation.mutateAsync({
        courseId: course.id,
        lessonId: activeLesson.id,
        scorePercent,
      });
      if (result.passed) {
        if (!wasCompletedCourse && result.course.isCompleted) {
          toast.success(
            `Quiz passed (${scorePercent}%)! Course 100% completed — certificate issued!`,
          );
        } else {
          toast.success(`Quiz passed (${scorePercent}%)! Progress updated.`);
        }
      } else {
        toast.error(`Scored ${scorePercent}%. Review and try again.`);
      }
    } catch {
      toast.error("Could not submit quiz score.");
    }
  };

  const handleEnrollHere = async () => {
    try {
      await enrollMutation.mutateAsync(course.id);
      toast.success(`Enrolled in "${course.title}"`);
    } catch {
      toast.error("Could not enroll.");
    }
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50/70">
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b bg-background px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={isSidebarOpen ? "Hide syllabus" : "Show syllabus"}
            onClick={() => setIsSidebarOpen((prev) => !prev)}
          >
            {isSidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </Button>

          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link to={`/courses/${course.id}`}>
              <ArrowLeft className="h-4 w-4" />
              Course Overview
            </Link>
          </Button>

          <div className="min-w-0 border-l pl-3">
            <p className="truncate text-sm font-semibold text-foreground">
              {course.title}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {course.completedCount}/{course.totalLessons} lessons completed ({course.progressPercent}%)
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div className="hidden w-36 items-center gap-2 md:flex">
            <Progress
              value={course.progressPercent}
              className="h-2 bg-slate-200 [&>[data-slot=progress-indicator]]:bg-blue-700"
            />
            <span className="text-xs font-semibold text-blue-700 tabular-nums">
              {course.progressPercent}%
            </span>
          </div>

          <NotificationBell />

          <Button asChild variant="outline" size="sm">
            <Link to={isMentorOrStaff ? `/manage-courses/${course.id}` : "/student"}>
              {isMentorOrStaff ? "Course Studio" : "My Learning"}
            </Link>
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {isSidebarOpen ? (
          <aside className="flex w-80 shrink-0 flex-col border-r bg-background">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <div className="flex items-center gap-2">
                <Menu className="h-4 w-4 text-blue-700" />
                <span className="text-sm font-semibold text-foreground">
                  Course Content
                </span>
              </div>
              <Badge variant="outline" className="text-xs">
                {course.progressPercent}%
              </Badge>
            </div>
            <ScrollArea className="min-h-0 flex-1 p-3">
              <CourseSyllabusAccordion
                courseId={course.id}
                modules={course.modules}
                completedLessonIds={course.completedLessonIds}
                activeLessonId={activeLesson.id}
                isEnrolled={true}
                variant="sidebar"
                onSelectLesson={(lesson) =>
                  navigate(`/courses/${course.id}/learn/${lesson.id}`)
                }
              />
            </ScrollArea>
          </aside>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 lg:px-12">
            <div className="mx-auto max-w-4xl space-y-6 pb-8">
              {!course.isEnrolled && !isMentorOrStaff ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800">
                  <span>
                    Preview mode — enroll in this course to save your lesson completion progress.
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    className="bg-blue-700 text-white hover:bg-blue-800"
                    disabled={enrollMutation.isPending}
                    onClick={handleEnrollHere}
                  >
                    {enrollMutation.isPending ? "Enrolling..." : "Enroll Free"}
                  </Button>
                </div>
              ) : null}

              <div className="space-y-2 border-b pb-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={cn("text-xs", lessonMeta.badgeClassName)}
                  >
                    <LessonTypeIcon className="h-3.5 w-3.5" />
                    {lessonMeta.label}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    Lesson {currentIndex + 1} of {orderedLessons.length} •{" "}
                    {activeLesson.durationMinutes} min
                  </span>
                  {isCompleted ? (
                    <Badge className="bg-emerald-600 text-white">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Completed
                    </Badge>
                  ) : null}
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  {activeLesson.title}
                </h1>
                <p className="text-sm text-muted-foreground">{activeLesson.summary}</p>
              </div>

              {activeLesson.type === "VIDEO" ? (
                <LessonVideoPlayer
                  key={activeLesson.id}
                  courseId={course.id}
                  lesson={activeLesson}
                />
              ) : activeLesson.type === "SLIDE" ? (
                <LessonSlideViewer key={activeLesson.id} lesson={activeLesson} />
              ) : activeLesson.type === "READING" ? (
                <LessonReadingViewer key={activeLesson.id} lesson={activeLesson} />
              ) : (
                <LessonQuizCard
                  key={activeLesson.id}
                  lesson={activeLesson}
                  bestScore={course.quizScores[activeLesson.id]}
                  isCompleted={isCompleted}
                  isSubmitting={submitQuizMutation.isPending}
                  onSubmitQuiz={handleQuizSubmit}
                />
              )}

              {course.isCompleted ? (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-3">
                    <Award className="h-6 w-6 text-emerald-600" />
                    <div>
                      <p className="font-semibold text-slate-900">
                        Course completed
                      </p>
                      <p className="text-xs text-slate-600">
                        You have completed every lesson in this course.
                      </p>
                    </div>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/courses">Explore More Courses</Link>
                  </Button>
                </div>
              ) : null}

              <LessonCommentSection
                key={`comments-${activeLesson.id}`}
                courseId={course.id}
                lessonId={activeLesson.id}
              />
            </div>
          </main>

          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t bg-background px-4 py-3 sm:px-8">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!prevLesson}
              onClick={() =>
                prevLesson && navigate(`/courses/${course.id}/learn/${prevLesson.id}`)
              }
            >
              <ArrowLeft className="h-4 w-4" />
              Previous
            </Button>

            <div className="flex items-center gap-2.5">
              {!isMentorOrStaff || course.isEnrolled ? (
                <Button
                  type="button"
                  size="sm"
                  variant={isCompleted ? "secondary" : "default"}
                  className={
                    isCompleted
                      ? "border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      : "bg-blue-700 text-white hover:bg-blue-800"
                  }
                  disabled={toggleCompleteMutation.isPending}
                  onClick={handleToggleComplete}
                >
                  {isCompleted ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Completed
                    </>
                  ) : (
                    <>
                      <Circle className="h-4 w-4" />
                      Mark as Complete
                    </>
                  )}
                </Button>
              ) : null}

              {course.isCompleted ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                  disabled={claimCertificateMutation.isPending}
                  onClick={handleOpenCertificate}
                >
                  <Award className="h-4 w-4 text-amber-600" />
                  {claimCertificateMutation.isPending ? "Loading..." : "View Certificate"}
                </Button>
              ) : null}

              {nextLesson ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    navigate(`/courses/${course.id}/learn/${nextLesson.id}`)
                  }
                >
                  Next Lesson
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button asChild size="sm" variant="outline">
                  <Link to={`/courses/${course.id}`}>Finish & Return</Link>
                </Button>
              )}
            </div>
          </footer>
        </div>
      </div>

      <CertificatePreviewDialog
        certificate={activeCertificate}
        open={certDialogOpen}
        onOpenChange={setCertDialogOpen}
      />
    </div>
  );
}
