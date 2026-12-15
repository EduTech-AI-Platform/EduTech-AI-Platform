import { Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import type { AssessmentDashboard } from "../../types/assessment-dashboard";

const statuses = [
  { status: "DRAFT", label: "Draft", color: "#f59e0b" },
  { status: "PUBLISHED", label: "Published", color: "#2563eb" },
  { status: "CLOSED", label: "Closed", color: "#10b981" },
  { status: "ARCHIVED", label: "Archived", color: "#64748b" },
];
const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function AssessmentDashboardCharts({ data, year, onYearChange }: {
  data: AssessmentDashboard; year: number; onYearChange: (year: number) => void;
}) {
  const distribution = statuses.map(item => ({ ...item, count: data.catalog.find(row => row.status === item.status)?.count ?? 0 }));
  const total = distribution.reduce((sum, item) => sum + item.count, 0);
  const months = data.monthlyActivity.map(item => ({ ...item, label: monthNames[item.month - 1] }));
  return <div className="grid gap-6 xl:grid-cols-2">
    <Card>
      <CardHeader><CardTitle>Assessment status</CardTitle><CardDescription>Latest version of each assessment · {total} total</CardDescription></CardHeader>
      <CardContent>
        {total ? <div className="h-64" role="img" aria-label={`Assessment status distribution: ${total} assessments`}>
          <ResponsiveContainer width="100%" height="100%"><PieChart>
            <Pie data={distribution} dataKey="count" nameKey="label" innerRadius={65} outerRadius={95} paddingAngle={3}>
              {distribution.map(item => <Cell key={item.status} fill={item.color} />)}
            </Pie><Tooltip /><Legend />
          </PieChart></ResponsiveContainer>
        </div> : <div className="flex h-64 items-center justify-center text-muted-foreground">No assessments in this scope.</div>}
        <div className="mt-3 flex flex-wrap justify-center gap-4 text-sm">{distribution.map(item => <span key={item.status}>{item.label}: <strong>{item.count}</strong></span>)}</div>
      </CardContent>
    </Card>
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="space-y-2"><CardTitle>Monthly attempt activity</CardTitle><CardDescription>Started and submitted attempts · Vietnam time</CardDescription></div>
        <input key={year} aria-label="Activity year" type="number" min={1} max={9998} defaultValue={year}
          className="h-9 w-24 rounded-md border bg-background px-2 text-sm"
          onBlur={event => {
            const value = Number(event.target.value);
            if (Number.isInteger(value) && value >= 1 && value <= 9998) onYearChange(value);
            else event.target.value = String(year);
          }}
          onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
      </CardHeader>
      <CardContent><div className="h-72" role="img" aria-label={`Monthly started and submitted attempts in ${data.trendYear}`}>
        <ResponsiveContainer width="100%" height="100%"><LineChart data={months} margin={{ top: 10, right: 16, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 12 }} /><YAxis allowDecimals={false} />
          <Tooltip /><Legend /><Line name="Started attempts" dataKey="started" stroke="#2563eb" strokeWidth={2} type="monotone" />
          <Line name="Submitted attempts" dataKey="submitted" stroke="#10b981" strokeWidth={2} type="monotone" />
        </LineChart></ResponsiveContainer>
      </div></CardContent>
    </Card>
  </div>;
}
