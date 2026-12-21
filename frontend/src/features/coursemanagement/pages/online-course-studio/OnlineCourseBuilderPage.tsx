import { extractOnlineCourseApiError } from "@/features/coursemanagement/api/online-course.api";
import { CourseMetadataForm } from "@/features/coursemanagement/components/online-course-studio/CourseMetadataForm";
import { CurriculumBuilder } from "@/features/coursemanagement/components/online-course-studio/CurriculumBuilder";
import {
  useCreateCourseVersionMutation,
  useStudioCourseDetailQuery,
  useStudioCourseVersionsQuery,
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
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  GitBranch,
  Globe,
  Sparkles,
  Loader2,
} from "lucide-react";
import { useCallback } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

export default function OnlineCourseBuilderPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const openBatchSlides = searchParams.get("openBatchSlides") === "1";

  const handleAutoOpenHandled = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    next.delete("openBatchSlides");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);
  const { data: course, isLoading, isError } = useStudioCourseDetailQuery(courseId);
  const { data: versions = [] } = useStudioCourseVersionsQuery(courseId);
  const updateCourseMutation = useUpdateCourseMutation();
  const togglePublishMutation = useTogglePublishCourseMutation();
  const createVersionMutation = useCreateCourseVersionMutation();

  const handleSaveMetadata = async (input: CourseUpsertInput) => {
    if (!course) return;
    try {
      await updateCourseMutation.mutateAsync({
        courseId: course.id,
        patch: input,
      });
      toast.success("Course details saved");
    } catch (error) {
      toast.error(extractOnlineCourseApiError(error, "Could not save course details."));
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
          : "Course moved back to Draft / Inactive.",
      );
    } catch (error) {
      toast.error(extractOnlineCourseApiError(error, "Failed to update publish status."));
    }
  };

  const handleCreateNewVersion = async () => {
    if (!course) return;
    try {
      const nextVersion = await createVersionMutation.mutateAsync(course.id);
      toast.success(
        `Created editable draft v${nextVersion.versionNumber ?? ""} — you can now add and edit lessons.`,
      );
      navigate(`/manage-courses/${nextVersion.id}`);
    } catch (error) {
      toast.error(extractOnlineCourseApiError(error, "Could not create a new course version."));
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

  const isLockedVersion =
    course.status === "INACTIVE" ||
    (course.status === "ACTIVE" && course.enrolledCount > 0);
  const existingDraftVersion = versions.find(
    (v) => v.id !== course.id && (v.status === "DRAFT" || (!v.published && v.status !== "INACTIVE")),
  );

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
              <h1 className="truncate text-xl font-semibold text-slate-900 sm:text-2xl">
                {course.title}
              </h1>
              {course.versionNumber ? (
                <Badge variant="outline" className="border-slate-200 bg-slate-50 text-xs font-normal text-slate-500">
                  v{course.versionNumber}
                </Badge>
              ) : null}
              <Badge
                variant={course.published ? "default" : "outline"}
                className={
                  course.status === "INACTIVE"
                    ? "border-slate-200 bg-slate-100 font-normal text-slate-600"
                    : course.published
                      ? "bg-emerald-600 font-medium text-white"
                      : "border-amber-200 bg-amber-50 font-normal text-amber-700"
                }
              >
                {course.status === "INACTIVE" ? (
                  "Inactive (Archived)"
                ) : course.published ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    Published
                  </>
                ) : (
                  "Draft"
                )}
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              {course.moduleCount} modules • {course.lessonCount} lessons •{" "}
              {course.totalMinutes} total minutes
              {course.enrolledCount > 0 ? ` • ${course.enrolledCount} enrolled` : ""}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Button asChild variant="outline" size="sm" className="font-normal text-slate-600">
              <Link to={`/manage-courses/${course.id}/ai-syllabus`}>
                <Sparkles className="h-4 w-4 text-blue-600" />
                AI Syllabus
              </Link>
            </Button>

            {versions.length > 1 ? (
              <select
                aria-label="Switch course version"
                value={course.id}
                onChange={(e) => navigate(`/manage-courses/${e.target.value}`)}
                className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-600"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.versionNumber ?? 1} • {v.status ?? (v.published ? "ACTIVE" : "DRAFT")}
                  </option>
                ))}
              </select>
            ) : null}

            {course.published || course.status === "INACTIVE" ? (
              existingDraftVersion ? (
                <Button asChild size="sm" variant="outline" className="border-blue-300 text-blue-700 hover:bg-blue-50">
                  <Link to={`/manage-courses/${existingDraftVersion.id}`}>
                    <GitBranch className="h-4 w-4" />
                    Open Draft v{existingDraftVersion.versionNumber ?? ""}
                  </Link>
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={createVersionMutation.isPending}
                  onClick={() => void handleCreateNewVersion()}
                >
                  {createVersionMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <GitBranch className="h-4 w-4" />
                  )}
                  New Version
                </Button>
              )
            ) : null}

            {course.published ? (
              <Button asChild variant="outline" size="sm" className="font-normal text-slate-600">
                <Link to={`/courses/${course.id}`}>
                  <ExternalLink className="h-4 w-4" />
                  Preview
                </Link>
              </Button>
            ) : null}

            <Button
              type="button"
              size="sm"
              variant={course.published ? "outline" : "default"}
              className={
                course.published
                  ? "font-normal text-slate-600"
                  : "bg-blue-700 font-medium text-white hover:bg-blue-800"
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
                  Publish
                </>
              )}
            </Button>
          </div>
        </div>

        {isLockedVersion ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50/90 px-4 py-3 text-sm text-amber-950">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="space-y-0.5">
                <p className="font-semibold">
                  Version v{course.versionNumber ?? 1} is locked for direct editing
                </p>
                <p className="text-xs text-amber-900/90">
                  {course.status === "INACTIVE"
                    ? "Archived versions are read-only so learner history and certificates remain intact."
                    : "This published version already has enrolled learners or issued certificates. Create a new Draft version to add, edit, or reorder modules and lessons."}
                </p>
              </div>
            </div>
            {existingDraftVersion ? (
              <Button
                asChild
                size="sm"
                className="bg-amber-700 text-white hover:bg-amber-800"
              >
                <Link to={`/manage-courses/${existingDraftVersion.id}`}>
                  <GitBranch className="h-4 w-4" />
                  Switch to Draft v{existingDraftVersion.versionNumber ?? ""}
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                disabled={createVersionMutation.isPending}
                onClick={() => void handleCreateNewVersion()}
                className="bg-amber-700 text-white hover:bg-amber-800"
              >
                {createVersionMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <GitBranch className="h-4 w-4" />
                )}
                Create New Version (v{(course.versionNumber ?? 1) + 1} Draft)
              </Button>
            )}
          </div>
        ) : null}

        <Tabs defaultValue="curriculum" className="w-full space-y-5">
          <TabsList>
            <TabsTrigger value="curriculum">
              Curriculum ({course.moduleCount} modules)
            </TabsTrigger>
            <TabsTrigger value="details">Course Details</TabsTrigger>
          </TabsList>

          <TabsContent value="curriculum">
            <CurriculumBuilder
              courseId={course.id}
              courseTitle={course.title}
              modules={course.modules}
              autoOpenBatchSlides={openBatchSlides}
              onAutoOpenHandled={handleAutoOpenHandled}
            />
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
