import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Button } from "@/shared/components/ui/button";
import axiosInstance from "@/shared/api/axios";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { usePermissions } from "@/shared/hooks/usePermissions";

interface DepartmentDashboardCount {
  key: string;
  label: string;
  count: number;
}

interface DepartmentDashboardOption {
  id: number;
  name: string;
}

interface DepartmentDashboardData {
  totalUsers: number;
  statuses: DepartmentDashboardCount[];
  departments: DepartmentDashboardCount[];
  options: DepartmentDashboardOption[];
  generatedAt: string;
}

async function loadDashboard(departmentId: number | undefined, signal: AbortSignal): Promise<DepartmentDashboardData> {
  const response = await axiosInstance.get<DepartmentDashboardData>(
    "/usermanagement/department-dashboard",
    { params: departmentId ? { departmentId } : undefined, signal },
  );
  return response.data;
}

export default function DepartmentDashboardPage() {
  const { hasPermission, user, access } = usePermissions();
  const [departmentId, setDepartmentId] = useState("");
  const selectedId = departmentId ? Number(departmentId) : undefined;
  const accessScopeKey = JSON.stringify({
    actor: user.email ?? "",
    userRead: access?.permissionScopes?.USER_READ ?? null,
    globalUserRead: access?.globalPermissionCodes?.includes("USER_READ") ?? false,
  });
  const dashboard = useQuery({
    queryKey: ["department-dashboard", accessScopeKey, departmentId],
    queryFn: ({ signal }) => loadDashboard(selectedId, signal),
    enabled: hasPermission("USER_READ"),
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === accessScopeKey ? previousData : undefined,
  });

  return (
    <PageScaffold
      title="Department Overview"
      description="Review account totals and status within the departments assigned to you."
      pathName={{ "department-dashboard": "Department Overview" }}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-4">
          <label className="grid min-w-64 gap-1.5 text-sm font-medium" htmlFor="department-dashboard-filter">
            Department scope
            <select
              id="department-dashboard-filter"
              className="h-10 rounded-md border bg-background px-3 text-sm"
              value={departmentId}
              onChange={(event) => setDepartmentId(event.currentTarget.value)}
              disabled={dashboard.isPending || dashboard.isError}
            >
              <option value="">All assigned departments</option>
              {dashboard.data?.options.map((option) => (
                <option key={option.id} value={option.id}>{option.name}</option>
              ))}
            </select>
          </label>
          <p className="max-w-xl text-sm text-muted-foreground">
            The total counts each user once. A user who belongs to multiple departments appears in each department row.
          </p>
        </div>

        {dashboard.isPending ? (
          <p role="status" className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">Loading department data…</p>
        ) : dashboard.isError ? (
          <div role="alert" className="rounded-lg border border-destructive/40 bg-card p-6">
            <p className="text-sm text-destructive">{getApiErrorMessage(dashboard.error, "Could not load department data.")}</p>
            <Button className="mt-3" variant="outline" onClick={() => void dashboard.refetch()}>Retry</Button>
          </div>
        ) : dashboard.data ? (
          <>
            <section aria-labelledby="department-account-summary" className="space-y-3">
              <h2 id="department-account-summary" className="text-lg font-semibold">Accounts in scope</h2>
              <dl className="flex flex-wrap border-y">
                <SummaryItem label="Total distinct users" value={dashboard.data.totalUsers} />
                {dashboard.data.statuses.map((status) => (
                  <SummaryItem key={status.key} label={status.label} value={status.count} />
                ))}
              </dl>
            </section>

            <section aria-labelledby="department-breakdown" className="space-y-3">
              <h2 id="department-breakdown" className="text-lg font-semibold">Users by department</h2>
              {dashboard.data.departments.length === 0 ? (
                <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">No departments are available in your assigned scope.</p>
              ) : (
                <div className="overflow-x-auto border-y">
                  <table className="w-full min-w-[34rem] text-left text-sm">
                    <thead className="border-b text-xs text-muted-foreground">
                      <tr><th scope="col" className="px-4 py-3 font-medium">Department</th><th scope="col" className="px-4 py-3 text-right font-medium">Users</th><th scope="col" className="px-4 py-3 text-right font-medium">Action</th></tr>
                    </thead>
                    <tbody>
                      {dashboard.data.departments.map((department) => (
                        <tr key={department.key} className="border-b last:border-0">
                          <th scope="row" className="px-4 py-3 font-medium">{department.label}</th>
                          <td className="px-4 py-3 text-right tabular-nums">{department.count.toLocaleString()}</td>
                          <td className="px-4 py-3 text-right">
                            <Button asChild variant="outline" size="sm">
                              <Link to={"/department-users?departmentId=" + encodeURIComponent(department.key)}>View members</Link>
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            <p className="text-xs text-muted-foreground">
              Generated {new Date(dashboard.data.generatedAt).toLocaleString()}.
            </p>
          </>
        ) : null}
      </div>
    </PageScaffold>
  );
}

function SummaryItem({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-[145px] flex-1 border-r border-b px-4 py-3 first:pl-0 last:border-r-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums">{value.toLocaleString()}</dd>
    </div>
  );
}
