import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { BarChart3, CalendarDays, CheckCircle2, ClipboardList, Clock3, FileEdit, Filter, Link2, RefreshCw } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { useDepartmentNames } from "../../hooks/useDepartmentNames";
import { assessmentDashboardApi } from "../../api/assessment-dashboard.api";
import { AssessmentDashboardCharts } from "../../components/dashboard/AssessmentDashboardCharts";

const types = ["QUIZ", "ESSAY", "FILE_UPLOAD", "URL", "CODING", "MIXED"];
const date = (value: string) => new Date(value).toLocaleString("en-GB", { timeZone: "Asia/Ho_Chi_Minh" });
const number = (value: number | null) => value == null ? "—" : value.toLocaleString("en-GB", { maximumFractionDigits: 2 });

export default function AssessmentDashboardPage() {
  const { user, access, hasPermission, hasGlobalPermission, canAccessDepartment, isAccessLoading, isAccessError, refetchAccess } = usePermissions();
  const [department, setDepartment] = useState("");
  const [type, setType] = useState("");
  const [year, setYear] = useState(() => Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date())));
  const canRead = hasPermission("ASSESSMENT_READ");
  const { departmentsQuery } = useDepartmentNames(canRead);
  const selectedAllowed = !department || canAccessDepartment("ASSESSMENT_READ", Number(department));
  const readScope = access?.permissionScopes?.ASSESSMENT_READ;
  const globalRead = hasGlobalPermission("ASSESSMENT_READ") || readScope?.global === true;
  // Access is refreshed on focus; menu changes or reordered IDs must not reload dashboard data.
  const dashboardAccess = {
    canRead,
    globalRead,
    departmentIds: globalRead ? [] : [...new Set(readScope?.departmentIds ?? [])].sort((a, b) => a - b),
    allGroups: hasPermission("ASSESSMENT_GROUP_VIEW_ALL"),
  };
  const query = useQuery({
    queryKey: ["assessment-dashboard", user?.email, dashboardAccess, department, type, year],
    queryFn: () => assessmentDashboardApi.get({ departmentId: department ? Number(department) : undefined, type: type || undefined, trendYear: year }),
    enabled: !isAccessLoading && !isAccessError && canRead && selectedAllowed,
    refetchOnWindowFocus: false,
  });
  const data = query.data;
  const count = (status: string) => data?.catalog.find(item => item.status === status)?.count ?? 0;
  const metrics = data ? [
    { label: "Total assessments", value: data.catalog.reduce((sum, item) => sum + item.count, 0), icon: ClipboardList, color: "border-l-blue-500" },
    { label: "Published assessments", value: count("PUBLISHED"), icon: CheckCircle2, color: "border-l-emerald-500" },
    { label: "Draft assessments", value: count("DRAFT"), icon: FileEdit, color: "border-l-amber-500" },
    { label: "Open exam links", value: data.openLinks, icon: Link2, color: "border-l-violet-500" },
    { label: "In-progress attempts", value: data.inProgressAttempts, icon: Clock3, color: "border-l-cyan-500" },
    { label: "Submitted attempts", value: data.submittedAttempts, icon: CheckCircle2, color: "border-l-teal-500" },
  ] : [];

  return <MainLayout pathName={{ "assessment-dashboard": "Assessment Dashboard" }}>
    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="flex items-center gap-3 text-2xl font-bold md:text-3xl"><BarChart3 className="text-primary" />Assessment Management Analytics</h1>
          <p className="mt-2 text-sm text-muted-foreground">Assessment overview, exam activity and released results.</p></div>
        {data && <p className="text-xs text-muted-foreground">Last updated: {date(data.generatedAt)} (ICT)</p>}
      </div>
      <Card className="py-4"><CardContent className="flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-2 font-medium"><Filter size={18} />Filters</span>
        <select aria-label="Department" value={department} onChange={event => setDepartment(event.target.value)} className="h-10 max-w-full rounded-md border bg-background px-3 text-sm">
          <option value="">All accessible departments</option>
          {Object.entries(departmentsQuery.data ?? {}).filter(([id]) => canAccessDepartment("ASSESSMENT_READ", Number(id)))
            .sort((a, b) => a[1].localeCompare(b[1])).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <select aria-label="Assessment type" value={type} onChange={event => setType(event.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm">
          <option value="">All assessment types</option>{types.map(value => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
        </select>
        <Button variant="outline" className="ml-auto" disabled={query.isFetching || !canRead || !selectedAllowed || isAccessLoading || isAccessError} onClick={() => void query.refetch()}>
          <RefreshCw size={16} className={query.isFetching ? "animate-spin" : ""} />Refresh Data
        </Button>
        {departmentsQuery.isError && <p className="w-full text-sm text-destructive">Department names could not be loaded. <button className="underline" onClick={() => void departmentsQuery.refetch()}>Retry</button></p>}
      </CardContent></Card>
      {isAccessError ? <div role="alert" className="text-destructive">Could not verify access. <Button variant="outline" onClick={() => void refetchAccess()}>Retry access</Button></div>
        : !isAccessLoading && (!canRead || !selectedAllowed) ? <p role="alert" className="text-destructive">You do not have access to this assessment scope.</p>
        : query.isError ? <p role="alert" className="rounded-xl border border-destructive/30 p-4 text-destructive">Could not load the dashboard. Please try Refresh Data.</p>
        : !data ? <div aria-label="Loading dashboard" className="grid gap-4 sm:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-32" />)}</div>
        : <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">{metrics.map(item => <Card key={item.label} className={`border-l-4 ${item.color}`}>
            <CardContent><div className="flex items-start justify-between gap-2 text-sm text-muted-foreground"><span>{item.label}</span><item.icon size={20} /></div>
              <p className="mt-4 text-3xl font-bold">{number(item.value)}</p></CardContent>
          </Card>)}</div>
          <p className="text-xs text-muted-foreground">Catalog counts use the latest version. Activity includes all versions and invite links you can access.</p>
          <AssessmentDashboardCharts data={data} year={year} onYearChange={setYear} />
          <Card><CardHeader><CardTitle>Official results</CardTitle><CardDescription>One result per participant in each exam link, using the assessment’s score aggregation policy. Only released results count.</CardDescription></CardHeader>
            <CardContent>
              <div className="grid gap-5 sm:grid-cols-3">
                <div><p className="text-sm text-muted-foreground">Average score</p><p className="mt-1 text-3xl font-bold">{number(data.scores.averageScore)} <span className="text-base font-normal text-muted-foreground">/ 100</span></p><p className="text-sm text-muted-foreground">{data.scores.released} released results</p></div>
                <div><p className="text-sm text-muted-foreground">Pass rate</p><p className="mt-1 text-3xl font-bold">{number(data.scores.passRate)}{data.scores.passRate != null ? "%" : ""}</p><p className="text-sm text-muted-foreground">{data.scores.passed} passed · {data.scores.failed} failed</p></div>
                <div><p className="text-sm text-muted-foreground">Pass threshold not configured</p><p className="mt-1 text-3xl font-bold">{data.scores.thresholdNotConfigured}</p><p className="text-sm text-muted-foreground">Excluded from pass rate</p></div>
              </div>
              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t pt-4 text-sm">
                <span>Pending grading: <strong>{data.scores.pendingGrading}</strong></span><span>Pending release: <strong>{data.scores.pendingRelease}</strong></span>
                <span className={data.scores.unavailable ? "text-destructive" : ""}>Unavailable: <strong>{data.scores.unavailable}</strong></span>
              </div>
            </CardContent>
          </Card>
          <div className="grid gap-6 xl:grid-cols-2">
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><CalendarDays size={20} />Upcoming exam sessions</CardTitle><CardDescription>Next scheduled sessions · Vietnam time</CardDescription></CardHeader>
              <CardContent className="space-y-3">{data.upcomingSessions.length ? data.upcomingSessions.map(item => <Link key={item.groupId} to={`/candidates/${item.assessmentId}/${item.groupId}`} className="block rounded-lg border p-4 hover:bg-muted/50">
                <p className="font-medium">{item.title}</p><div className="mt-1 flex flex-wrap justify-between gap-2 text-sm text-muted-foreground"><span>{item.groupName}</span><span>{date(item.startsAt)}</span></div>
              </Link>) : <p className="py-8 text-center text-muted-foreground">No upcoming sessions.</p>}</CardContent>
            </Card>
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><CheckCircle2 size={20} />Recent submissions</CardTitle><CardDescription>Latest five submitted attempts</CardDescription></CardHeader>
              <CardContent className="space-y-3">{data.recentSubmissions.length ? data.recentSubmissions.map(item => <Link key={item.attemptId} to={`/candidates/${item.assessmentId}/${item.groupId}/attempts/${item.attemptId}`} className="block rounded-lg border p-4 hover:bg-muted/50">
                <p className="font-medium">{item.candidateName} · Attempt {item.attemptNumber}</p><div className="mt-1 flex flex-wrap justify-between gap-2 text-sm text-muted-foreground"><span>{item.title}</span><span>{date(item.submittedAt)}</span></div>
              </Link>) : <p className="py-8 text-center text-muted-foreground">No submitted attempts.</p>}</CardContent>
            </Card>
          </div>
        </>}
    </div>
  </MainLayout>;
}
