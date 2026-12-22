import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { shouldUseMockMediaAdapter } from "../../api/lesson-media.api";
import { LessonSidebar } from "../../components/video-studio/LessonSidebar";
import { NewVideoLessonDialog } from "../../components/video-studio/NewVideoLessonDialog";
import { StudioHeader } from "../../components/video-studio/StudioHeader";
import { VideoWorkspace } from "../../components/video-studio/VideoWorkspace";
import { copy, linkStyle } from "../../components/video-studio/video-studio.copy";
import { useStudioCoursesQuery, useUpsertLessonMutation } from "../../hooks/useOnlineCourses";
import type { ApplyVideoToLesson } from "../../hooks/useVideoStudio";

const studioPath = "/ai-video-studio";

export default function AiVideoStudioPage() {
  const { data: courses = [], isLoading, isError } = useStudioCoursesQuery();
  const [params, setParams] = useSearchParams();
  const [newLessonOpen, setNewLessonOpen] = useState(false);
  const upsertLesson = useUpsertLessonMutation();
  const courseId = params.get("courseId");
  const lessonId = params.get("lessonId");
  const course = courseId === null ? courses[0] : courses.find(item => item.id === courseId);
  const lessons = [...(course?.modules ?? [])].sort((a, b) => a.order - b.order)
    .flatMap(module => [...module.lessons].sort((a, b) => a.order - b.order));
  const lesson = lessonId === null ? lessons.find(item => item.type === "VIDEO")
    : lessons.find(item => item.id === lessonId && (item.type === "VIDEO" || item.type === "SLIDE"));
  const unavailable = isError || (courseId !== null && !course) || (lessonId !== null && (!courseId || !lesson));
  const selectLesson = (id: string) => {
    if (course) setParams({ courseId: course.id, lessonId: id });
  };

  const applyToLesson: ApplyVideoToLesson = async payload => {
    if (!course || !lesson || !shouldUseMockMediaAdapter()) return;
    try {
      await upsertLesson.mutateAsync({
        courseId: course.id,
        moduleId: lesson.moduleId,
        input: {
          ...lesson, slides: payload.slides, transcript: payload.transcript,
          durationMinutes: payload.estimatedMinutes, voiceId: payload.voiceId, mediaVersion: payload.mediaVersion,
          videoUrl: payload.videoUrl ?? lesson.videoUrl,
        },
      });
    } catch {
      toast.error(copy.syncFailed);
    }
  };

  return (
    <MainLayout pathName={{ [studioPath.slice(1)]: copy.studio }}>
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 pb-12">
        <StudioHeader courses={courses} course={course} lessonId={lesson?.id} onCourseChange={id => {
          setNewLessonOpen(false);
          setParams({ courseId: id });
        }} />
        {isLoading ? <Skeleton className="h-96 rounded-lg" /> : unavailable ? (
          <div role="alert" className="space-y-3 rounded-lg border border-slate-200 p-6">
            <p>{copy.courseUnavailable}</p>
            <Link to={studioPath} className={linkStyle}>{copy.chooseLesson}</Link>
          </div>
        ) : !course ? (
          <div className="space-y-3 rounded-lg border border-dashed border-slate-200 p-6 text-center">
            <p>{copy.noCourses}</p>
            <Button asChild variant="outline"><Link to="/manage-courses">{copy.createCourse}</Link></Button>
          </div>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[240px_minmax(0,1fr)]">
            <LessonSidebar key={course.id} courseId={course.id} modules={course.modules} selectedId={lesson?.id}
              onSelect={selectLesson} onAdd={() => setNewLessonOpen(true)} />
            {lesson ? <VideoWorkspace key={`${course.id}-${lesson.id}`} courseId={course.id} courseTitle={course.title} lesson={lesson}
              published={course.published} requestedDeckId={params.get("deckId") ?? undefined} onApplyToLesson={applyToLesson} />
              : <div className="mx-auto w-full max-w-[960px] rounded-lg border border-dashed border-slate-200 p-6 text-sm text-slate-600">
                {copy.noLessons}
              </div>}
          </div>
        )}
        {newLessonOpen && course && <NewVideoLessonDialog key={course.id} course={course}
          onClose={() => setNewLessonOpen(false)} onCreated={id => { selectLesson(id); setNewLessonOpen(false); }} />}
      </div>
    </MainLayout>
  );
}
