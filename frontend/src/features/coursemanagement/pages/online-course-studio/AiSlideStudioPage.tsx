import { usesMockOnlineCourses } from "@/features/coursemanagement/api/online-course.api";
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
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

export default function AiSlideStudioPage() {
  const slideStudio = useLocation().pathname.replace(/\/$/, "") === "/ai-slide-studio";
  const studioPath = slideStudio ? "/ai-slide-studio" : "/ai-video-studio";
  const studioTitle = slideStudio ? "AI Slide Studio" : "AI Video Studio";
  const { data: courses = [], isLoading, isError } = useStudioCoursesQuery();
  const [searchParams, setSearchParams] = useSearchParams();
  const upsertModuleMutation = useUpsertModuleMutation();
  const upsertLessonMutation = useUpsertLessonMutation();

  const selectedCourseId = searchParams.get("courseId");
  const selectedLessonId = searchParams.get("lessonId");
  const [newLessonOpen, setNewLessonOpen] = useState(false);
  const [newLessonTitle, setNewLessonTitle] = useState("");
  const [newLessonModuleId, setNewLessonModuleId] = useState("");

  const activeCourse = useMemo(() => {
    if (courses.length === 0) return undefined;
    return selectedCourseId === null ? courses[0] : courses.find((c) => c.id === selectedCourseId);
  }, [courses, selectedCourseId]);

  const isAllowedLesson = (lesson: OnlineLesson) =>
    slideStudio
      ? lesson.type === "SLIDE"
      : lesson.type === "VIDEO" || lesson.type === "SLIDE";

  const mediaLessons = useMemo(() => {
    if (!activeCourse) return [];
    return [...activeCourse.modules]
      .sort((a, b) => a.order - b.order)
      .flatMap((mod) =>
        [...mod.lessons]
          .sort((a, b) => a.order - b.order)
          .filter(isAllowedLesson)
          .map((lesson) => ({ module: mod, lesson })),
      );
  }, [activeCourse, slideStudio]);

  const activeEntry = useMemo(() => {
    if (!activeCourse) return undefined;
    if (selectedLessonId === null) {
      return mediaLessons[0];
    }
    const matched = mediaLessons.find(
      (entry) => entry.lesson.id === selectedLessonId,
    );
    if (matched) return matched;
    if (slideStudio) {
      for (const mod of activeCourse.modules) {
        const linked = mod.lessons.find(
          (l) => l.id === selectedLessonId && l.type === "VIDEO",
        );
        if (linked) return { module: mod, lesson: linked };
      }
    }
    return undefined;
  }, [activeCourse, mediaLessons, selectedLessonId, slideStudio]);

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
          type: slideStudio ? "SLIDE" : "VIDEO",
          durationMinutes: 5,
          summary: `Lecture covering ${newLessonTitle.trim()}.`,
        },
      });

      setSearchParams({courseId: activeCourse.id, lessonId: result.lesson.id});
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
    if (!activeCourse || !activeEntry || !usesMockOnlineCourses()) return;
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
    <MainLayout pathName={{ [studioPath.slice(1)]: studioTitle }}>
      <div className="mx-auto flex w-full max-w-[1800px] flex-col gap-6 pb-12">
        <header className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {studioTitle}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {slideStudio ? "Create and edit slides and speaker notes, then download PowerPoint."
                : "Create a narrated video from saved slides or a prompt."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to={{pathname: slideStudio ? "/ai-video-studio" : "/ai-slide-studio", search:
                activeCourse && activeLesson ? new URLSearchParams({courseId: activeCourse.id, lessonId: activeLesson.id}).toString() : ""}}>
                {slideStudio ? "Open Video Studio" : "Open Slide Studio"}
              </Link>
            </Button>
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
        ) : isError || (selectedCourseId !== null && !activeCourse) || (selectedLessonId !== null && (!selectedCourseId || !activeEntry)) ? (
          <div role="alert" className="rounded-lg border p-6">
            <p>Course or lesson unavailable. Check your access or choose another lesson.</p>
            <Button asChild variant="outline" className="mt-3"><Link to={studioPath}>Choose a lesson</Link></Button>
          </div>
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
            <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                <div className="min-w-[200px] flex-1 space-y-1 sm:max-w-[280px]">
                  <Label htmlFor="studio-course-select" className="text-xs text-slate-600">
                    Course
                  </Label>
                  <select
                    id="studio-course-select"
                    value={activeCourse.id}
                    onChange={(event) => setSearchParams({ courseId: event.target.value })}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-sm"
                  >
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-[240px] flex-1 space-y-1 sm:max-w-[420px]">
                  <Label htmlFor="studio-lesson-select" className="text-xs text-slate-600">
                    Lesson ({mediaLessons.length})
                  </Label>
                  <select
                    id="studio-lesson-select"
                    value={activeLesson?.id ?? ""}
                    disabled={mediaLessons.length === 0 && !activeLesson}
                    onChange={(event) =>
                      setSearchParams({
                        courseId: activeCourse.id,
                        lessonId: event.target.value,
                      })
                    }
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-sm"
                  >
                    {mediaLessons.length === 0 && !activeLesson ? (
                      <option value="">
                        {slideStudio
                          ? "No slide lessons yet"
                          : "No video or slide lessons yet"}
                      </option>
                    ) : (
                      <>
                        {activeLesson &&
                        !mediaLessons.some(
                          (entry) => entry.lesson.id === activeLesson.id,
                        ) ? (
                          <option value={activeLesson.id}>
                            {activeLesson.title} [{activeLesson.type}]
                          </option>
                        ) : null}
                        {[...activeCourse.modules]
                          .sort((a, b) => a.order - b.order)
                          .map((module) => {
                            const visibleLessons = [...module.lessons]
                              .sort((a, b) => a.order - b.order)
                              .filter(isAllowedLesson);
                            if (visibleLessons.length === 0) return null;
                            return (
                              <optgroup key={module.id} label={module.title}>
                                {visibleLessons.map((lesson) => (
                                  <option key={lesson.id} value={lesson.id}>
                                    {slideStudio
                                      ? lesson.title
                                      : `${lesson.title} [${lesson.type}]`}
                                  </option>
                                ))}
                              </optgroup>
                            );
                          })}
                      </>
                    )}
                  </select>
                </div>

                <Button type="button" variant="outline" size="sm" onClick={handleOpenNewLesson}>
                  <Plus className="h-4 w-4" />
                  {slideStudio ? "New Slide Lesson" : "New Video Lesson"}
                </Button>
              </div>
              <section aria-label="Lesson media workspace" className="min-w-0 space-y-3">
                <h2 className="text-lg font-semibold">{activeLesson?.title ?? activeCourse.title}</h2>
            {activeLesson ? (
              <AiLessonMediaStudio
                requestedDeckId={searchParams.get("deckId") ?? undefined}
                key={`${studioPath}-${activeCourse.id}-${activeLesson.id}`}
                mode={slideStudio ? "slides" : "video"}
                courseId={activeCourse.id}
                lessonId={activeLesson.id}
                initialTopic={activeLesson.title}
                initialObjectives={
                  activeLesson.summary && activeEntry
                    ? `${activeEntry.module.title}: ${activeLesson.summary}`
                    : undefined
                }
                initialSlides={activeLesson.slides ?? []}
                initialVoiceId={activeLesson.voiceId}
                onApplyToLesson={handleSyncToLesson}
              />
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-12 text-center">
                <p className="text-sm font-medium text-slate-900">
                  {slideStudio
                    ? "This course has no Slide lesson yet"
                    : "This course has no Video or Slide lesson yet"}
                </p>
                <Button
                  type="button"
                  size="sm"
                  className="mt-3 bg-blue-700 text-white hover:bg-blue-800"
                  onClick={handleOpenNewLesson}
                >
                  <Plus className="h-4 w-4" />
                  {slideStudio ? "Create Slide Lesson" : "Create Video Lesson"}
                </Button>
              </div>
            )}
              </section>
            </div>
          </>
        )}

        <Dialog open={newLessonOpen} onOpenChange={setNewLessonOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{slideStudio ? "New Slide Lesson" : "New Video Lesson"}</DialogTitle>
              <DialogDescription>
                Add a lesson to {activeCourse?.title}.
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
