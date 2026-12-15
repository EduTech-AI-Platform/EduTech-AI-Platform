import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/shared/components/ui/dialog";
import { cn } from "@/shared/lib/utils";
import { ChevronDown, LoaderCircle, Plus } from "lucide-react";
import { useState } from "react";
import { useLessonMediaJobQuery } from "../../hooks/useOnlineCourses";
import type { OnlineLesson, OnlineModule } from "../../types/online-course.types";
import { isVideoJob } from "../../utils/video-studio-view";
import { copy, linkStyle } from "./video-studio.copy";

function LessonStatus({ courseId, lesson }: { courseId: string; lesson: OnlineLesson }) {
  const { data: job } = useLessonMediaJobQuery(courseId, lesson.id);
  const pending = isVideoJob(job) && (job?.status === "QUEUED" || job?.status === "RUNNING");
  const review = isVideoJob(job) && job?.status === "AWAITING_REVIEW";
  const ready = (isVideoJob(job) && job?.status === "SUCCEEDED") || Boolean(lesson.videoUrl);
  const text = pending ? copy.generating : review ? copy.reviewStatus : ready ? copy.hasVideo : copy.noVideo;
  return (
    <span className="mt-1 shrink-0" title={text}>
      <span className="sr-only">{text}</span>
      {pending ? <LoaderCircle aria-hidden className="size-3 animate-spin text-amber-700 motion-reduce:animate-none" />
        : <span aria-hidden className={cn("block size-2.5 rounded-full border",
          review ? "border-amber-600 bg-amber-500" : ready ? "border-emerald-600 bg-emerald-600" : "border-slate-400")} />}
    </span>
  );
}

export function LessonSidebar({ courseId, modules, selectedId, onSelect, onAdd }: {
  courseId: string;
  modules: OnlineModule[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
}) {
  const [open, setOpen] = useState(false);
  const groups = [...modules].sort((a, b) => a.order - b.order).map(module => ({
    ...module, lessons: module.lessons.filter(lesson => lesson.type === "VIDEO").sort((a, b) => a.order - b.order),
  })).filter(module => module.lessons.length);

  const list = (
    <nav aria-label={copy.lessons} className="space-y-6">
      {groups.map(group => <div key={group.id} className="space-y-2">
        <h3 className="px-2 text-xs font-medium text-slate-500">{group.title}</h3>
        <ul className="space-y-1">
          {group.lessons.map(lesson => <li key={lesson.id}>
            <button type="button" aria-current={selectedId === lesson.id ? "page" : undefined}
              onClick={() => { onSelect(lesson.id); setOpen(false); }}
              className="flex w-full items-start justify-between gap-3 rounded-md px-2 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 aria-[current=page]:bg-blue-50 aria-[current=page]:font-semibold aria-[current=page]:text-blue-800">
              <span className="min-w-0 break-words">{lesson.title}</span>
              <LessonStatus courseId={courseId} lesson={lesson} />
            </button>
          </li>)}
        </ul>
      </div>)}
      {groups.length === 0 && <p className="text-sm text-slate-500">{copy.noLessons}</p>}
      <button type="button" onClick={() => { setOpen(false); onAdd(); }} className={cn(linkStyle, "inline-flex items-center gap-2 px-2")}>
        <Plus className="size-4" aria-hidden />{copy.newLesson}
      </button>
    </nav>
  );
  return (
    <>
      {!open && <aside className="hidden self-start rounded-lg border border-slate-200 p-4 xl:sticky xl:top-20 xl:block xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto">
        <h2 className="mb-4 px-2 text-sm font-medium text-slate-700">{copy.lessons}</h2>
        {list}
      </aside>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" className="justify-self-start xl:hidden">{copy.lessons}<ChevronDown aria-hidden /></Button>
        </DialogTrigger>
        <DialogContent aria-describedby={undefined} className="max-h-[85vh] overflow-y-auto sm:max-w-sm">
          <DialogTitle>{copy.lessons}</DialogTitle>
          {list}
        </DialogContent>
      </Dialog>
    </>
  );
}
