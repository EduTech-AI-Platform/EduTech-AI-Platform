import { CourseCard } from "@/features/coursemanagement/components/online-course/CourseCard";
import { LESSON_TYPE_META } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import { flattenCourseLessons } from "@/features/coursemanagement/api/online-course.api";
import {
  useEnrolledOnlineCoursesQuery,
  useEnrollOnlineCourseMutation,
  useOnlineCoursesQuery,
} from "@/features/coursemanagement/hooks/useOnlineCourses";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Progress } from "@/shared/components/ui/progress";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { formatRoleLabel } from "@/shared/utils/rbac.utils";
import { TraineeCurrentCoursesSection } from "./TraineeCurrentCoursesSection";
import dayjs from "dayjs";
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Compass,
  GraduationCap,
  Play,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

const greetingFor = (hour: number) =>
  hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

export default function StudentLandingPage() {
  const { user, activeRole } = usePermissions();
  const displayName =
    [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email || "Learner";
  const today = dayjs();

  const [learningFilter, setLearningFilter] = useState<"ALL" | "IN_PROGRESS" | "COMPLETED">("ALL");

  const { data: enrolledCourses = [], isLoading: enrolledLoading } =
    useEnrolledOnlineCoursesQuery();
  const { data: allCourses = [], isLoading: catalogLoading } = useOnlineCoursesQuery();
  const enrollMutation = useEnrollOnlineCourseMutation();

  const resumeCourse = useMemo(
    () =>
      enrolledCourses.find((course) => !course.isCompleted) ?? enrolledCourses[0],
    [enrolledCourses],
  );

  const resumeLesson = useMemo(() => {
    if (!resumeCourse) return undefined;
    const lessons = flattenCourseLessons(resumeCourse);
    return (
      lessons.find((lesson) => lesson.id === resumeCourse.nextLessonId) ??
      lessons.find((lesson) => lesson.id === resumeCourse.lastLessonId) ??
      lessons[0]
    );
  }, [resumeCourse]);

  const filteredEnrolled = useMemo(() => {
    if (learningFilter === "IN_PROGRESS") {
      return enrolledCourses.filter((course) => !course.isCompleted);
    }
    if (learningFilter === "COMPLETED") {
      return enrolledCourses.filter((course) => course.isCompleted);
    }
    return enrolledCourses;
  }, [enrolledCourses, learningFilter]);

  const completedCoursesCount = useMemo(
    () => enrolledCourses.filter((course) => course.isCompleted).length,
    [enrolledCourses],
  );

  const explorePreviewCourses = useMemo(() => {
    const unEnrolled = allCourses.filter((course) => !course.isEnrolled);
    return (unEnrolled.length > 0 ? unEnrolled : allCourses).slice(0, 3);
  }, [allCourses]);

  const handleEnroll = async (courseId: string) => {
    try {
      const enrolled = await enrollMutation.mutateAsync(courseId);
      toast.success(`Enrolled in "${enrolled.title}"`);
    } catch {
      toast.error("Could not enroll in this course.");
    }
  };

  const ResumeLessonIcon = resumeLesson
    ? LESSON_TYPE_META[resumeLesson.type].icon
    : Play;

  return (
    <MainLayout pathName={{ student: "My Learning" }}>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-7 pb-12">
        <header className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="mb-1.5 flex items-center gap-2">
              <p className="text-sm text-muted-foreground">
                {today.format("dddd, MMM DD, YYYY")}
              </p>
              <Badge variant="outline" className="text-xs font-normal">
                {formatRoleLabel(activeRole ?? "TRAINEE")}
              </Badge>
            </div>
            <h1 className="break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {greetingFor(today.hour())}, {displayName}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
              Pick up where you left off, explore new online courses, or check your class schedule.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link to="/my-calendar">
                <CalendarDays className="h-4 w-4" />
                <span>My Schedule</span>
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link to="/my-attendance">
                <CalendarCheck className="h-4 w-4" />
                <span>Attendance</span>
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link to="/topic-marks">
                <Award className="h-4 w-4" />
                <span>Grades</span>
              </Link>
            </Button>
          </div>
        </header>

        {enrolledLoading ? (
          <Skeleton className="h-44 rounded-2xl" />
        ) : resumeCourse ? (
          <Card className="overflow-hidden border-blue-200 bg-gradient-to-r from-blue-50 via-white to-indigo-50/70 py-0 shadow-sm">
            <CardContent className="grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-center">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-blue-600 text-white hover:bg-blue-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    Continue Learning
                  </Badge>
                  <span className="text-xs font-medium text-muted-foreground">
                    {resumeCourse.category} • {resumeCourse.completedCount}/{resumeCourse.totalLessons} lessons
                  </span>
                </div>

                <div>
                  <Link
                    to={`/courses/${resumeCourse.id}`}
                    className="text-xl font-bold tracking-tight text-foreground hover:text-blue-700"
                  >
                    {resumeCourse.title}
                  </Link>
                  {resumeLesson ? (
                    <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                      <ResumeLessonIcon className="h-4 w-4 text-blue-600" />
                      <span>
                        Up next:{" "}
                        <strong className="font-medium text-foreground">
                          {resumeLesson.title}
                        </strong>{" "}
                        ({resumeLesson.durationMinutes} min)
                      </span>
                    </p>
                  ) : null}
                </div>

                <div className="max-w-md space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Course progress</span>
                    <span className="font-semibold text-blue-700">
                      {resumeCourse.progressPercent}%
                    </span>
                  </div>
                  <Progress
                    value={resumeCourse.progressPercent}
                    className="h-2 bg-blue-100 [&>[data-slot=progress-indicator]]:bg-blue-600"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row md:flex-col">
                <Button
                  asChild
                  size="lg"
                  className="bg-blue-600 text-white hover:bg-blue-700"
                >
                  <Link
                    to={
                      resumeLesson
                        ? `/courses/${resumeCourse.id}/learn/${resumeLesson.id}`
                        : `/courses/${resumeCourse.id}`
                    }
                  >
                    <Play className="h-4 w-4" />
                    Resume Lesson
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to="/courses">
                    <Compass className="h-4 w-4" />
                    Browse Catalog
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-blue-200 bg-gradient-to-r from-blue-600 to-indigo-700 py-0 text-white">
            <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
              <div className="space-y-1.5">
                <h2 className="text-xl font-bold">Start your learning journey</h2>
                <p className="text-sm text-blue-100">
                  Explore self-paced courses and enroll in your first topic today.
                </p>
              </div>
              <Button asChild variant="secondary">
                <Link to="/courses">
                  Explore Catalog
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="py-4">
            <CardContent className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Enrolled Courses</p>
                <p className="text-xl font-bold text-foreground">
                  {enrolledCourses.length}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card className="py-4">
            <CardContent className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Completed Courses</p>
                <p className="text-xl font-bold text-foreground">
                  {completedCoursesCount}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card className="py-4">
            <CardContent className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Catalog Courses</p>
                <p className="text-xl font-bold text-foreground">{allCourses.length}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="my-learning" className="w-full space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
            <TabsList>
              <TabsTrigger value="my-learning">
                My Learning ({enrolledCourses.length})
              </TabsTrigger>
              <TabsTrigger value="explore">Explore Courses</TabsTrigger>
              <TabsTrigger value="assigned-classes">Assigned Classes</TabsTrigger>
            </TabsList>

            <Button asChild variant="ghost" size="sm" className="text-blue-700">
              <Link to="/courses">
                View full catalog
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          <TabsContent value="my-learning" className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(["ALL", "IN_PROGRESS", "COMPLETED"] as const).map((status) => (
                <Button
                  key={status}
                  type="button"
                  size="sm"
                  variant={learningFilter === status ? "default" : "outline"}
                  className={
                    learningFilter === status
                      ? "bg-blue-600 text-white hover:bg-blue-700"
                      : ""
                  }
                  onClick={() => setLearningFilter(status)}
                >
                  {status === "ALL"
                    ? "All"
                    : status === "IN_PROGRESS"
                      ? "In Progress"
                      : "Completed"}
                </Button>
              ))}
            </div>

            {enrolledLoading ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-88 rounded-xl" />
                ))}
              </div>
            ) : filteredEnrolled.length === 0 ? (
              <Card className="border-dashed py-12 text-center">
                <CardContent className="space-y-3">
                  <p className="text-base font-medium text-foreground">
                    No courses in this view yet
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Browse the catalog to enroll in your next course.
                  </p>
                  <Button asChild size="sm" className="bg-blue-600 text-white hover:bg-blue-700">
                    <Link to="/courses">Explore Courses</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredEnrolled.map((course) => (
                  <CourseCard key={course.id} course={course} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="explore" className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  Recommended for You
                </h2>
                <p className="text-sm text-muted-foreground">
                  Self-paced courses ready for immediate enrollment.
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to="/courses">Browse All ({allCourses.length})</Link>
              </Button>
            </div>

            {catalogLoading ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-88 rounded-xl" />
                ))}
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {explorePreviewCourses.map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    onEnroll={handleEnroll}
                    isEnrolling={
                      enrollMutation.isPending && enrollMutation.variables === course.id
                    }
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="assigned-classes" className="space-y-4">
            <TraineeCurrentCoursesSection />
          </TabsContent>
        </Tabs>

        <div className="flex items-center gap-3 rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground">
          <BookOpen className="h-5 w-5 shrink-0 text-blue-600" />
          <p>
            Need help with class attendance or training schedules? Contact your Instructor or Class Admin.
          </p>
        </div>
      </div>
    </MainLayout>
  );
}
