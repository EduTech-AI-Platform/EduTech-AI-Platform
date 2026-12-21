import { extractOnlineCourseApiError } from "@/features/coursemanagement/api/online-course.api";
import { LESSON_TYPE_META } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import { BatchSlideGeneratorDialog } from "@/features/coursemanagement/components/online-course-studio/BatchSlideGeneratorDialog";
import { LessonEditorDialog } from "@/features/coursemanagement/components/online-course-studio/LessonEditorDialog";
import {
  useCourseSlideJobsQuery,
  useDeleteLessonMutation,
  useDeleteModuleMutation,
  useMoveLessonMutation,
  useMoveModuleMutation,
  useUpsertLessonMutation,
  useUpsertModuleMutation,
} from "@/features/coursemanagement/hooks/useOnlineCourses";
import type { LessonMediaJob } from "@/features/coursemanagement/types/lesson-media.types";
import type {
  LessonUpsertInput,
  OnlineLesson,
  OnlineModule,
} from "@/features/coursemanagement/types/online-course.types";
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
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/lib/utils";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Edit3,
  ExternalLink,
  Loader2,
  Plus,
  Presentation,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

interface CurriculumBuilderProps {
  courseId: string;
  courseTitle?: string;
  modules: OnlineModule[];
  autoOpenBatchSlides?: boolean;
  onAutoOpenHandled?: () => void;
}

export function CurriculumBuilder({
  courseId,
  courseTitle,
  modules,
  autoOpenBatchSlides,
  onAutoOpenHandled,
}: CurriculumBuilderProps) {
  const upsertModuleMutation = useUpsertModuleMutation();
  const deleteModuleMutation = useDeleteModuleMutation();
  const moveModuleMutation = useMoveModuleMutation();
  const upsertLessonMutation = useUpsertLessonMutation();
  const deleteLessonMutation = useDeleteLessonMutation();
  const moveLessonMutation = useMoveLessonMutation();

  const [moduleDialogOpen, setModuleDialogOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<OnlineModule | null>(null);
  const [moduleTitle, setModuleTitle] = useState("");
  const [moduleDescription, setModuleDescription] = useState("");

  const [lessonDialogOpen, setLessonDialogOpen] = useState(false);
  const [targetModuleId, setTargetModuleId] = useState<string>("");
  const [editingLesson, setEditingLesson] = useState<OnlineLesson | null>(null);
  const [batchDialogOpen, setBatchDialogOpen] = useState(false);

  const sortedModules = [...modules].sort((a, b) => a.order - b.order);

  const slideLessonIds = useMemo(
    () =>
      modules.flatMap((mod) =>
        mod.lessons
          .filter((lesson) => lesson.type === "SLIDE")
          .map((lesson) => lesson.id),
      ),
    [modules],
  );

  const { data: courseSlideJobs = [] } = useCourseSlideJobsQuery(
    courseId,
    slideLessonIds,
    slideLessonIds.length > 0,
  );

  const jobsByLessonId = useMemo(() => {
    const map: Record<string, LessonMediaJob> = {};
    for (const job of courseSlideJobs) {
      map[job.lessonId] = job;
    }
    return map;
  }, [courseSlideJobs]);

  const activeSlideJobsCount = courseSlideJobs.filter(
    (job) => job.status === "QUEUED" || job.status === "RUNNING",
  ).length;

  useEffect(() => {
    if (autoOpenBatchSlides && slideLessonIds.length > 0) {
      setBatchDialogOpen(true);
      onAutoOpenHandled?.();
    }
  }, [autoOpenBatchSlides, slideLessonIds.length, onAutoOpenHandled]);

  const openCreateModule = () => {
    setEditingModule(null);
    setModuleTitle("");
    setModuleDescription("");
    setModuleDialogOpen(true);
  };

  const openEditModule = (mod: OnlineModule) => {
    setEditingModule(mod);
    setModuleTitle(mod.title);
    setModuleDescription(mod.description);
    setModuleDialogOpen(true);
  };

  const handleSaveModule = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!moduleTitle.trim()) return;
    try {
      await upsertModuleMutation.mutateAsync({
        courseId,
        input: {
          id: editingModule?.id,
          title: moduleTitle,
          description: moduleDescription,
        },
      });
      toast.success(editingModule ? "Module updated" : "Module added");
      setModuleDialogOpen(false);
    } catch (error) {
      toast.error(extractOnlineCourseApiError(error, "Could not save module."));
    }
  };

  const handleDeleteModule = async (moduleId: string) => {
    try {
      await deleteModuleMutation.mutateAsync({ courseId, moduleId });
      toast.success("Module deleted");
    } catch (error) {
      toast.error(extractOnlineCourseApiError(error, "Could not delete module."));
    }
  };

  const handleMoveModule = async (moduleId: string, direction: "UP" | "DOWN") => {
    try {
      await moveModuleMutation.mutateAsync({ courseId, moduleId, direction });
    } catch (error) {
      toast.error(extractOnlineCourseApiError(error, "Could not reorder module."));
    }
  };

  const handleMoveLesson = async (
    moduleId: string,
    lessonId: string,
    direction: "UP" | "DOWN",
  ) => {
    try {
      await moveLessonMutation.mutateAsync({ courseId, moduleId, lessonId, direction });
    } catch (error) {
      toast.error(extractOnlineCourseApiError(error, "Could not reorder lesson."));
    }
  };

  const handleDeleteLesson = async (moduleId: string, lessonId: string) => {
    try {
      await deleteLessonMutation.mutateAsync({ courseId, moduleId, lessonId });
      toast.success("Lesson deleted");
    } catch (error) {
      toast.error(extractOnlineCourseApiError(error, "Could not delete lesson."));
    }
  };

  const openAddLesson = (moduleId: string) => {
    setTargetModuleId(moduleId);
    setEditingLesson(null);
    setLessonDialogOpen(true);
  };

  const openEditLesson = (moduleId: string, lesson: OnlineLesson) => {
    setTargetModuleId(moduleId);
    setEditingLesson(lesson);
    setLessonDialogOpen(true);
  };

  const handleSaveLesson = async (input: LessonUpsertInput) => {
    if (!targetModuleId) return;
    try {
      await upsertLessonMutation.mutateAsync({
        courseId,
        moduleId: targetModuleId,
        input,
      });
      toast.success(input.id ? "Lesson updated" : "Lesson added");
      setLessonDialogOpen(false);
    } catch (error) {
      toast.error(extractOnlineCourseApiError(error, "Could not save lesson."));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Modules & Lessons</h2>
          <p className="text-sm text-slate-500">
            Structure modules and author Video, AI Slide Deck, Reading, or Quiz lessons.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={slideLessonIds.length === 0}
            onClick={() => setBatchDialogOpen(true)}
            title={
              slideLessonIds.length === 0
                ? "Add at least one SLIDE lesson to batch generate slides"
                : "Generate AI slides for multiple SLIDE lessons at once"
            }
          >
            {activeSlideJobsCount > 0 ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
                Generating {activeSlideJobsCount}/{slideLessonIds.length}
              </>
            ) : (
              <>
                <Presentation className="h-4 w-4 text-blue-600" />
                Batch Slides ({slideLessonIds.length})
              </>
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            className="bg-blue-700 text-white hover:bg-blue-800"
            onClick={openCreateModule}
          >
            <Plus className="h-4 w-4" />
            Add Module
          </Button>
        </div>
      </div>

      {sortedModules.length === 0 ? (
        <Card className="border-dashed py-12 text-center">
          <CardContent className="space-y-3">
            <BookOpen className="mx-auto h-9 w-9 text-muted-foreground" />
            <p className="font-medium text-foreground">No modules created yet</p>
            <p className="text-sm text-muted-foreground">
              Add your first module to start organizing lessons.
            </p>
            <Button
              type="button"
              size="sm"
              className="bg-blue-700 text-white hover:bg-blue-800"
              onClick={openCreateModule}
            >
              <Plus className="h-4 w-4" />
              Create First Module
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {sortedModules.map((mod, modIdx) => {
            const sortedLessons = [...mod.lessons].sort((a, b) => a.order - b.order);

            return (
              <Card
                key={mod.id}
                className="overflow-hidden border-slate-300 border-l-4 border-l-blue-600 bg-white py-0 shadow-sm ring-1 ring-slate-200/70"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-blue-50/40 px-5 py-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2.5">
                      <Badge
                        variant="outline"
                        className="border-blue-300 bg-blue-100/80 text-xs font-medium text-blue-800"
                      >
                        Module {modIdx + 1}
                      </Badge>
                      <h3 className="truncate text-base font-medium text-slate-700">
                        {mod.title}
                      </h3>
                    </div>
                    {mod.description ? (
                      <p className="text-sm text-slate-500">{mod.description}</p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      disabled={modIdx === 0}
                      aria-label="Move module up"
                      onClick={() => void handleMoveModule(mod.id, "UP")}
                    >
                      <ArrowUp className="h-4 w-4 text-slate-500" />
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      disabled={modIdx === sortedModules.length - 1}
                      aria-label="Move module down"
                      onClick={() => void handleMoveModule(mod.id, "DOWN")}
                    >
                      <ArrowDown className="h-4 w-4 text-slate-500" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="border-slate-300 bg-white font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                      onClick={() => openEditModule(mod)}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Delete module"
                      onClick={() => handleDeleteModule(mod.id)}
                    >
                      <Trash2 className="h-4 w-4 text-rose-600" />
                    </Button>
                  </div>
                </div>

                <div className="divide-y">
                  {sortedLessons.length === 0 ? (
                    <div className="px-5 py-5 text-center text-sm text-muted-foreground">
                      No lessons in this module yet.
                    </div>
                  ) : (
                    sortedLessons.map((lesson, lessonIdx) => {
                      const meta = LESSON_TYPE_META[lesson.type];
                      const Icon = meta.icon;

                      return (
                        <div
                          key={lesson.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span className="text-xs text-slate-400">
                              {modIdx + 1}.{lessonIdx + 1}
                            </span>
                            <Icon className="h-4 w-4 shrink-0 text-blue-600" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-normal text-slate-600">
                                {lesson.title}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                <Badge
                                  variant="outline"
                                  className={cn("text-[10px] font-normal", meta.badgeClassName)}
                                >
                                  {meta.label}
                                </Badge>
                                <span>{lesson.durationMinutes} min</span>
                                {lesson.slides?.length ? (
                                  <span>• {lesson.slides.length} slides</span>
                                ) : null}
                                {lesson.quizMeta?.questions?.length ? (
                                  <span>• {lesson.quizMeta.questions.length} questions</span>
                                ) : null}
                                {lesson.type === "SLIDE" && jobsByLessonId[lesson.id] ? (
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      "text-[10px]",
                                      jobsByLessonId[lesson.id].status === "SUCCEEDED"
                                        ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                        : jobsByLessonId[lesson.id].status === "FAILED"
                                          ? "border-rose-300 bg-rose-50 text-rose-700"
                                          : "border-blue-300 bg-blue-50 text-blue-700",
                                    )}
                                  >
                                    {jobsByLessonId[lesson.id].status === "SUCCEEDED"
                                      ? `${jobsByLessonId[lesson.id].slideDeck?.length ?? 0} AI slides`
                                      : jobsByLessonId[lesson.id].status === "FAILED"
                                        ? "Slide Failed"
                                        : jobsByLessonId[lesson.id].status === "QUEUED"
                                          ? "Queued"
                                          : `Generating ${jobsByLessonId[lesson.id].progressPercent ?? 0}%`}
                                  </Badge>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            {lesson.type === "SLIDE" ? (
                              <Button asChild type="button" size="sm" variant="outline">
                                <Link
                                  to={`/ai-slide-studio?courseId=${courseId}&lessonId=${lesson.id}`}
                                >
                                  <ExternalLink className="h-3.5 w-3.5 text-blue-700" />
                                  Slide Studio
                                </Link>
                              </Button>
                            ) : null}
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              disabled={lessonIdx === 0}
                              aria-label="Move lesson up"
                              onClick={() => void handleMoveLesson(mod.id, lesson.id, "UP")}
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              disabled={lessonIdx === sortedLessons.length - 1}
                              aria-label="Move lesson down"
                              onClick={() => void handleMoveLesson(mod.id, lesson.id, "DOWN")}
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              aria-label={`Edit Lesson ${lesson.title}`}
                              className="border-blue-300 bg-blue-50 font-light text-blue-700 hover:border-blue-400 hover:bg-blue-100 hover:text-blue-800"
                              onClick={() => openEditLesson(mod.id, lesson)}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              aria-label="Delete lesson"
                              onClick={() => void handleDeleteLesson(mod.id, lesson.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="border-t bg-muted/10 px-5 py-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Add Lesson to Module ${modIdx + 1}`}
                    className="font-normal text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                    onClick={() => openAddLesson(mod.id)}
                  >
                    <Plus className="h-4 w-4" />
                    Add Lesson
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={moduleDialogOpen} onOpenChange={setModuleDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingModule ? "Edit Module" : "Add Module"}</DialogTitle>
            <DialogDescription>
              Group related lessons into a logical week or learning milestone.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveModule} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="module-title">Module Title</Label>
              <Input
                id="module-title"
                value={moduleTitle}
                onChange={(e) => setModuleTitle(e.target.value)}
                placeholder="e.g., Module 1: Event-Driven Foundations"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="module-description">Description</Label>
              <Textarea
                id="module-description"
                rows={3}
                value={moduleDescription}
                onChange={(e) => setModuleDescription(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModuleDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={upsertModuleMutation.isPending}
                className="bg-blue-700 text-white hover:bg-blue-800"
              >
                {editingModule ? "Save Module" : "Create Module"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <LessonEditorDialog
        open={lessonDialogOpen}
        onOpenChange={setLessonDialogOpen}
        courseId={courseId}
        lesson={editingLesson}
        isSaving={upsertLessonMutation.isPending}
        onSave={handleSaveLesson}
      />

      <BatchSlideGeneratorDialog
        open={batchDialogOpen}
        onOpenChange={setBatchDialogOpen}
        courseId={courseId}
        courseTitle={courseTitle}
        modules={modules}
        jobsByLessonId={jobsByLessonId}
      />
    </div>
  );
}
