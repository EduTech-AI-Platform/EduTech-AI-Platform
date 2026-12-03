import { LESSON_TYPE_META } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import { LessonEditorDialog } from "@/features/coursemanagement/components/online-course-studio/LessonEditorDialog";
import {
  useDeleteLessonMutation,
  useDeleteModuleMutation,
  useMoveLessonMutation,
  useMoveModuleMutation,
  useUpsertLessonMutation,
  useUpsertModuleMutation,
} from "@/features/coursemanagement/hooks/useOnlineCourses";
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
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface CurriculumBuilderProps {
  courseId: string;
  modules: OnlineModule[];
}

export function CurriculumBuilder({ courseId, modules }: CurriculumBuilderProps) {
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

  const sortedModules = [...modules].sort((a, b) => a.order - b.order);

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
    } catch {
      toast.error("Could not save module.");
    }
  };

  const handleDeleteModule = async (moduleId: string) => {
    try {
      await deleteModuleMutation.mutateAsync({ courseId, moduleId });
      toast.success("Module deleted");
    } catch {
      toast.error("Could not delete module.");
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
    } catch {
      toast.error("Could not save lesson.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Modules & Lessons</h2>
          <p className="text-sm text-muted-foreground">
            Structure modules and author Video, AI Slide Deck, Reading, or Quiz lessons.
          </p>
        </div>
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
              <Card key={mod.id} className="overflow-hidden py-0">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b bg-muted/30 px-5 py-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        Module {modIdx + 1}
                      </Badge>
                      <h3 className="truncate text-base font-semibold text-foreground">
                        {mod.title}
                      </h3>
                    </div>
                    {mod.description ? (
                      <p className="text-sm text-muted-foreground">{mod.description}</p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      disabled={modIdx === 0}
                      aria-label="Move module up"
                      onClick={() =>
                        moveModuleMutation.mutate({
                          courseId,
                          moduleId: mod.id,
                          direction: "UP",
                        })
                      }
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      disabled={modIdx === sortedModules.length - 1}
                      aria-label="Move module down"
                      onClick={() =>
                        moveModuleMutation.mutate({
                          courseId,
                          moduleId: mod.id,
                          direction: "DOWN",
                        })
                      }
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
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
                          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-muted/20"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span className="text-xs font-medium text-muted-foreground">
                              {modIdx + 1}.{lessonIdx + 1}
                            </span>
                            <Icon className="h-4 w-4 shrink-0 text-blue-600" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-foreground">
                                {lesson.title}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                <Badge
                                  variant="outline"
                                  className={cn("text-[10px]", meta.badgeClassName)}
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
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              disabled={lessonIdx === 0}
                              aria-label="Move lesson up"
                              onClick={() =>
                                moveLessonMutation.mutate({
                                  courseId,
                                  moduleId: mod.id,
                                  lessonId: lesson.id,
                                  direction: "UP",
                                })
                              }
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              disabled={lessonIdx === sortedLessons.length - 1}
                              aria-label="Move lesson down"
                              onClick={() =>
                                moveLessonMutation.mutate({
                                  courseId,
                                  moduleId: mod.id,
                                  lessonId: lesson.id,
                                  direction: "DOWN",
                                })
                              }
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => openEditLesson(mod.id, lesson)}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit Lesson
                            </Button>
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              aria-label="Delete lesson"
                              onClick={() =>
                                deleteLessonMutation.mutate({
                                  courseId,
                                  moduleId: mod.id,
                                  lessonId: lesson.id,
                                })
                              }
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
                    className="text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                    onClick={() => openAddLesson(mod.id)}
                  >
                    <Plus className="h-4 w-4" />
                    Add Lesson to Module {modIdx + 1}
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
    </div>
  );
}
