import { useIsMobile } from "@/shared/hooks/useMobile";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/shared/components/ui/sheet";
import { Badge } from "@/shared/components/ui/badge";
import type { StudentScheduleItem } from "../../types/student-schedule.types";
import { sessionDateLabel, sessionTime } from "../../utils/student-schedule.utils";

export function StudentSessionDetail({ item, onClose, restoreFocus }: { item: StudentScheduleItem | null; onClose: () => void; restoreFocus: () => void }) {
  const mobile = useIsMobile();
  const content = item && <div className="space-y-5 p-1"><Badge variant="secondary" className="text-[15px]">{item.classCode}</Badge><dl className="space-y-4 text-[17.5px]">
    {[
      ["Class", `${item.classCode} · ${item.className}`], ["Topic", item.topicTitle], ["Session", item.sessionName],
      ["Date", sessionDateLabel(item.date)], ["Time", `${sessionTime(item)} (GMT+7)`],
      ["Room / location", item.venue || "Room to be confirmed"], ["Session instructor", item.picName || "Instructor to be confirmed"],
      ["Topic instructors", item.trainerNames.join(", ") || "Instructor to be confirmed"], ["Training format", item.trainingFormatName || "Format to be confirmed"],
    ].map(([label, value]) => <div key={label} className="grid gap-1 border-b pb-3 last:border-0 sm:grid-cols-[175px_1fr]"><dt className="text-muted-foreground">{label}</dt><dd className="break-words font-medium whitespace-pre-wrap">{value}</dd></div>)}
  </dl></div>;
  const restore = (event: Event) => { event.preventDefault(); restoreFocus(); };
  if (mobile) return <Sheet open={!!item} onOpenChange={open => { if (!open) onClose(); }}><SheetContent side="bottom" onCloseAutoFocus={restore} className="student-calendar-detail max-h-[90dvh] overflow-y-auto rounded-t-2xl"><SheetHeader><SheetTitle className="pr-8 text-[20px]">{item?.activityName}</SheetTitle><SheetDescription className="text-[17.5px]">Session details · Vietnam time</SheetDescription></SheetHeader><div className="px-4 pb-6">{content}</div></SheetContent></Sheet>;
  return <Dialog open={!!item} onOpenChange={open => { if (!open) onClose(); }}><DialogContent onCloseAutoFocus={restore} className="student-calendar-detail max-h-[85dvh] overflow-y-auto p-6 sm:max-w-[45rem]"><DialogHeader><DialogTitle className="pr-8 text-[22.5px]">{item?.activityName}</DialogTitle><DialogDescription className="text-[17.5px]">Session details · Vietnam time</DialogDescription></DialogHeader>{content}</DialogContent></Dialog>;
}
