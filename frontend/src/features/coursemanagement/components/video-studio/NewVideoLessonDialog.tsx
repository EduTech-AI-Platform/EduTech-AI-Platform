import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { onlineCourseKeys, useUpsertLessonMutation, useUpsertModuleMutation } from "../../hooks/useOnlineCourses";
import type { OnlineCourse, StudioCourseSummary } from "../../types/online-course.types";
import { copy, primary } from "./video-studio.copy";

export function NewVideoLessonDialog({ course, onClose, onCreated }: {
  course: OnlineCourse;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [moduleId, setModuleId] = useState(course.modules[0]?.id);
  const [busy, setBusy] = useState(false);
  const module = useUpsertModuleMutation();
  const lesson = useUpsertLessonMutation();
  const client = useQueryClient();

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>{copy.newLesson}</DialogTitle><DialogDescription>{copy.addLesson}</DialogDescription></DialogHeader>
        <form className="space-y-6" onSubmit={async event => {
          event.preventDefault();
          const lessonTitle = title.trim();
          if (!lessonTitle || busy) return;
          setBusy(true);
          try {
            let targetModule = moduleId;
            if (!targetModule) {
              const updated = await module.mutateAsync({ courseId: course.id, input: { title: copy.defaultModule, description: "" } });
              targetModule = updated.modules[0]?.id;
              if (!targetModule) throw new Error(copy.lessonFailed);
              setModuleId(targetModule);
            }
            const result = await lesson.mutateAsync({ courseId: course.id, moduleId: targetModule,
              input: { title: lessonTitle, type: "VIDEO", durationMinutes: 5, summary: lessonTitle } });
            client.setQueryData<StudioCourseSummary[]>(onlineCourseKeys.studioList(), courses =>
              courses?.map(item => item.id === result.course.id ? result.course : item));
            onCreated(result.lesson.id);
            toast.success(copy.lessonCreated);
          } catch {
            toast.error(copy.lessonFailed);
            setBusy(false);
          }
        }}>
          {course.modules.length > 0 && <label className="block space-y-2 text-sm font-medium">
            <span>{copy.module}</span>
            <select value={moduleId ?? ""} onChange={event => setModuleId(event.target.value)}
              className="block h-9 w-full rounded-md border border-slate-200 px-3">
              {course.modules.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </label>}
          <label className="block space-y-2 text-sm font-medium">
            <span>{copy.lessonTitle}</span><Input value={title} onChange={event => setTitle(event.target.value)} required />
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{copy.cancel}</Button>
            <Button type="submit" className={primary} disabled={busy || !title.trim()}>{copy.newLesson}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
