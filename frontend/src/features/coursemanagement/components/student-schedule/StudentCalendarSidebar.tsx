import { useId, useState } from "react";
import type { Dayjs } from "dayjs";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { StudentScheduleClass, StudentScheduleItem } from "../../types/student-schedule.types";
import { scheduleDate, scheduleNow, sessionTime } from "../../utils/student-schedule.utils";

interface Props {
  date: Dayjs;
  classes: StudentScheduleClass[];
  classId?: number;
  nextSession: StudentScheduleItem | null;
  onDateChange: (date: string) => void;
  onClassChange: (id?: number) => void;
  onNextSession: () => void;
}

export function StudentCalendarSidebar({ date, classes, classId, nextSession, onDateChange, onClassChange, onNextSession }: Props) {
  const classesListId = useId();
  const [calendarsOpen, setCalendarsOpen] = useState(true);
  const anchorDate = date.format("YYYY-MM-DD");
  const [miniNavigation, setMiniNavigation] = useState({ anchorDate, offset: 0 });
  const monthOffset = miniNavigation.anchorDate === anchorDate ? miniNavigation.offset : 0;
  const month = date.startOf("month").add(monthOffset, "month");
  const start = month.startOf("week");
  const days = month.endOf("month").endOf("week").startOf("day").diff(start, "day") + 1;

  return <aside className="student-calendar-sidebar" aria-label="Calendar sidebar">
    <h1>Calendar</h1>
    <div className="student-sidebar-scroll">
      <section className="student-mini-calendar" aria-label="Choose a calendar date">
        <div className="student-mini-heading">
          <h2>{month.format("MMMM YYYY")}</h2>
          <div>
            <button type="button" className="student-calendar-icon-button" aria-label="Previous mini calendar month" onClick={() => setMiniNavigation({ anchorDate, offset: monthOffset - 1 })}><ChevronLeft size={16} /></button>
            <button type="button" className="student-calendar-icon-button" aria-label="Next mini calendar month" onClick={() => setMiniNavigation({ anchorDate, offset: monthOffset + 1 })}><ChevronRight size={16} /></button>
          </div>
        </div>
        <div className="student-mini-weekdays" aria-hidden="true">{["S", "M", "T", "W", "T", "F", "S"].map((day, index) => <span key={index}>{day}</span>)}</div>
        <div className="student-mini-days">
          {Array.from({ length: days }, (_, index) => start.add(index, "day")).map(day => <button
            key={day.format("YYYY-MM-DD")}
            type="button"
            aria-label={`Go to ${day.format("dddd, MMMM D, YYYY")}`}
            aria-pressed={day.isSame(date, "day")}
            aria-current={day.isSame(scheduleNow(), "day") ? "date" : undefined}
            className={cn(!day.isSame(month, "month") && "outside-month", day.isSame(date, "day") && "selected", day.isSame(scheduleNow(), "day") && "today")}
            onClick={() => { setMiniNavigation({ anchorDate, offset: 0 }); onDateChange(day.format("YYYY-MM-DD")); }}
          >{day.date()}</button>)}
        </div>
      </section>

      <section className="student-calendar-class-list" aria-label="Filter by class">
        <h2><button type="button" className="student-calendar-class-toggle" aria-expanded={calendarsOpen} aria-controls={classesListId} onClick={() => setCalendarsOpen(value => !value)}><ChevronDown size={16} className={cn(!calendarsOpen && "-rotate-90")} /><CalendarDays size={18} />My calendars</button></h2>
        <div id={classesListId} hidden={!calendarsOpen}>
        <button type="button" className="student-calendar-class" aria-pressed={classId === undefined} onClick={() => onClassChange()}>
          <span className={cn("student-class-check", classId === undefined && "checked")}>{classId === undefined && <Check size={13} />}</span>
          <span>All my classes</span>
        </button>
        {classes.map(item => <button key={item.id} type="button" className="student-calendar-class" aria-pressed={classId === item.id} title={`${item.code} · ${item.name}${!item.published ? " · Not published" : ""}`} onClick={() => onClassChange(classId === item.id ? undefined : item.id)}>
          <span className={cn("student-class-check", classId === item.id && "checked")}>{classId === item.id && <Check size={13} />}</span>
          <span>{item.code}</span>
          {!item.published && <span className="student-unpublished-dot" aria-label="Not published" />}
        </button>)}
        {classes.length === 0 && <p className="student-sidebar-note">Classes linked to your account will appear here.</p>}
        </div>
      </section>

      {nextSession && <button type="button" className="student-calendar-up-next" onClick={onNextSession}>
        <span className="student-sidebar-label">Up next</span>
        <strong>{nextSession.activityName}</strong>
        <span>{scheduleDate(nextSession.date).format("ddd, MMM D")}</span>
        <span className="student-next-time"><Clock3 size={14} />{sessionTime(nextSession)}</span>
        <span>{nextSession.classCode}</span>
      </button>}
    </div>
    <div className="student-sidebar-footer"><span>Vietnam time (GMT+7)</span><p>Only published schedules are shown.</p></div>
  </aside>;
}
