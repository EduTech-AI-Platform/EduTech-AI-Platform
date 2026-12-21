import { useState, useMemo } from "react";
import dayjs, { Dayjs } from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  User,
  Users,
  CalendarDays,
  List,
  Sparkles,
  BookOpen,
  FileText,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/shared/components/ui/dialog";
import type {
  CalendarDetailResponse,
  CalendarBlockResponse,
  ScheduledActivityResponse,
} from "../../types/calendar.types";

import { COLOR_PALETTES, type ColorSet } from "../../utils/calendar-colors";

dayjs.extend(isoWeek);

interface Props {
  calendarDetail: CalendarDetailResponse;
  initialDate?: string;
}

export interface FlattenedEvent {
  id: string;
  dayId?: number;
  blockId?: number;
  blockTitle: string;
  blockType: "TOPIC" | "EVENT";
  sequenceNo: number;
  slotPatternName?: string;
  dayNo: number;
  sessionName: string;
  date: string; // YYYY-MM-DD
  dayOfWeek?: string;
  fromTime: string;
  toTime: string;
  trainerNames: string[];
  mentorNames: string[];
  prerequisiteBlockTitle?: string;
  venue?: string;
  colorSet: ColorSet;
  activities: ScheduledActivityResponse[];
}

type CalendarViewMode = "month" | "week" | "day" | "agenda";

export function GoogleCalendarView({ calendarDetail, initialDate }: Props) {
  // Flatten events from detail
  const { allEvents, blockOptions, firstEventDate } = useMemo(() => {
    const events: FlattenedEvent[] = [];
    const blockMap = new Map<number, string>();
    let earliest = calendarDetail.actualLearningStartDate || calendarDetail.startDate;

    (calendarDetail.calendarBlocks || []).forEach((block: CalendarBlockResponse, bIdx: number) => {
      const colorSet = COLOR_PALETTES[bIdx % COLOR_PALETTES.length];
      if (block.id) blockMap.set(block.id, block.title);

      const trainerNames = (block.trainers || []).map((t) => t.fullName);
      const mentorNames = (block.mentors || []).map((m) => m.fullName);

      (block.calendarDays || []).forEach((day) => {
        if (!day.date) return;

        if (!earliest || day.date < earliest) {
          earliest = day.date;
        }

        const activities = day.scheduledActivities || [];
        const firstAct = activities[0];
        const lastAct = activities[activities.length - 1];

        const fromTime = firstAct?.fromTime?.slice(0, 5) || "08:00";
        const toTime = lastAct?.toTime?.slice(0, 5) || "17:00";
        const venue =
          firstAct?.trainingRoomName ||
          (firstAct?.venue && firstAct.venue !== "Main Hall" ? firstAct.venue : undefined) ||
          activities.find((a) => a.trainingRoomName || (a.venue && a.venue !== "Main Hall"))?.trainingRoomName ||
          activities.find((a) => a.venue && a.venue !== "Main Hall")?.venue ||
          undefined;

        events.push({
          id: `${block.id || bIdx}_${day.id || day.dayNo}`,
          dayId: day.id,
          blockId: block.id,
          blockTitle: block.title,
          blockType: block.blockType,
          sequenceNo: block.sequenceNo,
          slotPatternName: block.slotPatternName,
          dayNo: day.dayNo,
          sessionName: day.name,
          date: day.date,
          dayOfWeek: day.dayOfWeek,
          fromTime,
          toTime,
          trainerNames,
          mentorNames,
          prerequisiteBlockTitle: block.prerequisiteBlockTitle,
          venue,
          colorSet,
          activities,
        });
      });
    });

    events.sort((a, b) => a.date.localeCompare(b.date));

    return {
      allEvents: events,
      blockOptions: Array.from(blockMap.entries()).map(([id, title]) => ({ id, title })),
      firstEventDate: earliest || dayjs().format("YYYY-MM-DD"),
    };
  }, [calendarDetail]);

  // Current calendar view state
  const [currentDate, setCurrentDate] = useState<Dayjs>(() => {
    if (initialDate && dayjs(initialDate).isValid()) return dayjs(initialDate);
    if (firstEventDate && dayjs(firstEventDate).isValid()) return dayjs(firstEventDate);
    return dayjs();
  });

  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [selectedBlockFilter, setSelectedBlockFilter] = useState<string>("ALL");
  const [activeModalEvent, setActiveModalEvent] = useState<FlattenedEvent | null>(null);

  // Filter events
  const filteredEvents = useMemo(() => {
    if (selectedBlockFilter === "ALL") return allEvents;
    return allEvents.filter((e) => String(e.blockId) === selectedBlockFilter);
  }, [allEvents, selectedBlockFilter]);

  // Navigation handlers
  const handlePrev = () => {
    if (viewMode === "month") setCurrentDate((d) => d.subtract(1, "month"));
    else if (viewMode === "week") setCurrentDate((d) => d.subtract(1, "week"));
    else if (viewMode === "day") setCurrentDate((d) => d.subtract(1, "day"));
  };

  const handleNext = () => {
    if (viewMode === "month") setCurrentDate((d) => d.add(1, "month"));
    else if (viewMode === "week") setCurrentDate((d) => d.add(1, "week"));
    else if (viewMode === "day") setCurrentDate((d) => d.add(1, "day"));
  };

  const handleJumpToClassStart = () => {
    if (firstEventDate && dayjs(firstEventDate).isValid()) {
      setCurrentDate(dayjs(firstEventDate));
    } else {
      setCurrentDate(dayjs());
    }
  };

  const handleJumpToToday = () => {
    setCurrentDate(dayjs());
  };

  return (
    <div className="flex flex-col h-full w-full bg-background rounded-2xl border border-border shadow-xs overflow-hidden">
      {/* Google / Teams Style Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 border-b bg-card/80 backdrop-blur-sm">
        {/* Left: Date controls */}
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-lg border bg-background p-0.5 shadow-2xs">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-3 text-xs font-semibold"
              onClick={handleJumpToClassStart}
              title="Jump to schedule start date"
            >
              Class Start
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-3 text-xs font-semibold border-l"
              onClick={handleJumpToToday}
            >
              Today
            </Button>
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-full"
              onClick={handlePrev}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-full"
              onClick={handleNext}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <span>
              {viewMode === "day"
                ? currentDate.format("dddd, MMMM D, YYYY")
                : currentDate.format("MMMM YYYY")}
            </span>
          </h2>
        </div>

        {/* Right: Controls & View switcher */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Topic Filter */}
          {blockOptions.length > 1 && (
            <select
              value={selectedBlockFilter}
              onChange={(e) => setSelectedBlockFilter(e.target.value)}
              className="h-8 px-2.5 text-xs rounded-lg border bg-background font-medium focus:ring-1 focus:ring-primary focus:outline-none"
            >
              <option value="ALL">All Modules ({allEvents.length} sessions)</option>
              {blockOptions.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.title}
                </option>
              ))}
            </select>
          )}

          {/* Mode Switcher Buttons */}
          <div className="flex items-center rounded-lg border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                viewMode === "month"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setViewMode("week")}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                viewMode === "week"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Week
            </button>
            <button
              type="button"
              onClick={() => setViewMode("day")}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                viewMode === "day"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Day
            </button>
            <button
              type="button"
              onClick={() => setViewMode("agenda")}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                viewMode === "agenda"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Agenda
            </button>
          </div>
        </div>
      </div>

      {/* Main View Area */}
      <div className="flex-1 overflow-auto p-4">
        {viewMode === "month" && (
          <MonthGridView
            currentDate={currentDate}
            events={filteredEvents}
            onSelectEvent={setActiveModalEvent}
          />
        )}

        {viewMode === "week" && (
          <WeekGridView
            currentDate={currentDate}
            events={filteredEvents}
            onSelectEvent={setActiveModalEvent}
          />
        )}

        {viewMode === "day" && (
          <DayGridView
            currentDate={currentDate}
            events={filteredEvents}
            onSelectEvent={setActiveModalEvent}
          />
        )}

        {viewMode === "agenda" && (
          <AgendaView events={filteredEvents} onSelectEvent={setActiveModalEvent} />
        )}
      </div>

      {/* Footer: Topics Legend */}
      <div className="p-3 border-t bg-muted/20 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-muted-foreground flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5" />
            Modules Legend:
          </span>
          {calendarDetail.calendarBlocks?.map((b, idx) => {
            const color = COLOR_PALETTES[idx % COLOR_PALETTES.length];
            return (
              <div key={b.id || idx} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${color.dotColor}`} />
                <span className="text-foreground font-medium truncate max-w-[200px]" title={b.title}>
                  {b.title}
                </span>
              </div>
            );
          })}
        </div>

        <div className="text-muted-foreground">
          Total: <strong className="text-foreground">{allEvents.length}</strong> learning sessions
        </div>
      </div>

      {/* Event Details Quick Dialog (Google Calendar style) */}
      <EventDetailModal
        event={activeModalEvent}
        open={Boolean(activeModalEvent)}
        onClose={() => setActiveModalEvent(null)}
      />
    </div>
  );
}

// =========================================================================
// 1. MONTH GRID VIEW (Google Calendar Standard 7x5 / 7x6)
// =========================================================================

function MonthGridView({
  currentDate,
  events,
  onSelectEvent,
}: {
  currentDate: Dayjs;
  events: FlattenedEvent[];
  onSelectEvent: (e: FlattenedEvent) => void;
}) {
  const startOfMonth = currentDate.startOf("month");
  const endOfMonth = currentDate.endOf("month");

  // ISO Week starts on Monday (isoWeekday: 1 = Mon, 7 = Sun)
  const startDate = startOfMonth.startOf("isoWeek");
  const endDate = endOfMonth.endOf("isoWeek");

  // Build grid days
  const calendarDays: Dayjs[] = [];
  let day = startDate;
  while (day.isBefore(endDate) || day.isSame(endDate, "day")) {
    calendarDays.push(day);
    day = day.add(1, "day");
  }

  // Group events by date string "YYYY-MM-DD"
  const eventsByDate = useMemo(() => {
    const map = new Map<string, FlattenedEvent[]>();
    events.forEach((e) => {
      const arr = map.get(e.date) || [];
      arr.push(e);
      map.set(e.date, arr);
    });
    return map;
  }, [events]);

  const weekHeaders = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

  return (
    <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
      {/* Week Header */}
      <div className="grid grid-cols-7 border-b bg-muted/40 text-center py-2 text-xs font-bold text-muted-foreground tracking-wider">
        {weekHeaders.map((h, i) => (
          <div key={h} className={i >= 5 ? "text-muted-foreground/60" : ""}>
            {h}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 auto-rows-[minmax(110px,1fr)] divide-x divide-y divide-border bg-muted/10">
        {calendarDays.map((d) => {
          const dateStr = d.format("YYYY-MM-DD");
          const dayEvents = eventsByDate.get(dateStr) || [];
          const isCurrentMonth = d.month() === currentDate.month();
          const isToday = d.isSame(dayjs(), "day");
          const isWeekend = d.isoWeekday() >= 6;

          return (
            <div
              key={dateStr}
              className={`p-1.5 flex flex-col transition-colors min-h-[110px] ${
                !isCurrentMonth
                  ? "bg-muted/30 text-muted-foreground/40 opacity-70"
                  : isWeekend
                  ? "bg-muted/10"
                  : "bg-background"
              }`}
            >
              {/* Day Number */}
              <div className="flex items-center justify-between mb-1">
                <span
                  className={`text-xs font-semibold flex items-center justify-center h-6 w-6 rounded-full ${
                    isToday
                      ? "bg-primary text-primary-foreground shadow-xs font-bold"
                      : isCurrentMonth
                      ? "text-foreground"
                      : "text-muted-foreground/50"
                  }`}
                >
                  {d.date()}
                </span>
                {dayEvents.length > 0 && (
                  <span className="text-[10px] text-muted-foreground font-mono font-medium">
                    {dayEvents.length} session{dayEvents.length > 1 ? "s" : ""}
                  </span>
                )}
              </div>

              {/* Event Chips */}
              <div className="space-y-1 flex-1 overflow-y-auto max-h-[130px] pr-0.5">
                {dayEvents.map((evt) => (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => onSelectEvent(evt)}
                    className={`w-full text-left p-1.5 rounded-lg border text-xs transition-all hover:scale-[1.02] shadow-2xs group flex flex-col gap-0.5 ${evt.colorSet.pillBg} ${evt.colorSet.pillBorder}`}
                  >
                    <div className="flex items-center gap-1.5 font-bold truncate">
                      <span className={`h-2 w-2 rounded-full shrink-0 ${evt.colorSet.dotColor}`} />
                      <span className={`truncate text-[11px] ${evt.colorSet.pillText}`}>
                        {evt.sessionName}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-muted-foreground pl-3.5">
                      <span className="font-mono">{evt.fromTime}</span>
                      <span className="truncate max-w-[90px] font-medium opacity-80">
                        {evt.blockTitle.split("]")[0] + "]"}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// =========================================================================
// 2. WEEK GRID VIEW (Microsoft Teams / Google Calendar Weekly View)
// =========================================================================

function WeekGridView({
  currentDate,
  events,
  onSelectEvent,
}: {
  currentDate: Dayjs;
  events: FlattenedEvent[];
  onSelectEvent: (e: FlattenedEvent) => void;
}) {
  const startOfWeek = currentDate.startOf("isoWeek");
  const weekDays = Array.from({ length: 7 }, (_, i) => startOfWeek.add(i, "day"));

  const eventsByDate = useMemo(() => {
    const map = new Map<string, FlattenedEvent[]>();
    events.forEach((e) => {
      const arr = map.get(e.date) || [];
      arr.push(e);
      map.set(e.date, arr);
    });
    return map;
  }, [events]);

  const timeSlots = [
    "08:00",
    "09:00",
    "10:00",
    "11:00",
    "12:00",
    "13:00",
    "14:00",
    "15:00",
    "16:00",
    "17:00",
  ];

  return (
    <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden flex flex-col">
      {/* Day columns header */}
      <div className="grid grid-cols-8 border-b bg-muted/40 py-2.5 text-center text-xs font-bold divide-x divide-border">
        <div className="text-muted-foreground w-16">Time</div>
        {weekDays.map((d) => {
          const isToday = d.isSame(dayjs(), "day");
          return (
            <div key={d.toString()} className="flex flex-col items-center">
              <span className="text-muted-foreground uppercase text-[10px] tracking-wider">
                {d.format("ddd")}
              </span>
              <span
                className={`mt-0.5 text-sm font-bold flex h-7 w-7 items-center justify-center rounded-full ${
                  isToday ? "bg-primary text-primary-foreground font-extrabold shadow-xs" : "text-foreground"
                }`}
              >
                {d.date()}
              </span>
            </div>
          );
        })}
      </div>

      {/* Week Table body */}
      <div className="grid grid-cols-8 divide-x divide-border overflow-y-auto max-h-[580px]">
        {/* Time axis */}
        <div className="divide-y divide-border/60 text-[11px] font-mono text-muted-foreground w-16 text-center">
          {timeSlots.map((time) => (
            <div key={time} className="h-16 flex items-start justify-center pt-1">
              {time}
            </div>
          ))}
        </div>

        {/* 7 Days Columns */}
        {weekDays.map((d) => {
          const dateStr = d.format("YYYY-MM-DD");
          const dayEvents = eventsByDate.get(dateStr) || [];
          const isWeekend = d.isoWeekday() >= 6;

          return (
            <div
              key={dateStr}
              className={`relative divide-y divide-border/40 ${isWeekend ? "bg-muted/15" : "bg-background"}`}
            >
              {timeSlots.map((slot) => (
                <div key={slot} className="h-16 border-b border-border/30 hover:bg-muted/10 transition-colors" />
              ))}

              {/* Event Cards overlay */}
              <div className="absolute inset-x-1.5 top-2 space-y-2">
                {dayEvents.map((evt) => (
                  <div
                    key={evt.id}
                    onClick={() => onSelectEvent(evt)}
                    className={`p-2.5 rounded-xl border shadow-sm cursor-pointer transition-all hover:scale-[1.02] hover:shadow-md ${evt.colorSet.pillBg} ${evt.colorSet.pillBorder}`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={`h-2.5 w-2.5 rounded-full ${evt.colorSet.dotColor}`} />
                      <h4 className={`font-bold text-xs truncate ${evt.colorSet.pillText}`}>
                        {evt.sessionName}
                      </h4>
                    </div>

                    <p className="text-[11px] text-muted-foreground font-medium mt-1 truncate">
                      {evt.blockTitle}
                    </p>

                    <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground font-mono">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {evt.fromTime} - {evt.toTime}
                      </span>
                      {evt.venue && (
                        <span className="flex items-center gap-0.5 truncate max-w-[80px]">
                          <MapPin className="h-2.5 w-2.5" />
                          {evt.venue}
                        </span>
                      )}
                    </div>

                    {evt.trainerNames.length > 0 && (
                      <div className="mt-1.5 pt-1.5 border-t border-border/40 flex items-center gap-1 text-[10px] text-muted-foreground">
                        <User className="h-3 w-3 text-primary" />
                        <span className="truncate">{evt.trainerNames.join(", ")}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// =========================================================================
// 3. DAY VIEW (Expanded Hour by Hour Schedule)
// =========================================================================

function DayGridView({
  currentDate,
  events,
  onSelectEvent,
}: {
  currentDate: Dayjs;
  events: FlattenedEvent[];
  onSelectEvent: (e: FlattenedEvent) => void;
}) {
  const dateStr = currentDate.format("YYYY-MM-DD");
  const dayEvents = events.filter((e) => e.date === dateStr);

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="p-4 rounded-xl border bg-card flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-foreground">
            {currentDate.format("dddd, MMMM D, YYYY")}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {dayEvents.length} session{dayEvents.length > 1 ? "s" : ""} scheduled
          </p>
        </div>
        <Badge variant="outline" className="font-mono text-xs">
          {currentDate.format("dddd").toUpperCase()}
        </Badge>
      </div>

      {dayEvents.length === 0 ? (
        <div className="p-16 text-center rounded-xl border border-dashed text-muted-foreground">
          <CalendarDays className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
          <p className="font-semibold text-sm">No scheduled sessions on this day.</p>
          <p className="text-xs mt-1">Use the navigation arrows to view scheduled days.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {dayEvents.map((evt) => (
            <div
              key={evt.id}
              onClick={() => onSelectEvent(evt)}
              className={`p-5 rounded-2xl border shadow-sm transition-all hover:shadow-md cursor-pointer ${evt.colorSet.pillBg} ${evt.colorSet.pillBorder}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className={`h-3 w-3 rounded-full ${evt.colorSet.dotColor}`} />
                  <h4 className={`text-base font-bold ${evt.colorSet.pillText}`}>
                    {evt.sessionName}
                  </h4>
                  <Badge variant="secondary" className="text-xs">
                    Day {evt.dayNo}
                  </Badge>
                </div>

                <div className="flex items-center gap-2 text-xs font-mono font-semibold bg-background/80 px-2.5 py-1 rounded-md border">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  <span>
                    {evt.fromTime} - {evt.toTime}
                  </span>
                </div>
              </div>

              <p className="font-semibold text-sm text-foreground/80 mt-2">
                Module: {evt.blockTitle}
              </p>

              <div className="mt-4 pt-3 border-t border-border/60 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                {evt.trainerNames.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <User className="h-4 w-4 text-primary" />
                    <span>Trainers: {evt.trainerNames.join(", ")}</span>
                  </div>
                )}
                {evt.venue && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-emerald-600" />
                    <span>Venue: {evt.venue}</span>
                  </div>
                )}
                <span className="font-medium text-primary hover:underline">
                  View {evt.activities.length} activities &rarr;
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// =========================================================================
// 4. AGENDA VIEW (Clean chronological schedule list)
// =========================================================================

function AgendaView({
  events,
  onSelectEvent,
}: {
  events: FlattenedEvent[];
  onSelectEvent: (e: FlattenedEvent) => void;
}) {
  // Group by date
  const grouped = useMemo(() => {
    const map = new Map<string, FlattenedEvent[]>();
    events.forEach((e) => {
      const arr = map.get(e.date) || [];
      arr.push(e);
      map.set(e.date, arr);
    });
    return Array.from(map.entries());
  }, [events]);

  if (grouped.length === 0) {
    return (
      <div className="p-16 text-center text-muted-foreground">
        <List className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
        <p className="font-semibold text-sm">No agenda sessions found.</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {grouped.map(([dateStr, dayEvents]) => {
        const d = dayjs(dateStr);
        return (
          <div key={dateStr} className="space-y-3">
            {/* Date sticky header */}
            <div className="flex items-center gap-3 border-b pb-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-sm">
                {d.date()}
              </span>
              <div>
                <h4 className="font-bold text-sm text-foreground">
                  {d.format("dddd, MMMM D, YYYY")}
                </h4>
                <p className="text-[11px] text-muted-foreground">{dayEvents.length} session(s)</p>
              </div>
            </div>

            {/* Sessions on that date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-11">
              {dayEvents.map((evt) => (
                <div
                  key={evt.id}
                  onClick={() => onSelectEvent(evt)}
                  className={`p-3.5 rounded-xl border shadow-2xs transition-all hover:scale-[1.01] hover:shadow-sm cursor-pointer ${evt.colorSet.pillBg} ${evt.colorSet.pillBorder}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs truncate text-foreground">
                      {evt.sessionName}
                    </span>
                    <Badge variant="outline" className="text-[10px] font-mono shrink-0">
                      {evt.fromTime} - {evt.toTime}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 truncate">
                    {evt.blockTitle}
                  </p>
                  {evt.trainerNames.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-border/40 text-[11px] text-muted-foreground flex items-center gap-1">
                      <User className="h-3 w-3" />
                      <span className="truncate">{evt.trainerNames.join(", ")}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// =========================================================================
// 5. EVENT DETAIL MODAL (Google Calendar style card dialog)
// =========================================================================

function EventDetailModal({
  event,
  open,
  onClose,
}: {
  event: FlattenedEvent | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!event) return null;

  const totalMinutes = event.activities.reduce((sum, a) => sum + (a.durationMinutes || 0), 0);
  const totalHours = Math.round((totalMinutes / 60) * 10) / 10;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="w-[92vw] max-w-2xl sm:max-w-2xl p-0 overflow-hidden rounded-2xl border shadow-xl bg-card">
        {/* Simple & Clean Header */}
        <div className="p-6 pb-5 bg-card border-b border-border">
          <DialogHeader className="p-0 text-left space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="text-xs font-semibold">
                  {event.blockType} MODULE
                </Badge>
                {event.slotPatternName && (
                  <span className="text-[11px] bg-muted text-muted-foreground px-2.5 py-0.5 rounded-full font-mono border">
                    {event.slotPatternName}
                  </span>
                )}
              </div>
              <Badge variant="outline" className="text-xs font-mono font-bold">
                Day {event.dayNo}
              </Badge>
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-foreground">
                {event.sessionName}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-1">
                {event.blockTitle}
              </DialogDescription>
            </div>
          </DialogHeader>
        </div>

        {/* Content Details */}
        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {/* Time & Venue */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-muted/40 text-xs border border-border/50">
            <div className="space-y-1.5">
              <span className="text-muted-foreground font-medium flex items-center gap-1.5">
                <CalendarIcon className="h-4 w-4 text-primary" /> Date & Time
              </span>
              <p className="font-semibold text-foreground text-sm">
                {event.date} ({event.dayOfWeek})
              </p>
              <div className="flex items-center gap-2 text-muted-foreground">
                <span className="font-mono font-medium text-foreground">
                  {event.fromTime} &rarr; {event.toTime}
                </span>
                {totalMinutes > 0 && (
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-mono">
                    {totalMinutes} mins ({totalHours}h)
                  </Badge>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-muted-foreground font-medium flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-emerald-600" /> Venue / Room
              </span>
              <p className="font-semibold text-foreground text-sm">
                {event.venue || "Room to be confirmed (TBD)"}
              </p>
              <p className="text-muted-foreground text-[11px]">
                {event.activities.some((a) => a.trainingRoomName || (a.venue && a.venue !== "Main Hall"))
                  ? Array.from(new Set(event.activities.map((a) => a.trainingRoomName || (a.venue !== "Main Hall" ? a.venue : undefined)).filter(Boolean))).join(" • ")
                  : "No room allocated yet"}
              </p>
            </div>
          </div>

          {/* Prerequisite Module */}
          {event.prerequisiteBlockTitle && (
            <div className="flex items-center gap-2 p-3 rounded-xl border border-amber-200 bg-amber-50/60 dark:border-amber-900/40 dark:bg-amber-950/20 text-xs">
              <span className="font-semibold text-amber-700 dark:text-amber-400">Prerequisite:</span>
              <span className="font-medium text-foreground">{event.prerequisiteBlockTitle}</span>
            </div>
          )}

          {/* Trainers & Mentors */}
          {(event.trainerNames.length > 0 || (event.mentorNames && event.mentorNames.length > 0)) && (
            <div className="space-y-2 p-3.5 rounded-xl border bg-card/60">
              {event.trainerNames.length > 0 && (
                <div className="space-y-1.5">
                  <h5 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-primary" /> Lecturers / Trainers
                  </h5>
                  <div className="flex flex-wrap gap-2">
                    {event.trainerNames.map((name, i) => (
                      <Badge key={i} variant="secondary" className="gap-1.5 py-1 px-2.5 text-xs">
                        <User className="h-3 w-3 text-primary" />
                        <span>{name}</span>
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {event.mentorNames && event.mentorNames.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-border/40">
                  <h5 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-indigo-500" /> Mentors
                  </h5>
                  <div className="flex flex-wrap gap-2">
                    {event.mentorNames.map((name, i) => (
                      <Badge key={i} variant="outline" className="gap-1.5 py-1 px-2.5 text-xs">
                        <span>{name}</span>
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Scheduled Activities breakdown */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h5 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Scheduled Activities ({event.activities.length})
              </h5>
              {totalMinutes > 0 && (
                <span className="text-xs font-mono text-muted-foreground">
                  Total: <strong className="text-foreground">{totalMinutes} mins</strong> ({totalHours}h)
                </span>
              )}
            </div>

            {event.activities.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground border rounded-xl bg-muted/20 italic">
                No activities specified for this day.
              </div>
            ) : (
              <div className="space-y-2.5">
                {event.activities.map((act, idx) => (
                  <div
                    key={act.id || idx}
                    className="p-3.5 rounded-xl border bg-card hover:bg-muted/10 transition-colors space-y-2 text-xs"
                  >
                    {/* Top Row: Order, Name and Type Badges */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs shrink-0">
                          #{act.orderNo}
                        </span>
                        <span className="font-bold text-sm text-foreground">
                          {act.name}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {/* Section / Slot */}
                        {(act.sectionNo || (act.fromTime && act.toTime)) && (
                          <Badge variant="outline" className="text-[10px] font-mono py-0.5 gap-1 bg-muted/30">
                            <Clock className="h-3 w-3 text-muted-foreground" />
                            {act.sectionNo ? `Section ${act.sectionNo}` : ""}
                            {act.fromTime && act.toTime
                              ? ` (${act.fromTime.substring(0, 5)} - ${act.toTime.substring(0, 5)})`
                              : ""}
                          </Badge>
                        )}

                        {/* Contribution Type */}
                        {act.contributionType && (
                          <Badge variant="secondary" className="text-[10px] py-0 font-medium">
                            {act.contributionTypeDisplay || act.contributionType}
                          </Badge>
                        )}

                        {/* Training Format */}
                        {act.trainingFormatName && (
                          <Badge
                            variant="outline"
                            className="text-[10px] py-0 border-blue-200 text-blue-700 bg-blue-50/50 dark:border-blue-800 dark:text-blue-300 dark:bg-blue-950/40"
                          >
                            {act.trainingFormatName}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Metadata Details Row */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground pt-1.5 border-t border-border/40">
                      {act.durationMinutes && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="font-semibold text-foreground">{act.durationMinutes} mins</span>
                          {act.durationMinutes >= 60 && (
                            <span>({Math.round((act.durationMinutes / 60) * 10) / 10}h)</span>
                          )}
                        </span>
                      )}

                      {act.picName ? (
                        <span className="flex items-center gap-1 text-foreground">
                          <User className="h-3.5 w-3.5 text-primary" />
                          <span className="text-muted-foreground">PIC:</span>
                          <span className="font-medium">{act.picName}</span>
                          {act.picCode && <span className="text-muted-foreground text-[10px]">({act.picCode})</span>}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-muted-foreground/60 italic">
                          <User className="h-3.5 w-3.5" /> No PIC assigned
                        </span>
                      )}

                      {(act.trainingRoomName || (act.venue && act.venue !== "Main Hall")) && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                          <span>{act.trainingRoomName || act.venue}</span>
                        </span>
                      )}
                    </div>

                    {/* Notes / Materials Note */}
                    {act.notes && (
                      <div className="flex items-start gap-1.5 p-2 rounded-md bg-muted/40 border border-border/40 text-[11px] text-muted-foreground mt-1">
                        <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-foreground">Notes / Materials: </strong>
                          {act.notes}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
