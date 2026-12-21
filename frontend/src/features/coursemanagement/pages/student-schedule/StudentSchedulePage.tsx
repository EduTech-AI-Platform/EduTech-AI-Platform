import { useEffect, useRef, useState } from "react";
import "./student-schedule.css";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Info, PanelLeft, RefreshCw } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { cn } from "@/shared/lib/utils";
import { studentScheduleApi } from "../../api/student-schedule.api";
import { ScheduleEmpty, StudentScheduleAgenda, StudentScheduleDay, StudentScheduleMonth, StudentScheduleWeek } from "../../components/student-schedule/StudentScheduleViews";
import { StudentCalendarViewMenu } from "../../components/student-schedule/StudentCalendarViewMenu";
import { StudentCalendarSidebar } from "../../components/student-schedule/StudentCalendarSidebar";
import { StudentSessionDetail } from "../../components/student-schedule/StudentSessionDetail";
import { scheduleDate, scheduleNow } from "../../utils/student-schedule.utils";

export function StudentSchedulePage() {
  const { user } = usePermissions();
  return <StudentScheduleContent key={user.email} email={user.email} />;
}

function StudentScheduleContent({ email }: { email: string }) {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [defaultView] = useState(() => window.innerWidth < 768 ? "agenda" : "month");
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 900);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showNextDetail, setShowNextDetail] = useState(false);
  const detailTrigger = useRef<HTMLElement | null>(null);
  const date = scheduleDate(params.get("date"));
  const week = date.startOf("isoWeek");
  const requestedView = params.get("view") === "list" ? "agenda" : params.get("view");
  const view = ["month", "week", "day", "agenda"].includes(requestedView ?? "") ? requestedView! : defaultView;
  // The schedule endpoint accepts at most 31 days per request.
  const rangeStart = view === "month" ? date.startOf("month") : view === "day" ? date : week;
  const rangeEnd = view === "month" ? date.endOf("month") : view === "day" ? date : week.add(6, "day");
  const from = rangeStart.format("YYYY-MM-DD");
  const to = rangeEnd.format("YYYY-MM-DD");
  const navigationUnit = view === "month" ? "month" : view === "day" ? "day" : "week";
  const rangeLabel = view === "month" ? date.format("MMMM YYYY") : view === "day" ? date.format("dddd, MMMM D, YYYY") : `${week.format("MMM D")} – ${week.add(6, "day").format("MMM D, YYYY")}`;
  const classParam = params.get("class");
  const classId = classParam && /^[1-9]\d*$/.test(classParam) && Number.isSafeInteger(Number(classParam)) ? Number(classParam) : undefined;
  const queryPrefix = ["student-schedule", email];
  const queryOptions = { staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: true, refetchInterval: 60_000 } as const;
  const classes = useQuery({ ...queryOptions, queryKey: [...queryPrefix, "classes"], queryFn: ({ signal }) => studentScheduleApi.classes(signal) });
  const schedule = useQuery({ ...queryOptions, queryKey: [...queryPrefix, "range", from, to, classId], queryFn: ({ signal }) => studentScheduleApi.schedule(from, to, classId, signal), enabled: classes.data?.status === "READY" });
  const next = useQuery({ ...queryOptions, queryKey: [...queryPrefix, "next", classId], queryFn: ({ signal }) => studentScheduleApi.next(classId, signal), enabled: classes.data?.status === "READY" });

  useEffect(() => () => {
    const queryKey = ["student-schedule", email];
    void queryClient.cancelQueries({ queryKey });
    queryClient.removeQueries({ queryKey });
  }, [email, queryClient]);

  const updateFilter = (values: Record<string, string | null>) => {
    setSelectedId(null);
    setShowNextDetail(false);
    setParams(previous => {
      const updated = new URLSearchParams(previous);
      Object.entries(values).forEach(([key, value]) => { if (value) updated.set(key, value); else updated.delete(key); });
      return updated;
    });
  };
  const refresh = () => void queryClient.invalidateQueries({ queryKey: queryPrefix });
  const error = classes.error || schedule.error;
  const status = classes.data?.status === "READY" ? schedule.data?.status ?? "READY" : classes.data?.status;
  const items = status === "READY" && !error ? schedule.data?.items ?? [] : [];
  const loading = classes.isPending || (classes.data?.status === "READY" && schedule.isPending);
  const publishedClasses = (schedule.data?.classes ?? classes.data?.classes ?? []).filter(item => classId === undefined || item.id === classId);
  const unpublished = publishedClasses.filter(item => !item.published);
  const selected = showNextDetail ? next.data ?? null : items.find(item => item.id === selectedId) ?? null;
  const classOptions = classes.data?.classes ?? [];
  const openDetail = (id?: number) => {
    detailTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setShowNextDetail(id === undefined);
    setSelectedId(id ?? null);
  };

  return <MainLayout pathName={{ "my-calendar": "My Calendar" }}>
    <div className="student-calendar-page" data-sidebar-open={sidebarOpen}>
      {sidebarOpen && <button type="button" className="student-calendar-backdrop" aria-label="Close calendar sidebar" onClick={() => setSidebarOpen(false)} />}
      <StudentCalendarSidebar
        date={date}
        classes={classOptions}
        classId={classId}
        nextSession={status === "READY" && !error && !next.isError ? next.data ?? null : null}
        onDateChange={value => { updateFilter({ date: value }); if (window.innerWidth < 900) setSidebarOpen(false); }}
        onClassChange={id => updateFilter({ class: id === undefined ? null : String(id) })}
        onNextSession={() => openDetail()}
      />

      <section className="student-calendar-main" aria-label="Personal schedule">
        <header className="student-calendar-toolbar">
          <div className="student-toolbar-navigation">
            <button type="button" className="student-calendar-icon-button student-sidebar-toggle" aria-label={sidebarOpen ? "Hide calendar sidebar" : "Show calendar sidebar"} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(value => !value)}><PanelLeft size={19} /></button>
            <span className="student-toolbar-divider" />
            <button type="button" className="student-calendar-toolbar-button" onClick={() => updateFilter({ date: scheduleNow().format("YYYY-MM-DD") })}><CalendarDays size={19} />Today</button>
            <button type="button" className="student-calendar-icon-button" aria-label={`Previous ${navigationUnit}`} onClick={() => updateFilter({ date: date.subtract(1, navigationUnit).format("YYYY-MM-DD") })}><ChevronLeft size={19} /></button>
            <button type="button" className="student-calendar-icon-button" aria-label={`Next ${navigationUnit}`} onClick={() => updateFilter({ date: date.add(1, navigationUnit).format("YYYY-MM-DD") })}><ChevronRight size={19} /></button>
            <div className="student-calendar-period">
              <h2>{rangeLabel}</h2><ChevronDown size={15} />
              <input aria-label="Choose date" type="date" value={date.format("YYYY-MM-DD")} onChange={event => { if (event.target.value) updateFilter({ date: event.target.value }); }} />
            </div>
          </div>
          <div className="student-toolbar-actions">
            <StudentCalendarViewMenu view={view} onViewChange={value => updateFilter({ view: value })} />
            <span className="student-toolbar-divider" />
            <button type="button" className="student-calendar-icon-button" onClick={refresh} disabled={classes.isFetching || schedule.isFetching} aria-label="Refresh schedule"><RefreshCw size={18} className={cn((classes.isFetching || schedule.isFetching) && "animate-spin")} /></button>
          </div>
        </header>

        {next.isError && <div role="status" className="student-calendar-notice"><Info size={15} /><span>We couldn&apos;t load your next session.</span><button type="button" onClick={() => void next.refetch()}>Try again</button></div>}
        {unpublished.length > 0 && !error && <div role="status" className="student-calendar-notice" title={unpublished.map(item => item.code).join(", ")}><Info size={15} /><span>Schedule not published yet: {unpublished.map(item => item.code).join(", ")}. Please check back later.</span></div>}

        <div className="student-calendar-canvas" data-view={view}>
          {loading ? <div className="student-calendar-loading" role="status" aria-label="Loading schedule">{[0, 1, 2].map(index => <div key={index} className="h-24 animate-pulse rounded bg-muted" />)}</div>
            : error ? <div className="student-calendar-error" role="alert"><p>{isAxiosError(error) && error.response?.status === 403 ? "You don't have permission to view this schedule." : isAxiosError(error) && error.response?.status === 404 ? "This class is no longer available to you." : "We couldn't load your schedule."}</p><p className="text-muted-foreground">{isAxiosError(error) && error.response?.status === 403 ? "Please contact your training coordinator." : "Check your connection or refresh your class selection."}</p><div className="mt-4 flex justify-center gap-2"><Button variant="outline" onClick={refresh}>Try again</Button>{classId && <Button variant="secondary" onClick={() => updateFilter({ class: null })}>All my classes</Button>}</div></div>
            : status === "NO_TRAINEE_PROFILE" ? <ScheduleEmpty title="Personal schedule unavailable" description="Your account isn't set up for a personal schedule yet. Please contact your training coordinator." />
            : status === "NO_ELIGIBLE_CLASSES" ? <ScheduleEmpty title="No classes available" description="Your schedule will appear here when an active class is linked to your account." />
            : view === "month" ? <StudentScheduleMonth items={items} date={date} onSelect={item => openDetail(item.id)} />
            : view === "week" ? <StudentScheduleWeek items={items} date={date} onSelect={item => openDetail(item.id)} />
            : view === "day" ? <StudentScheduleDay items={items} date={date} onSelect={item => openDetail(item.id)} />
            : items.length === 0 ? <ScheduleEmpty title={publishedClasses.length > 0 && publishedClasses.every(item => !item.published) ? "Your schedule is being prepared" : "No sessions this week"} description="Choose another week or class to explore your schedule." />
            : <StudentScheduleAgenda items={items} date={date} onSelect={item => openDetail(item.id)} />}
        </div>
        <div className="student-calendar-statusbar"><span>{items.length} {items.length === 1 ? "session" : "sessions"}{classId !== undefined && ` · ${classOptions.find(item => item.id === classId)?.code ?? "Selected class"}`}</span><span>GMT+7</span></div>
      </section>
      <StudentSessionDetail item={status === "READY" && !error ? selected : null} restoreFocus={() => detailTrigger.current?.focus({ preventScroll: true })} onClose={() => { setSelectedId(null); setShowNextDetail(false); }} />
      <span className="sr-only" aria-live="polite">{rangeLabel}</span>
    </div>
  </MainLayout>;
}
