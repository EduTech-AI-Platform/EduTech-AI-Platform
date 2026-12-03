import { CourseMetadataForm } from "@/features/coursemanagement/components/online-course-studio/CourseMetadataForm";
import { CurriculumBuilder } from "@/features/coursemanagement/components/online-course-studio/CurriculumBuilder";
import {
  useStudioCourseDetailQuery,
  useTogglePublishCourseMutation,
  useUpdateCourseMutation,
} from "@/features/coursemanagement/hooks/useOnlineCourses";
import type { CourseUpsertInput } from "@/features/coursemanagement/types/online-course.types";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  Globe,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";

export default function OnlineCourseBuilderPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { data: course, isLoading, isError } = useStudioCourseDetailQuery(courseId);
  const updateCourseMutation = useUpdateCourseMutation();
  const togglePublishMutation = useTogglePublishCourseMutation();

  const handleSaveMetadata = async (input: CourseUpsertInput) => {
    if (!course) return;
    try {
      await updateCourseMutation.mutateAsync({
        courseId: course.id,
        patch: input,
      });
      toast.success("Course details saved");
    } catch {
      toast.error("Could not save course details.");
    }
  };

  const handleTogglePublish = async () => {
    if (!course) return;
    const nextPublished = !course.published;
    try {
      await togglePublishMutation.mutateAsync({
        courseId: course.id,
        published: nextPublished,
      });
      toast.success(
        nextPublished
          ? "Course is now live in the Learner Catalog!"
          : "Course moved back to Draft.",
      );
    } catch {
      toast.error("Failed to update publish status.");
    }
  };

  if (isLoading) {
    return (
      <MainLayout pathName={{ "manage-courses": "Online Course Studio" }}>
        <div className="mx-auto w-full max-w-6xl space-y-6">
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-96 rounded-lg" />
        </div>
      </MainLayout>
    );
  }

  if (isError || !course) {
    return (
      <MainLayout pathName={{ "manage-courses": "Online Course Studio" }}>
        <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-lg border bg-card p-10 text-center">
          <h1 className="text-xl font-semibold">Course not found</h1>
          <Button asChild className="mt-4 bg-blue-700 text-white hover:bg-blue-800">
            <Link to="/manage-courses">Back to Course Studio</Link>
          </Button>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout
      pathName={{
        "manage-courses": "Online Course Studio",
        [course.id]: course.title,
      }}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-12">
        <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="-ml-2 h-7 text-muted-foreground"
            >
              <Link to="/manage-courses">
                <ArrowLeft className="h-4 w-4" />
                All Courses
              </Link>
            </Button>

            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="truncate text-xl font-bold text-foreground sm:text-2xl">
                {course.title}
              </h1>
              <Badge
                variant={course.published ? "default" : "outline"}
                className={
                  course.published
                    ? "bg-emerald-600 text-white"
                    : "border-amber-300 bg-amber-50 text-amber-800"
                }
              >
                {course.published ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    Published
                  </>
                ) : (
                  "Draft"
                )}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {course.moduleCount} modules • {course.lessonCount} lessons •{" "}
              {course.totalMinutes} total minutes
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {course.published ? (
              <Button asChild variant="outline" size="sm">
                <Link to={`/courses/${course.id}`}>
                  <ExternalLink className="h-4 w-4" />
                  Preview as Learner
                </Link>
              </Button>
            ) : null}

            <Button
              type="button"
              size="sm"
              variant={course.published ? "outline" : "default"}
              className={
                course.published
                  ? ""
                  : "bg-blue-700 text-white hover:bg-blue-800"
              }
              disabled={togglePublishMutation.isPending}
              onClick={handleTogglePublish}
            >
              {course.published ? (
                <>
                  <EyeOff className="h-4 w-4" />
                  Unpublish
                </>
              ) : (
                <>
                  <Globe className="h-4 w-4" />
                  Publish Course
                </>
              )}
            </Button>
          </div>
        </div>

        <Tabs defaultValue="curriculum" className="w-full space-y-5">
          <TabsList>
            <TabsTrigger value="curriculum">
              Curriculum ({course.moduleCount} modules)
            </TabsTrigger>
            <TabsTrigger value="details">Course Details</TabsTrigger>
          </TabsList>

          <TabsContent value="curriculum">
            <CurriculumBuilder courseId={course.id} modules={course.modules} />
          </TabsContent>

          <TabsContent value="details">
            <CourseMetadataForm
              key={course.id}
              course={course}
              isSaving={updateCourseMutation.isPending}
              onSave={handleSaveMetadata}
            />
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
