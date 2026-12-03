import { CourseSyllabusAccordion } from "@/features/coursemanagement/components/online-course/CourseSyllabusAccordion";
import { COURSE_LEVEL_LABEL } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import {
  useEnrollOnlineCourseMutation,
  useOnlineCourseDetailQuery,
} from "@/features/coursemanagement/hooks/useOnlineCourses";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Progress } from "@/shared/components/ui/progress";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  GraduationCap,
  Play,
  Star,
  Users,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

export default function OnlineCourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { data: course, isLoading, isError } = useOnlineCourseDetailQuery(courseId);
  const enrollMutation = useEnrollOnlineCourseMutation();

  const handleEnrollAndStart = async () => {
    if (!course) return;
    try {
      const enrolled = await enrollMutation.mutateAsync(course.id);
      toast.success(`Enrolled in "${enrolled.title}"`);
      if (enrolled.nextLessonId) {
        navigate(`/courses/${enrolled.id}/learn/${enrolled.nextLessonId}`);
      }
    } catch {
      toast.error("Failed to enroll in this course.");
    }
  };

  if (isLoading) {
    return (
      <MainLayout pathName={{ courses: "Explore Courses" }}>
        <div className="mx-auto w-full max-w-6xl space-y-6">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </MainLayout>
    );
  }

  if (isError || !course) {
    return (
      <MainLayout pathName={{ courses: "Explore Courses" }}>
        <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-2xl border bg-card p-10 text-center">
          <h1 className="text-xl font-semibold text-foreground">Course not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The course you requested may be unpublished or unavailable.
          </p>
          <Button asChild className="mt-5 bg-blue-600 text-white hover:bg-blue-700">
            <Link to="/courses">Browse Course Catalog</Link>
          </Button>
        </div>
      </MainLayout>
    );
  }

  const resumeLessonId = course.nextLessonId ?? course.lastLessonId;
  const resumeHref = resumeLessonId
    ? `/courses/${course.id}/learn/${resumeLessonId}`
    : `/courses/${course.id}/learn`;

  return (
    <MainLayout
      pathName={{
        courses: "Explore Courses",
        [course.id]: course.title,
      }}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-12">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
            <Link to="/courses">
              <ArrowLeft className="h-4 w-4" />
              Back to Catalog
            </Link>
          </Button>
        </div>

        <section
          className={`rounded-2xl bg-gradient-to-br ${course.thumbnailGradient} p-6 text-white shadow-sm sm:p-8`}
        >
          <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-center">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="border-white/25 bg-white/15 text-white">
                  {course.category}
                </Badge>
                <Badge className="border-white/25 bg-slate-950/30 text-white">
                  {COURSE_LEVEL_LABEL[course.level]}
                </Badge>
                {course.isCompleted ? (
                  <Badge className="border-emerald-300/40 bg-emerald-500 text-white">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Completed
                  </Badge>
                ) : null}
              </div>

              <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">
                {course.title}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-white/90 sm:text-base">
                {course.description}
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/90">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-xs font-bold text-white">
                    {course.instructor.avatarInitials}
                  </span>
                  <div>
                    <p className="font-medium leading-none">{course.instructor.name}</p>
                    <p className="text-xs text-white/75">{course.instructor.title}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 font-medium">
                  <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
                  {course.rating.toFixed(1)} ({course.reviewCount} reviews)
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  {course.enrolledCount.toLocaleString()} learners
                </span>
              </div>
            </div>

            <Card className="border-white/20 bg-white text-slate-900 shadow-lg">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  {course.isEnrolled ? "Your Course Progress" : "Start Learning Today"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-xs text-slate-600">
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <p className="text-slate-500">Duration</p>
                    <p className="mt-0.5 flex items-center gap-1 font-semibold text-slate-900">
                      <Clock className="h-3.5 w-3.5 text-blue-600" />
                      ~{course.estimatedHours} hours
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <p className="text-slate-500">Curriculum</p>
                    <p className="mt-0.5 flex items-center gap-1 font-semibold text-slate-900">
                      <BookOpen className="h-3.5 w-3.5 text-blue-600" />
                      {course.totalLessons} lessons
                    </p>
                  </div>
                </div>

                {course.isEnrolled ? (
                  <>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600">
                          {course.completedCount} of {course.totalLessons} lessons completed
                        </span>
                        <span className="font-semibold text-blue-700">
                          {course.progressPercent}%
                        </span>
                      </div>
                      <Progress
                        value={course.progressPercent}
                        className="h-2 bg-blue-100 [&>[data-slot=progress-indicator]]:bg-blue-600"
                      />
                    </div>
                    <Button
                      asChild
                      className="w-full bg-blue-600 text-white hover:bg-blue-700"
                    >
                      <Link to={resumeHref}>
                        <Play className="h-4 w-4" />
                        {course.completedCount === 0
                          ? "Start Course"
                          : course.isCompleted
                            ? "Review Course"
                            : "Continue Learning"}
                      </Link>
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    className="w-full bg-blue-600 text-white hover:bg-blue-700"
                    disabled={enrollMutation.isPending}
                    onClick={handleEnrollAndStart}
                  >
                    <GraduationCap className="h-4 w-4" />
                    {enrollMutation.isPending ? "Enrolling..." : "Enroll for Free"}
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        </section>

        <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
          <div className="space-y-8">
            <Card className="py-5">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">What you will learn</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {course.learningOutcomes.map((outcome, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-sm text-foreground/90">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{outcome}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-semibold text-foreground">Course Syllabus</h2>
                  <p className="text-sm text-muted-foreground">
                    {course.modules.length} modules • {course.totalLessons} lessons
                  </p>
                </div>
                {!course.isEnrolled ? (
                  <span className="text-xs text-muted-foreground">
                    Enroll to unlock interactive lessons & progress tracking
                  </span>
                ) : null}
              </div>

              <CourseSyllabusAccordion
                courseId={course.id}
                modules={course.modules}
                completedLessonIds={course.completedLessonIds}
                isEnrolled={course.isEnrolled}
                variant="detail"
              />
            </section>
          </div>

          <aside className="space-y-4">
            <Card className="py-5">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Skills you will gain</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {course.skills.map((skill) => (
                  <Badge key={skill} variant="secondary" className="font-normal">
                    {skill}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          </aside>
        </div>
      </div>
    </MainLayout>
  );
}
