import type { Dayjs } from "dayjs";
import { CalendarDays, Clock3, MapPin, UserRound } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { StudentScheduleItem } from "../../types/student-schedule.types";
import { classColor, classPalette, layoutSessions, scheduleDate, scheduleNow, sessionTeacher, sessionTime, timedRange } from "../../utils/student-schedule.utils";

interface ViewProps {
  items: StudentScheduleItem[];
  date: Dayjs;
  onSelect: (item: StudentScheduleItem) => void;
}

function SessionCard({ item, onSelect }: { item: StudentScheduleItem; onSelect: ViewProps["onSelect"] }) {
  return <button type="button" onClick={() => onSelect(item)} className={cn("student-event w-full min-w-0 rounded-xl border p-3.5 text-left shadow-2xs transition-all hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", classColor(item.classId))}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="flex min-w-0 items-center gap-1.5 text-[15px] font-bold"><span className={cn("size-2 shrink-0 rounded-full", classPalette(item.classId).dotColor)} /><span className="break-words">{item.activityName}</span></span>
      <span className="flex items-center gap-1 rounded-md border border-current/10 bg-background/80 px-2 py-1 font-mono text-[12.5px] text-muted-foreground"><Clock3 className="size-3 shrink-0" />{sessionTime(item)}</span>
    </div>
    <p className="mt-1 break-words text-[15px] text-muted-foreground">{item.topicTitle} · {item.sessionName}</p>
    <p className="mt-1 text-[12.5px] font-semibold">{item.classCode}</p>
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 border-t border-border/40 pt-2 text-[13.75px] text-muted-foreground">
      <span className="flex min-w-0 items-center gap-1"><UserRound className="size-3 shrink-0 text-primary" /><span className="break-words">{sessionTeacher(item)}</span></span>
      <span className="flex min-w-0 items-center gap-1"><MapPin className="size-3 shrink-0 text-emerald-600" /><span className="break-words">{item.venue || "Room to be confirmed"}</span></span>
    </div>
  </button>;
}

export function StudentScheduleMonth({ items, date, onSelect }: ViewProps) {
  const start = date.startOf("month").startOf("week");
  const count = date.endOf("month").endOf("week").startOf("day").diff(start, "day") + 1;
  return <div className="student-month-view" role="region" aria-label="Monthly calendar. Scroll inside to see all days." tabIndex={0}>
    <div className="student-month-grid">
      <div className="student-month-weekdays">{["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map(day => <div key={day}>{day}</div>)}</div>
      <div className="student-month-days" style={{ gridTemplateRows: `repeat(${count / 7}, minmax(96px, 1fr))` }}>
        {Array.from({ length: count }, (_, index) => start.add(index, "day")).map(day => {
          const inMonth = day.isSame(date, "month");
          const sessions = inMonth ? items.filter(item => item.date === day.format("YYYY-MM-DD")) : [];
          return <div key={day.format("YYYY-MM-DD")} className={cn("student-month-day", !inMonth && "outside-month", day.isSame(date, "day") && "selected-day")}>
            <div className="student-month-date"><span className={cn(day.isSame(scheduleNow(), "day") && "today")}>{day.date() === 1 || day.isSame(start, "day") ? day.format("MMM D") : day.date()}</span></div>
            <div className="student-month-sessions">{sessions.map(item => <button
              key={item.id}
              type="button"
              className="student-month-session"
              onClick={() => onSelect(item)}
              title={`${sessionTime(item)} · ${item.activityName} · ${item.classCode}`}
              aria-label={`${sessionTime(item)}, ${item.activityName}, ${item.classCode}`}
            >
              <span className="student-month-session-time">{timedRange(item) ? item.fromTime?.slice(0, 5) : "TBC"}</span>
              <span className="student-month-session-name">{item.activityName}</span>
            </button>)}</div>
          </div>;
        })}
      </div>
    </div>
  </div>;
}

export function StudentScheduleAgenda({ items, onSelect }: ViewProps) {
  const dates = [...new Set(items.map(item => item.date))].sort();
  return <div className="mx-auto max-w-4xl space-y-6">
    {dates.map(value => {
      const date = scheduleDate(value);
      const sessions = items.filter(item => item.date === value);
      return <section key={value} className="space-y-3" aria-label={date.format("dddd, MMMM D")}>
        <div className="flex items-center gap-3 border-b pb-2">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-[17.5px] font-bold text-primary">{date.date()}</span>
          <div><h3 className="text-[17.5px] font-bold">{date.format("dddd, MMMM D, YYYY")}</h3><p className="text-[13.75px] text-muted-foreground">{sessions.length} {sessions.length === 1 ? "session" : "sessions"}</p></div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:pl-11">{sessions.map(item => <SessionCard key={item.id} item={item} onSelect={onSelect} />)}</div>
      </section>;
    })}
  </div>;
}

export function StudentScheduleDay({ items, date, onSelect }: ViewProps) {
  const sessions = items.filter(item => item.date === date.format("YYYY-MM-DD"));
  return <div className="mx-auto max-w-3xl space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-4"><div><h3 className="text-[20px] font-bold">{date.format("dddd, MMMM D, YYYY")}</h3><p className="mt-0.5 text-[15px] text-muted-foreground">{sessions.length} {sessions.length === 1 ? "session" : "sessions"} scheduled</p></div><span className="rounded-md border px-2 py-1 font-mono text-[15px]">{date.format("dddd").toUpperCase()}</span></div>
    {sessions.length === 0 ? <ScheduleEmpty title="No scheduled sessions on this day" description="Use the navigation arrows to view scheduled days." /> : sessions.map(item => <SessionCard key={item.id} item={item} onSelect={onSelect} />)}
  </div>;
}

export function StudentScheduleWeek({ items, date, onSelect }: ViewProps) {
  const week = date.startOf("isoWeek");
  const dates = Array.from({ length: 7 }, (_, i) => week.add(i, "day"));
  const hourHeight = 80;
  const height = 24 * hourHeight;
  const hours = Array.from({ length: 24 }, (_, hour) => hour);
  const hasUntimed = items.some(item => !timedRange(item));
  return <div className="student-week-view max-w-full rounded-xl border border-border bg-card shadow-xs" role="region" aria-label="Weekly calendar. Scroll horizontally to see all days." tabIndex={0}>
    <div className="min-w-[1250px]">
      <div className="student-week-header grid grid-cols-[80px_repeat(7,minmax(0,1fr))] border-b py-2.5 text-center text-[15px] font-bold"><div className="flex items-center justify-center text-muted-foreground">Time</div>{dates.map(day => <div key={day.date()} className="flex flex-col items-center border-l"><span className="text-[12.5px] uppercase tracking-wider text-muted-foreground">{day.format("ddd")}</span><span className={cn("mt-0.5 flex size-[35px] items-center justify-center rounded-full text-[17.5px] font-bold", day.isSame(scheduleNow(), "day") && "bg-primary text-primary-foreground shadow-xs")}>{day.date()}</span></div>)}</div>
      <div>
        {hasUntimed && <div className="grid grid-cols-[80px_repeat(7,minmax(0,1fr))] border-b bg-muted/20"><span className="p-2 text-[12.5px] text-muted-foreground">Time TBC</span>{dates.map(day => <div key={day.date()} className="space-y-1 border-l p-1">{items.filter(item => item.date === day.format("YYYY-MM-DD") && !timedRange(item)).map(item => <button key={item.id} type="button" onClick={() => onSelect(item)} className={cn("student-event w-full rounded-lg border p-2 text-left text-[13.75px] focus-visible:ring-2 focus-visible:ring-primary", classColor(item.classId))}>{item.activityName}<span className="mt-1 block text-[12.5px] opacity-70">{item.classCode}</span></button>)}</div>)}</div>}
        <div className="grid grid-cols-[80px_repeat(7,minmax(0,1fr))]">
          <div className="relative bg-background" style={{ height }}>{hours.map(hour => <span key={hour} className="absolute right-2 font-mono text-[13.75px] text-muted-foreground" style={{ top: hour * hourHeight + 3 }}>{String(hour).padStart(2, "0")}:00</span>)}</div>
          {dates.map(day => <div key={day.date()} className={cn("relative border-l", day.isoWeekday() >= 6 ? "bg-muted/15" : "bg-background")} style={{ height }}>
            {hours.map(hour => <div key={hour} className="pointer-events-none absolute w-full border-t border-border/40" style={{ top: hour * hourHeight }} />)}
            {layoutSessions(items.filter(item => item.date === day.format("YYYY-MM-DD"))).map(({ item, start, end, lane, lanes }) => <button key={item.id} type="button" onClick={() => onSelect(item)} title={`${sessionTime(item)} · ${item.activityName} · ${item.classCode}`} aria-label={`${sessionTime(item)}, ${item.activityName}, ${item.classCode}`} className={cn("student-event absolute flex flex-col items-start overflow-hidden rounded-xl border px-2 py-1.5 text-left text-[13.75px] shadow-sm transition-all hover:z-10 hover:shadow-md focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", classColor(item.classId))} style={{ top: start * hourHeight / 60 + 1, height: Math.max((end - start) * hourHeight / 60 - 2, 27.5), left: `calc(${lane * 100 / lanes}% + 3px)`, width: `calc(${100 / lanes}% - 6px)` }}>
              <span className="flex w-full items-center gap-1.5 font-bold"><span className={cn("size-2 shrink-0 rounded-full", classPalette(item.classId).dotColor)} /><span className="truncate">{item.activityName}</span></span><span className="mt-1 block w-full truncate text-[12.5px] text-muted-foreground">{item.topicTitle}</span><span className="mt-1 flex w-full items-center gap-1 overflow-hidden whitespace-nowrap font-mono text-[12.5px] text-muted-foreground"><Clock3 className="size-3 shrink-0" />{sessionTime(item)}</span><span className="mt-1 block w-full truncate text-[12.5px] font-medium">{item.classCode}</span><span className="mt-1 block w-full truncate text-[12.5px] text-muted-foreground">{item.venue || "Room TBC"}</span>
            </button>)}
          </div>)}
        </div>
      </div>
    </div>
  </div>;
}

export function ScheduleEmpty({ title, description }: { title: string; description: string }) {
  return <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed px-6 py-12 text-center" role="status"><CalendarDays className="mb-3 size-10 text-muted-foreground/40" /><h3 className="text-[17.5px] font-semibold">{title}</h3><p className="mt-1 max-w-sm text-[15px] leading-relaxed text-muted-foreground">{description}</p></div>;
}
