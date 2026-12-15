import { extractOnlineCourseApiError } from "@/features/coursemanagement/api/online-course.api";
import { COURSE_LEVEL_LABEL } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import { CategorySelect } from "@/features/coursemanagement/components/online-course-studio/CategorySelect";
import { COURSE_GRADIENT_PRESETS } from "@/features/coursemanagement/components/online-course-studio/course-studio-constants";
import {
  useCourseCategoryOptions,
  useCreateCourseMutation,
  useDeleteCourseMutation,
  useStudioCoursesQuery,
  useTogglePublishCourseMutation,
} from "@/features/coursemanagement/hooks/useOnlineCourses";
import type { CourseLevel } from "@/features/coursemanagement/types/online-course.types";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Switch } from "@/shared/components/ui/switch";
import { Textarea } from "@/shared/components/ui/textarea";
import { usePermissions } from "@/shared/hooks/usePermissions";
import {
  Edit3,
  ExternalLink,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";

export default function OnlineCourseStudioListPage() {
  const navigate = useNavigate();
  const { user } = usePermissions();
  const { data: courses = [], isLoading } = useStudioCoursesQuery();
  const createMutation = useCreateCourseMutation();
  const togglePublishMutation = useTogglePublishCourseMutation();
  const deleteMutation = useDeleteCourseMutation();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PUBLISHED" | "DRAFT">("ALL");
  const [createOpen, setCreateOpen] = useState(false);

  const defaultInstructorName =
    [user.firstName, user.lastName].filter(Boolean).join(" ") || "Course Author";
  const categoryOptions = useCourseCategoryOptions();
  const [newTitle, setNewTitle] = useState("");
  const [newSubtitle, setNewSubtitle] = useState("");
  const [newCategory, setNewCategory] = useState(
    () => categoryOptions[0] ?? "Backend & Cloud",
  );
  const [newLevel, setNewLevel] = useState<CourseLevel>("INTERMEDIATE");
  const [newHours, setNewHours] = useState("6");

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((course) => {
      if (statusFilter === "PUBLISHED" && !course.published) return false;
      if (statusFilter === "DRAFT" && course.published) return false;
      if (q) {
        const haystack = [
          course.title,
          course.subtitle,
          course.category,
          course.instructor.name,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [courses, search, statusFilter]);

  const publishedCount = useMemo(
    () => courses.filter((course) => course.published).length,
    [courses],
  );
  const draftCount = courses.length - publishedCount;

  const handleCreateCourse = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const created = await createMutation.mutateAsync({
        title: newTitle,
        subtitle:
          newSubtitle ||
          "Structured self-paced course with modules, slides, readings, and quizzes.",
        description:
          newSubtitle ||
          "Structured self-paced course designed for enterprise learners.",
        category: newCategory,
        level: newLevel,
        estimatedHours: Number(newHours) || 6,
        instructorName: defaultInstructorName,
        instructorTitle: "Senior Instructor",
        thumbnailGradient: COURSE_GRADIENT_PRESETS[0].value,
        skills: [newCategory],
        learningOutcomes: [
          "Master core architectural concepts and hands-on patterns.",
        ],
        published: false,
      });
      toast.success(`Created draft course "${created.title}"`);
      setCreateOpen(false);
      setNewTitle("");
      setNewSubtitle("");
      navigate(`/manage-courses/${created.id}`);
    } catch (error) {
      toast.error(extractOnlineCourseApiError(error, "Could not create course."));
    }
  };

  const handleTogglePublish = async (courseId: string, nextState: boolean) => {
    try {
      await togglePublishMutation.mutateAsync({ courseId, published: nextState });
      toast.success(
        nextState
          ? "Course published — now visible to learners"
          : "Course unpublished — moved to Draft / Inactive",
      );
    } catch (error) {
      toast.error(extractOnlineCourseApiError(error, "Could not update publish status."));
    }
  };

  const handleDelete = async (courseId: string, title: string) => {
    try {
      await deleteMutation.mutateAsync(courseId);
      toast.success(`Deleted "${title}"`);
    } catch (error) {
      toast.error(extractOnlineCourseApiError(error, "Could not delete course."));
    }
  };

  return (
    <MainLayout pathName={{ "manage-courses": "Online Course Studio" }}>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 pb-12">
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Online Course Studio
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {courses.length} courses ({publishedCount} published, {draftCount} drafts) — manage curriculum, .pptx decks, and learner visibility.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button asChild variant="outline">
              <Link to="/manage-courses/ai-syllabus">
                <Sparkles className="h-4 w-4 text-blue-700" />
                AI Generate Course
              </Link>
            </Button>

            <Button
              type="button"
              className="bg-blue-700 text-white hover:bg-blue-800"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="h-4 w-4" />
              Create Course
            </Button>
          </div>
        </header>

        <section className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search studio courses by title, category, or instructor..."
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["ALL", "PUBLISHED", "DRAFT"] as const).map((status) => (
              <Button
                key={status}
                type="button"
                size="sm"
                variant={statusFilter === status ? "default" : "outline"}
                className={
                  statusFilter === status
                    ? "bg-blue-700 text-white hover:bg-blue-800"
                    : ""
                }
                onClick={() => setStatusFilter(status)}
              >
                {status === "ALL"
                  ? "All"
                  : status === "PUBLISHED"
                    ? "Published"
                    : "Drafts"}
              </Button>
            ))}
          </div>
        </section>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="h-28 rounded-xl" />
            ))}
          </div>
        ) : filteredCourses.length === 0 ? (
          <Card className="border-dashed py-14 text-center">
            <CardContent className="space-y-3">
              <Layers className="mx-auto h-9 w-9 text-muted-foreground" />
              <p className="font-semibold text-foreground">No courses match this filter</p>
              <Button
                type="button"
                size="sm"
                className="bg-blue-700 text-white hover:bg-blue-800"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="h-4 w-4" />
                Create Course
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredCourses.map((course) => (
              <Card key={course.id} className="rounded-lg border-slate-200 py-4 transition-colors hover:border-slate-300">
                <CardContent className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-4">
                    <div
                      className={`flex h-14 w-20 shrink-0 items-end rounded-md ${course.thumbnailGradient.startsWith("from-") ? "bg-slate-800" : course.thumbnailGradient} p-2 text-[10px] font-semibold text-white`}
                    >
                      {COURSE_LEVEL_LABEL[course.level]}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/manage-courses/${course.id}`}
                          className="truncate text-base font-semibold text-foreground hover:text-blue-700"
                        >
                          {course.title}
                        </Link>
                        {course.versionNumber ? (
                          <Badge variant="outline" className="border-slate-300 bg-slate-50 font-mono text-[11px] text-slate-700">
                            v{course.versionNumber}
                          </Badge>
                        ) : null}
                        <Badge
                          variant={course.published ? "default" : "outline"}
                          className={
                            course.status === "INACTIVE"
                              ? "border-slate-300 bg-slate-100 text-slate-700"
                              : course.published
                                ? "bg-emerald-600 text-white"
                                : "border-amber-300 bg-amber-50 text-amber-800"
                          }
                        >
                          {course.status === "INACTIVE"
                            ? "Inactive"
                            : course.published
                              ? "Published"
                              : "Draft"}
                        </Badge>
                      </div>
                      <p className="line-clamp-1 text-sm text-muted-foreground">
                        {course.subtitle}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span>{course.category}</span>
                        <span>•</span>
                        <span>
                          {course.moduleCount} modules • {course.lessonCount} lessons
                        </span>
                        <span>•</span>
                        <span>{course.instructor.name}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 self-end lg:self-center">
                    <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5">
                      <span className="text-xs font-medium text-muted-foreground">
                        {course.published ? "Visible to learners" : "Hidden (Draft)"}
                      </span>
                      <Switch
                        checked={course.published}
                        aria-label={`Publish ${course.title}`}
                        onCheckedChange={(checked) =>
                          handleTogglePublish(course.id, checked)
                        }
                      />
                    </div>

                    <Button asChild size="sm" variant="outline">
                      <Link to={`/manage-courses/${course.id}`}>
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit Curriculum
                      </Link>
                    </Button>

                    {course.published ? (
                      <Button asChild size="sm" variant="ghost">
                        <Link to={`/courses/${course.id}`}>
                          <ExternalLink className="h-3.5 w-3.5" />
                          Learner View
                        </Link>
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Delete ${course.title}`}
                      onClick={() => handleDelete(course.id, course.title)}
                    >
                      <Trash2 className="h-4 w-4 text-rose-600" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Create New Online Course</DialogTitle>
              <DialogDescription>
                Start with a Draft course, then build modules, lessons, and AI-generated slides.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreateCourse} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="new-course-title">Course Title</Label>
                <Input
                  id="new-course-title"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Distributed Systems with Spring Cloud"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-course-subtitle">Subtitle</Label>
                <Textarea
                  id="new-course-subtitle"
                  rows={2}
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  placeholder="Concise pitch shown on catalog cards..."
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="new-course-category">Category</Label>
                  <CategorySelect
                    id="new-course-category"
                    value={newCategory}
                    options={categoryOptions}
                    onChange={setNewCategory}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="new-course-level">Level</Label>
                  <select
                    id="new-course-level"
                    value={newLevel}
                    onChange={(e) => setNewLevel(e.target.value as CourseLevel)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                  >
                    <option value="BEGINNER">Beginner</option>
                    <option value="INTERMEDIATE">Intermediate</option>
                    <option value="ADVANCED">Advanced</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="new-course-hours">Hours</Label>
                  <Input
                    id="new-course-hours"
                    type="number"
                    min={1}
                    max={200}
                    value={newHours}
                    onChange={(e) => setNewHours(e.target.value)}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="bg-blue-700 text-white hover:bg-blue-800"
                >
                  {createMutation.isPending ? "Creating..." : "Create Draft & Open Builder"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
