import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, ChevronRight, CircleAlert, ClipboardCheck, Plus, Radio, RefreshCw } from "lucide-react";
import http from "@/shared/api/axios";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Button } from "@/shared/components/ui/button";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { InterviewSkeleton } from "../components/InterviewSkeleton";

type Item = { id: string; scheduleId: string; title: string; candidate: string | null; status: string; at: string | null };
type Activity = { day: string; purpose: string; count: number };
type Snapshot = {
  sampledAt: string; upcoming: number; active: number; pending: number; failed: number;
  activity: Activity[]; schedule: Item[]; reviews: Item[];
};
const categories = [
  ["TECHNICAL_INTERVIEW", "Technical interview", "bg-blue-600"],
  ["COURSE_AUDIT", "Course audit", "bg-teal-500"],
  ["MOCK_INTERVIEW", "Mock interview", "bg-violet-400"],
  ["LEGACY", "Other", "bg-slate-400"],
];
const states: Record<string, string> = {
  IN_PROGRESS: "Live", INVITED: "Invited", READY: "Confirmed",
  PENDING_REVIEW: "Review", REPORT_FAILED: "Grading failed",
};
const panel = "rounded-xl border bg-card p-5 shadow-sm";
const when = (at: string) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const dateKey = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");

function ActivityChart({ data }: { data: Snapshot }) {
  const [period, setPeriod] = useState(7);
  const days = Array.from({ length: period }, (_, i) => {
    const date = new Date(data.sampledAt);
    date.setDate(date.getDate() - period + 1 + i);
    const rows = data.activity.filter(row => row.day === dateKey(date));
    return { date, rows, total: rows.reduce((sum, row) => sum + row.count, 0) };
  });
  const peak = Math.max(1, ...days.map(day => day.total));
  const total = days.reduce((sum, day) => sum + day.total, 0);
  const groups = categories.map(([key, label, color]) => ({
    key, label, color, count: days.reduce((sum, day) => sum + (day.rows.find(row => row.purpose === key)?.count ?? 0), 0),
  })).filter(group => group.key !== "LEGACY" || group.count);
  return <section className={panel} aria-label="Completed interviews">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-semibold">Completed interviews <span className="ml-2 rounded-md bg-muted px-2 py-1 text-sm tabular-nums">{total}</span></h2>
      <div className="flex rounded-lg bg-muted p-1">{[7, 30].map(n =>
        <button key={n} type="button" aria-pressed={period === n} className="rounded-md px-3 py-1 text-xs font-medium aria-pressed:bg-card aria-pressed:shadow-sm" onClick={() => setPeriod(n)}>{n} days</button>)}</div>
    </div>
    <div className="mt-5 grid items-center gap-7 lg:grid-cols-[minmax(0,1fr)_15rem]">
      {total ? <div className="flex h-44 items-end gap-1 border-b pb-1">
        {days.map(({ date, rows, total: count }, i) => {
          const title = date.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + " · " + count;
          return <div role="img" aria-label={title} title={title} key={dateKey(date)} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            {count > 0 && (period === 7 || count === peak) && <span className="text-xs font-semibold tabular-nums">{count}</span>}
            <div className="flex w-3/5 max-w-12 flex-col-reverse overflow-hidden rounded-t-md bg-muted" style={{ height: Math.max(2, 125 * count / peak) }}>
              {groups.map(group => <div className={group.color} key={group.key} style={{ height: (rows.find(row => row.purpose === group.key)?.count ?? 0) * 100 / (count || 1) + "%" }} />)}
            </div>
            <span className="h-5 whitespace-nowrap text-xs text-muted-foreground">{period === 7 ? date.toLocaleDateString("en-GB", { weekday: "short" }) : (i % 5 === 1 ? date.getDate() : "")}</span>
          </div>;
        })}
      </div> : <p className="grid h-44 place-items-center rounded-lg bg-muted/40 text-sm text-muted-foreground">No interviews completed in the last {period} days.</p>}
      <ul className="space-y-4">{groups.map(group => <li key={group.key} className="flex items-center gap-3 text-sm">
        <span className={"size-2.5 rounded-full " + group.color}/>{group.label}<strong className="ml-auto tabular-nums">{group.count}</strong>
      </li>)}</ul>
    </div>
  </section>;
}

function Queue({ rows, review = false }: { rows: Item[]; review?: boolean }) {
  const title = review ? "Needs attention" : "Live and upcoming";
  return <section aria-label={title} className={panel + " min-w-0"}>
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="font-semibold">{title}</h2>
      <Link className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline" to={review ? "/interviews/review" : "/interviews"}>{review ? "Review queue" : "All schedules"}<ArrowUpRight size={15}/></Link>
    </div>
    {!rows.length ? <p className="my-2 rounded-lg bg-muted/40 px-3 py-12 text-center text-sm text-muted-foreground">{review ? "No reports need your attention." : "No live or upcoming sessions."}</p> :
      <ul className="divide-y">{rows.map(row => <li key={row.id}>
        <Link className="flex items-center gap-3 rounded-md py-3 hover:bg-muted/50" to={review ? "/interviews/" + row.id + "/report" : "/interviews/schedules/" + row.scheduleId}>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{row.candidate || row.title}</p>
            <p className="truncate text-xs text-muted-foreground">{[row.at && when(row.at), row.candidate && row.title].filter(Boolean).join(" · ")}</p>
          </div>
          <span className={"rounded-md px-2 py-1 text-xs font-medium " + (row.status === "REPORT_FAILED" ? "bg-destructive/10 text-destructive" : row.status === "IN_PROGRESS" ? "bg-teal-500/10 text-teal-700 dark:text-teal-300" : "bg-muted")}>{states[row.status]}</span>
          <ChevronRight size={15} className="text-muted-foreground"/>
        </Link>
      </li>)}</ul>}
  </section>;
}

export default function InterviewDashboardPage() {
  const { hasPermission } = usePermissions();
  const [data, setData] = useState<Snapshot>();
  const [failed, setFailed] = useState(false);
  const [version, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void http.get<Snapshot>("/v1/interviews/dashboard", {
      signal: controller.signal, params: { zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" }, timeout: 20000,
    }).then(response => { if (!controller.signal.aborted) setData(response.data); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [version]);
  const reload = () => { setFailed(false); setData(undefined); refresh(n => n + 1); };
  const metrics = [
    ["Upcoming", data?.upcoming, CalendarDays, "bg-blue-500/10 text-blue-600 dark:text-blue-300"],
    ["In progress", data?.active, Radio, "bg-teal-500/10 text-teal-700 dark:text-teal-300"],
    ["Pending review", data?.pending, ClipboardCheck, "bg-amber-500/10 text-amber-700 dark:text-amber-300"],
    ["Grading failed", data?.failed, CircleAlert, "bg-destructive/10 text-destructive"],
  ] as const;
  return <PageScaffold title="Interview Dashboard" description="Your candidate sessions and review queue."
    pathName={{ "interview-dashboard": "Interview Dashboard" }}
    actions={<Button variant="outline" disabled={!data && !failed} onClick={reload}><RefreshCw size={16}/>Refresh</Button>}
    primaryAction={hasPermission("INTERVIEW_CREATE") && <Button asChild><Link to="/interviews/create"><Plus size={16}/>Create schedule</Link></Button>}>
    {failed ? <div role="alert" className={panel}>Could not load your dashboard. <Button variant="link" onClick={reload}>Try again</Button></div>
      : !data ? <InterviewSkeleton label="Loading interview dashboard" layout="detail"/> :
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{metrics.map(([label, value, Icon, color]) =>
            <div key={label} className="flex flex-col items-start gap-3 rounded-xl border bg-card p-4 shadow-sm sm:flex-row sm:items-center">
              <div className={"rounded-xl p-3 " + color}><Icon size={21}/></div>
              <div><p className="text-sm text-muted-foreground">{label}</p><strong className="text-2xl tabular-nums">{value}</strong></div>
            </div>)}</div>
          <ActivityChart data={data}/>
          <div className="grid items-start gap-5 lg:grid-cols-2"><Queue rows={data.schedule}/><Queue rows={data.reviews} review/></div>
          <p className="text-right text-xs text-muted-foreground">Updated {when(data.sampledAt)} · Local time</p>
        </div>}
  </PageScaffold>;
}
