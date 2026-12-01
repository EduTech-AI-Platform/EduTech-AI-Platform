import type { FormEvent } from "react";
import type { UserReportCriteria, UserReportOptions } from "../../types/user-report";
import type { UserStatus } from "../../types/user";
import { Button } from "@/shared/components/ui/button";

export function UserReportFilters({ value, onChange, onApply, onReset, options, pending, error }: {
  value: UserReportCriteria; onChange: (criteria: UserReportCriteria) => void; onApply: () => void; onReset: () => void;
  options?: UserReportOptions; pending: boolean; error?: string;
}) {
  const update = <K extends keyof UserReportCriteria>(key: K, next: UserReportCriteria[K]) => onChange({ ...value, [key]: next });
  const submit = (event: FormEvent) => { event.preventDefault(); onApply(); };
  return <form className="ur-filters" aria-label="Report filters" onSubmit={submit}>
    <div className="ur-filter-grid">
      <label>Department<select value={value.departmentId ?? ""} onChange={e => update("departmentId", e.target.value ? Number(e.target.value) : undefined)}>
        <option value="">All permitted departments</option>{options?.departments.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select></label>
      <label>Role<select value={value.roleId ?? ""} onChange={e => update("roleId", e.target.value ? Number(e.target.value) : undefined)}>
        <option value="">All permitted roles</option>{options?.roles.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select></label>
      <label>Account status<select value={value.status ?? ""} onChange={e => update("status", (e.target.value || undefined) as UserStatus | undefined)}>
        <option value="">All statuses</option>{["INVITED", "ACTIVE", "LOCKED", "SUSPENDED", "DEACTIVATED"].map(s => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>)}
      </select></label>
      <label>Account setup<select value={value.setupCompleted === undefined ? "" : String(value.setupCompleted)} onChange={e => update("setupCompleted", e.target.value === "" ? undefined : e.target.value === "true")}>
        <option value="">All accounts</option><option value="true">Completed</option><option value="false">Not completed</option>
      </select></label>
      <label>Created from<input type="date" value={value.createdFrom ?? ""} onChange={e => update("createdFrom", e.target.value || undefined)} /></label>
      <label>Created through<input type="date" value={value.createdTo ?? ""} onChange={e => update("createdTo", e.target.value || undefined)} /></label>
      <label className="ur-search">Search users<input type="search" maxLength={200} placeholder="User code, name or email" value={value.search ?? ""} onChange={e => update("search", e.target.value || undefined)} /></label>
    </div>
    <div className="ur-filter-footer">
      <label className="ur-checkbox"><input type="checkbox" checked={value.includeDescendants} onChange={e => update("includeDescendants", e.target.checked)} />Include subdepartments</label>
      <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={onReset}>Clear filters</Button><Button type="submit" disabled={pending}>{pending ? "Loading…" : "View report"}</Button></div>
    </div>
    <p className="ur-help">Date filters use Vietnam time. Deactivated accounts are included unless filtered out.</p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </form>;
}
