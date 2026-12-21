import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import dayjs, { type Dayjs } from "dayjs";
import { CalendarClock, GraduationCap, RefreshCw, Search, Users, X } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { usePermissions } from "@/shared/hooks/usePermissions";
import {
  managedTraineeQueryKeys,
  myTraineeApi,
} from "@/features/usermanagement/api/managed-trainee.api";
import {
  MANAGED_TRAINEE_PERMISSIONS,
  type ManagedClassStatus,
  type TeachingClass,
} from "@/features/usermanagement/types/managed-trainee";
import { formatStaffRoles } from "@/features/usermanagement/components/managed-trainee";

/** Classes shown on the instructor home: what they teach now and what starts next. */
const HOME_CLASS_STATUSES: ManagedClassStatus[] = ["ONGOING", "DRAFT"];
/** Rows shown before "Show all" so a busy instructor does not get an endless page. */
const ONGOING_PREVIEW = 6;
const UPCOMING_PREVIEW = 3;
/** Above this many classes a search box appears. */
const SEARCH_THRESHOLD = 6;

const greetingFor = (hour: number) =>
  hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

const formatDate = (value: Dayjs) => value.format("DD/MM/YYYY");
const plural = (count: number, word: string) =>
  `${count} ${count === 1 ? word : word.endsWith("s") ? `${word}es` : `${word}s`}`;

const classStart = (item: TeachingClass) => dayjs(item.actualStartDate ?? item.expectedStartDate);
const classEnd = (item: TeachingClass) => dayjs(item.actualEndDate ?? item.expectedEndDate);

type CourseProgress =
  | { phase: "not-started"; start: Dayjs; end: Dayjs; daysUntil: number }
  | { phase: "running"; start: Dayjs; end: Dayjs; week: number; totalWeeks: number; percent: number; daysLeft: number }
  | { phase: "overdue"; start: Dayjs; end: Dayjs; daysOver: number };

/** Where today falls in the course. Returns null when the schedule dates are missing or invalid. */
function courseProgress(item: TeachingClass, today: Dayjs): CourseProgress | null {
  const start = classStart(item);
  const end = classEnd(item);
  if (!start.isValid() || !end.isValid() || end.isBefore(start)) return null;
  if (today.isBefore(start)) return { phase: "not-started", start, end, daysUntil: start.diff(today, "day") };
  if (today.isAfter(end)) return { phase: "overdue", start, end, daysOver: today.diff(end, "day") };

  const totalDays = end.diff(start, "day") + 1;
  const elapsedDays = today.diff(start, "day") + 1;
  const totalWeeks = Math.max(1, Math.ceil(totalDays / 7));
  return {
    phase: "running",
    start,
    end,
    week: Math.min(totalWeeks, Math.ceil(elapsedDays / 7)),
    totalWeeks,
    percent: Math.round((elapsedDays / totalDays) * 100),
    daysLeft: end.diff(today, "day"),
  };
}

const traineesLink = (item: TeachingClass) =>
  `/my-trainees?classId=${item.classId}&classStatus=${item.status}`;

const matches = (item: TeachingClass, term: string) =>
  !term || item.name?.toLowerCase().includes(term) || item.code?.toLowerCase().includes(term);

function ProgressTrack({ item, today }: { item: TeachingClass; today: Dayjs }) {
  const progress = courseProgress(item, today);
  if (!progress) {
    return <p className="text-sm text-muted-foreground">Schedule dates are not set yet.</p>;
  }

  const percent = progress.phase === "running" ? progress.percent : progress.phase === "overdue" ? 100 : 0;
  const headline =
    progress.phase === "running"
      ? `Week ${progress.week} of ${progress.totalWeeks}`
      : progress.phase === "overdue"
        ? "Past planned end date"
        : `Starts ${formatDate(progress.start)}`;
  const aside =
    progress.phase === "running"
      ? progress.daysLeft === 0
        ? "Ends today"
        : `${plural(progress.daysLeft, "day")} left`
      : progress.phase === "overdue"
        ? `${plural(progress.daysOver, "day")} over`
        : `in ${plural(progress.daysUntil, "day")}`;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className={progress.phase === "overdue" ? "font-medium text-amber-700 dark:text-amber-400" : "font-medium text-foreground"}>
          {headline}
        </span>
        <span className="shrink-0 text-xs text-muted-foreground">{aside}</span>
      </div>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label={`${item.code} course progress`}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={progress.phase === "overdue" ? "h-full rounded-full bg-amber-500" : "h-full rounded-full bg-primary"}
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
        <span>{formatDate(progress.start)}</span>
        <span>{formatDate(progress.end)}</span>
      </div>
    </div>
  );
}

function OngoingClassRow({ item, today }: { item: TeachingClass; today: Dayjs }) {
  return (
    // phone: stacked. sm–lg: info + count/action on one line, progress full width below. xl: three columns.
    <li className="grid grid-cols-1 gap-y-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_auto] xl:items-center">
      <div className="min-w-0">
        <p className="line-clamp-2 break-words font-semibold text-foreground" title={item.name}>
          {item.name}
        </p>
        <p className="mt-0.5 truncate text-sm text-muted-foreground" title={item.code}>
          {item.code}
        </p>
        <p className="mt-1 truncate text-xs text-muted-foreground">You are {formatStaffRoles(item.myRoles)}</p>
      </div>

      <div className="min-w-0 sm:col-span-2 sm:row-start-2 xl:col-span-1 xl:col-start-2 xl:row-start-1">
        <ProgressTrack item={item} today={today} />
      </div>

      <div className="flex items-center justify-between gap-4 sm:col-start-2 sm:row-start-1 sm:justify-end xl:col-start-3">
        <div className="sm:text-right">
          <p className="text-2xl font-semibold leading-none tabular-nums text-foreground">{item.traineeCount}</p>
          <p className="mt-1 whitespace-nowrap text-xs text-muted-foreground">active trainees</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to={traineesLink(item)} aria-label={`View trainees of ${item.code}`}>
            View trainees
          </Link>
        </Button>
      </div>
    </li>
  );
}

function UpcomingClassRow({ item, today }: { item: TeachingClass; today: Dayjs }) {
  const start = classStart(item);
  const daysUntil = start.isValid() ? start.diff(today, "day") : null;
  const when =
    daysUntil === null
      ? "Start date not set"
      : daysUntil > 1
        ? `Starts ${formatDate(start)}, in ${daysUntil} days`
        : daysUntil === 1
          ? `Starts tomorrow, ${formatDate(start)}`
          : daysUntil === 0
            ? "Starts today"
            : `Was due to start ${formatDate(start)}`;
  return (
    <li className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="line-clamp-2 break-words font-medium text-foreground" title={item.name}>
          {item.name}
        </p>
        <p className="mt-0.5 truncate text-sm text-muted-foreground" title={item.code}>
          {item.code}, {formatStaffRoles(item.myRoles)}
        </p>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
        <span
          className={
            daysUntil !== null && daysUntil < 0
              ? "flex items-center gap-1.5 text-sm text-amber-700 dark:text-amber-400"
              : "flex items-center gap-1.5 text-sm text-muted-foreground"
          }
        >
          <CalendarClock className="h-4 w-4 shrink-0" aria-hidden />
          {when}
        </span>
        <Button asChild variant="ghost" size="sm">
          <Link to={traineesLink(item)} aria-label={`View trainees of ${item.code}`}>
            View trainees
          </Link>
        </Button>
      </div>
    </li>
  );
}

function ShowMoreButton({
  expanded,
  total,
  noun,
  onToggle,
}: {
  expanded: boolean;
  total: number;
  noun: string;
  onToggle: () => void;
}) {
  return (
    <div className="border-t px-5 py-2.5 text-center">
      <Button variant="ghost" size="sm" onClick={onToggle} aria-expanded={expanded}>
        {expanded ? "Show fewer" : `Show all ${plural(total, noun)}`}
      </Button>
    </div>
  );
}

function RowsSkeleton() {
  return (
    <ul className="divide-y" aria-busy="true" aria-label="Loading classes">
      {[0, 1, 2].map((key) => (
        <li key={key} className="grid gap-4 px-5 py-5 xl:grid-cols-[1.1fr_1.4fr_auto] xl:items-center">
          <div className="space-y-2">
            <Skeleton className="h-4 w-48 max-w-full" />
            <Skeleton className="h-3 w-32 max-w-full" />
          </div>
          <Skeleton className="h-2 w-full" />
          <Skeleton className="h-8 w-28" />
        </li>
      ))}
    </ul>
  );
}

export default function TeacherLandingPage() {
  const { user, hasPermission } = usePermissions();
  const canViewClasses = hasPermission(MANAGED_TRAINEE_PERMISSIONS.self);
  const today = useMemo(() => dayjs().startOf("day"), []);
  const [search, setSearch] = useState("");
  const [showAllOngoing, setShowAllOngoing] = useState(false);
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);

  const displayName = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;

  const classesQuery = useQuery({
    queryKey: managedTraineeQueryKeys.myClasses(HOME_CLASS_STATUSES),
    queryFn: () => myTraineeApi.getClasses(HOME_CLASS_STATUSES),
    enabled: canViewClasses,
    retry: 1,
  });

  const { ongoing, upcoming, activeTrainees } = useMemo(() => {
    const classes = classesQuery.data ?? [];
    const ongoingClasses = classes
      .filter((item) => item.status === "ONGOING")
      .sort((a, b) => (classEnd(a).valueOf() || Infinity) - (classEnd(b).valueOf() || Infinity));
    const upcomingClasses = classes
      .filter((item) => item.status === "DRAFT")
      .sort((a, b) => (classStart(a).valueOf() || Infinity) - (classStart(b).valueOf() || Infinity));
    return {
      ongoing: ongoingClasses,
      upcoming: upcomingClasses,
      activeTrainees: ongoingClasses.reduce((sum, item) => sum + item.traineeCount, 0),
    };
  }, [classesQuery.data]);

  const term = search.trim().toLowerCase();
  const isSearching = term.length > 0;
  const ongoingMatches = ongoing.filter((item) => matches(item, term));
  const upcomingMatches = upcoming.filter((item) => matches(item, term));
  // While searching, show every match; otherwise cap the lists until "Show all" is pressed.
  const visibleOngoing = isSearching || showAllOngoing ? ongoingMatches : ongoingMatches.slice(0, ONGOING_PREVIEW);
  const visibleUpcoming = isSearching || showAllUpcoming ? upcomingMatches : upcomingMatches.slice(0, UPCOMING_PREVIEW);
  const showSearch = ongoing.length + upcoming.length > SEARCH_THRESHOLD;

  const summary = !canViewClasses
    ? "Your class list will appear here once your account can view class rosters."
    : classesQuery.isLoading
      ? "Loading your classes..."
      : classesQuery.isError
        ? "Your classes could not be loaded."
        : ongoing.length === 0
          ? "You have no ongoing classes right now."
          : `You are teaching ${plural(ongoing.length, "class")} with ${plural(activeTrainees, "active trainee")}.`;

  return (
    <MainLayout pathName={{ teacher: "Overview" }}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-8">
        <header className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{today.format("dddd, DD/MM/YYYY")}</p>
            <h1 className="mt-1 break-words text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {greetingFor(dayjs().hour())}, {displayName}
            </h1>
            <p className="mt-2 text-base text-muted-foreground">{summary}</p>
          </div>
          {canViewClasses && (
            <Button asChild className="shrink-0">
              <Link to="/my-trainees">
                <Users className="mr-2 h-4 w-4" aria-hidden />
                Open My Trainees
              </Link>
            </Button>
          )}
        </header>

        {!canViewClasses ? (
          <section className="rounded-xl border border-dashed p-8 text-center">
            <GraduationCap className="mx-auto h-10 w-10 text-muted-foreground/50" aria-hidden />
            <p className="mt-3 font-medium text-foreground">Class rosters are not enabled for your account</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Ask an administrator to grant the MY_TRAINEE_READ permission to your role.
            </p>
          </section>
        ) : (
          <>
            {showSearch && (
              <div className="relative max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Find a class by name or code"
                  aria-label="Find a class"
                  className="pl-9 pr-9"
                />
                {isSearching && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}

            <section aria-labelledby="teaching-now">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 id="teaching-now" className="text-lg font-semibold text-foreground">
                  Teaching now
                </h2>
                {ongoing.length > 0 && (
                  <span className="text-sm text-muted-foreground">
                    {isSearching
                      ? `${ongoingMatches.length} of ${ongoing.length} match`
                      : "Nearest end date first"}
                  </span>
                )}
              </div>
              <div className="overflow-hidden rounded-xl border bg-card">
                {classesQuery.isLoading ? (
                  <RowsSkeleton />
                ) : classesQuery.isError ? (
                  <div className="flex flex-col items-center gap-3 p-8 text-center">
                    <p className="font-medium text-foreground">Your classes could not be loaded.</p>
                    <Button variant="outline" size="sm" onClick={() => classesQuery.refetch()}>
                      <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
                      Try again
                    </Button>
                  </div>
                ) : ongoing.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="font-medium text-foreground">No ongoing classes</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Classes appear here when a class admin adds you as Trainer or Master Trainer.
                    </p>
                  </div>
                ) : ongoingMatches.length === 0 ? (
                  <p className="p-6 text-center text-sm text-muted-foreground">
                    No ongoing class matches “{search.trim()}”.
                  </p>
                ) : (
                  <>
                    <ul className="divide-y">
                      {visibleOngoing.map((item) => (
                        <OngoingClassRow key={item.classId} item={item} today={today} />
                      ))}
                    </ul>
                    {!isSearching && ongoingMatches.length > ONGOING_PREVIEW && (
                      <ShowMoreButton
                        expanded={showAllOngoing}
                        total={ongoingMatches.length}
                        noun="ongoing class"
                        onToggle={() => setShowAllOngoing((value) => !value)}
                      />
                    )}
                  </>
                )}
              </div>
            </section>

            {upcoming.length > 0 && (!isSearching || upcomingMatches.length > 0) && (
              <section aria-labelledby="starting-soon">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h2 id="starting-soon" className="text-lg font-semibold text-foreground">
                    Starting soon
                  </h2>
                  <span className="text-sm text-muted-foreground">
                    {isSearching ? `${upcomingMatches.length} of ${upcoming.length} match` : "Earliest start first"}
                  </span>
                </div>
                <div className="overflow-hidden rounded-xl border bg-card">
                  <ul className="divide-y">
                    {visibleUpcoming.map((item) => (
                      <UpcomingClassRow key={item.classId} item={item} today={today} />
                    ))}
                  </ul>
                  {!isSearching && upcomingMatches.length > UPCOMING_PREVIEW && (
                    <ShowMoreButton
                      expanded={showAllUpcoming}
                      total={upcomingMatches.length}
                      noun="upcoming class"
                      onToggle={() => setShowAllUpcoming((value) => !value)}
                    />
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </MainLayout>
  );
}
