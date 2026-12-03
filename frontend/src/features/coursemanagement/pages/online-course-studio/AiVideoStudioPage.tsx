import { AiLessonMediaStudio } from "@/features/coursemanagement/components/online-course-studio/AiLessonMediaStudio";
import {
  useStudioCoursesQuery,
  useUpsertLessonMutation,
  useUpsertModuleMutation,
} from "@/features/coursemanagement/hooks/useOnlineCourses";
import type { OnlineLesson } from "@/features/coursemanagement/types/online-course.types";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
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
import { Edit3, ExternalLink, Film, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

export default function AiVideoStudioPage() {
  const { data: courses = [], isLoading } = useStudioCoursesQuery();
  const upsertModuleMutation = useUpsertModuleMutation();
  const upsertLessonMutation = useUpsertLessonMutation();

  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [selectedLessonId, setSelectedLessonId] = useState<string>("");
  const [newLessonOpen, setNewLessonOpen] = useState(false);
  const [newLessonTitle, setNewLessonTitle] = useState("");
  const [newLessonModuleId, setNewLessonModuleId] = useState("");

  const activeCourse = useMemo(() => {
    if (courses.length === 0) return undefined;
    return courses.find((c) => c.id === selectedCourseId) ?? courses[0];
  }, [courses, selectedCourseId]);

  const mediaLessons = useMemo(() => {
    if (!activeCourse) return [];
    return [...activeCourse.modules]
      .sort((a, b) => a.order - b.order)
      .flatMap((mod) =>
        [...mod.lessons]
          .sort((a, b) => a.order - b.order)
          .filter((lesson) => lesson.type === "VIDEO" || lesson.type === "SLIDE")
          .map((lesson) => ({ module: mod, lesson })),
      );
  }, [activeCourse]);

  const activeEntry = useMemo(() => {
    if (mediaLessons.length === 0) return undefined;
    return (
      mediaLessons.find((entry) => entry.lesson.id === selectedLessonId) ??
      mediaLessons[0]
    );
  }, [mediaLessons, selectedLessonId]);

  const activeLesson: OnlineLesson | undefined = activeEntry?.lesson;

  const handleOpenNewLesson = () => {
    setNewLessonTitle("");
    setNewLessonModuleId(activeCourse?.modules[0]?.id ?? "");
    setNewLessonOpen(true);
  };

  const handleCreateAiLesson = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeCourse || !newLessonTitle.trim()) return;

    try {
      let targetModuleId = newLessonModuleId || activeCourse.modules[0]?.id;
      if (!targetModuleId) {
        const withModule = await upsertModuleMutation.mutateAsync({
          courseId: activeCourse.id,
          input: {
            title: "Module 1: Lecture Slides & Video",
            description: "Video and slide lectures created in AI Video Studio.",
          },
        });
        targetModuleId = withModule.modules[0]?.id;
      }

      if (!targetModuleId) return;

      const result = await upsertLessonMutation.mutateAsync({
        courseId: activeCourse.id,
        moduleId: targetModuleId,
        input: {
          title: newLessonTitle.trim(),
          type: "VIDEO",
          durationMinutes: 5,
          summary: `Lecture covering ${newLessonTitle.trim()}.`,
        },
      });

      setSelectedLessonId(result.lesson.id);
      setNewLessonOpen(false);
      toast.success(`Created lesson "${result.lesson.title}"`);
    } catch {
      toast.error("Could not create new lesson.");
    }
  };

  const handleSyncToLesson = async (payload: {
    slides: OnlineLesson["slides"];
    transcript: OnlineLesson["transcript"];
    estimatedMinutes: number;
    voiceId: string;
    mediaVersion: number;
  }) => {
    if (!activeCourse || !activeEntry) return;
    try {
      await upsertLessonMutation.mutateAsync({
        courseId: activeCourse.id,
        moduleId: activeEntry.module.id,
        input: {
          ...activeEntry.lesson,
          slides: payload.slides,
          transcript: payload.transcript,
          durationMinutes: payload.estimatedMinutes,
          voiceId: payload.voiceId,
          mediaVersion: payload.mediaVersion,
        },
      });
    } catch {
      toast.error("Could not sync generated media back to the lesson.");
    }
  };

  return (
    <MainLayout pathName={{ "ai-video-studio": "AI Video & Voice Studio" }}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-12">
        <header className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              AI Slide, PPTX & Voice Studio
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Generate downloadable .pptx decks, test AI narration voices, and compose lecture videos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeCourse ? (
              <Button asChild variant="outline" size="sm">
                <Link to={`/manage-courses/${activeCourse.id}`}>
                  <Edit3 className="h-4 w-4" />
                  Course Builder
                </Link>
              </Button>
            ) : null}

            {activeCourse?.published && activeLesson ? (
              <Button asChild size="sm" variant="outline">
                <Link to={`/courses/${activeCourse.id}/learn/${activeLesson.id}`}>
                  <ExternalLink className="h-4 w-4" />
                  Learner View
                </Link>
              </Button>
            ) : null}
          </div>
        </header>

        {isLoading ? (
          <Skeleton className="h-96 rounded-lg" />
        ) : !activeCourse ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-12 text-center">
            <Film className="mx-auto mb-3 h-9 w-9 text-slate-400" />
            <p className="text-sm font-medium text-slate-900">No courses available yet</p>
            <Button asChild size="sm" className="mt-3 bg-blue-700 text-white hover:bg-blue-800">
              <Link to="/manage-courses">Create First Course</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 md:grid-cols-[1fr_1fr_auto] md:items-end">
              <div className="space-y-1">
                <Label htmlFor="studio-course-select" className="text-xs text-slate-600">
                  Course
                </Label>
                <select
                  id="studio-course-select"
                  value={activeCourse.id}
                  onChange={(e) => {
                    setSelectedCourseId(e.target.value);
                    setSelectedLessonId("");
                  }}
                  className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm"
                >
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title} ({course.published ? "Published" : "Draft"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="studio-lesson-select" className="text-xs text-slate-600">
                  Lesson ({mediaLessons.length})
                </Label>
                <select
                  id="studio-lesson-select"
                  value={activeLesson?.id ?? ""}
                  onChange={(e) => setSelectedLessonId(e.target.value)}
                  disabled={mediaLessons.length === 0}
                  className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm"
                >
                  {mediaLessons.length === 0 ? (
                    <option value="">No video or slide lessons yet</option>
                  ) : (
                    mediaLessons.map(({ module, lesson }) => (
                      <option key={lesson.id} value={lesson.id}>
                        [{lesson.type}] {module.title} → {lesson.title}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={handleOpenNewLesson}
              >
                <Plus className="h-4 w-4" />
                New Video Lesson
              </Button>
            </div>

            {activeLesson ? (
              <AiLessonMediaStudio
                key={`${activeCourse.id}-${activeLesson.id}`}
                courseId={activeCourse.id}
                lessonId={activeLesson.id}
                initialTopic={activeLesson.title}
                initialSlides={activeLesson.slides ?? []}
                initialVoiceId={activeLesson.voiceId}
                onApplyToLesson={handleSyncToLesson}
              />
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-12 text-center">
                <p className="text-sm font-medium text-slate-900">
                  This course has no Video or Slide lesson yet
                </p>
                <Button
                  type="button"
                  size="sm"
                  className="mt-3 bg-blue-700 text-white hover:bg-blue-800"
                  onClick={handleOpenNewLesson}
                >
                  <Plus className="h-4 w-4" />
                  Create Video Lesson
                </Button>
              </div>
            )}
          </>
        )}

        <Dialog open={newLessonOpen} onOpenChange={setNewLessonOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>New Video Lesson</DialogTitle>
              <DialogDescription>
                Add a lesson to {activeCourse?.title} and generate its .pptx slides & voice.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateAiLesson} className="space-y-4">
              {activeCourse && activeCourse.modules.length > 0 ? (
                <div className="space-y-1.5">
                  <Label htmlFor="new-ai-lesson-module">Module</Label>
                  <select
                    id="new-ai-lesson-module"
                    value={newLessonModuleId || activeCourse.modules[0].id}
                    onChange={(e) => setNewLessonModuleId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm"
                  >
                    {activeCourse.modules.map((mod) => (
                      <option key={mod.id} value={mod.id}>
                        {mod.title}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="new-ai-lesson-title">Lesson Topic / Title</Label>
                <Input
                  id="new-ai-lesson-title"
                  value={newLessonTitle}
                  onChange={(e) => setNewLessonTitle(e.target.value)}
                  placeholder="e.g., Event Sourcing with Outbox Pattern"
                  required
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setNewLessonOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={upsertLessonMutation.isPending}
                  className="bg-blue-700 text-white hover:bg-blue-800"
                >
                  Create & Open Studio
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
