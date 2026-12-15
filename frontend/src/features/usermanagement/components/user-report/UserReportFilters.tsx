import type { FormEvent } from "react";
import type { UserReportCriteria, UserReportOptions } from "../../types/user-report";
import type { UserStatus, UserType } from "../../types/user";
import { Button } from "@/shared/components/ui/button";

export function UserReportFilters({ value, onChange, onApply, onReset, options, pending, error, batchMode = false, reportMode = "general" }: {
  value: UserReportCriteria; onChange: (criteria: UserReportCriteria) => void; onApply: () => void; onReset: () => void;
  options?: UserReportOptions; pending: boolean; error?: string; batchMode?: boolean; reportMode?: "general" | "overview" | "onboarding" | "lifecycle" | "loginActivity";
}) {
  const update = <K extends keyof UserReportCriteria>(key: K, next: UserReportCriteria[K]) => onChange({ ...value, [key]: next });
  const submit = (event: FormEvent) => { event.preventDefault(); onApply(); };
  return <form className="ur-filters" aria-label="Report filters" onSubmit={submit}>
    <div className="ur-filter-grid">
      <label>Department<select id="user-report-department" name="departmentId" value={value.departmentId ?? ""} onChange={e => update("departmentId", e.target.value ? Number(e.target.value) : undefined)}>
        <option value="">All permitted departments</option>{options?.departments.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select></label>
      {!batchMode && <>{reportMode !== "onboarding" && <label>Role<select id="user-report-role" name="roleId" value={value.roleId ?? ""} onChange={e => update("roleId", e.target.value ? Number(e.target.value) : undefined)}>
        <option value="">All permitted roles</option>{options?.roles.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select></label>}
      <label>{reportMode === "lifecycle" ? "Transition to status" : reportMode === "loginActivity" ? "Current account status" : "Account status"}<select id="user-report-status" name="status" value={value.status ?? ""} onChange={e => update("status", (e.target.value || undefined) as UserStatus | undefined)}>
        <option value="">{reportMode === "lifecycle" ? "Any destination status" : "All statuses"}</option>{["INVITED", "ACTIVE", "LOCKED", "SUSPENDED", "DEACTIVATED"].map(s => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>)}
      </select></label>
      <label>User type<select id="user-report-user-type" name="userType" value={value.userType ?? ""} onChange={e => update("userType", (e.target.value || undefined) as UserType | undefined)}>
        <option value="">All user types</option><option value="STAFF">Staff</option><option value="TRAINEE">Trainee</option><option value="INSTRUCTOR">Instructor</option>
      </select></label>
      {reportMode !== "overview" && reportMode !== "lifecycle" && reportMode !== "loginActivity" && <><label>Account setup<select id="user-report-setup-completed" name="setupCompleted" value={value.setupCompleted === undefined ? "" : String(value.setupCompleted)} onChange={e => update("setupCompleted", e.target.value === "" ? undefined : e.target.value === "true")}>
        <option value="">All accounts</option><option value="true">Completed</option><option value="false">Not completed</option>
      </select></label>
      <label>Invited accounts waiting for setup<select id="user-report-setup-waiting-days" name="setupWaitingOverDays" value={value.setupWaitingOverDays ?? ""}
        onChange={event => update("setupWaitingOverDays", event.target.value === "7" ? 7 : event.target.value === "30" ? 30 : undefined)}>
        <option value="">Any waiting time</option><option value="7">Over 7 days</option><option value="30">Over 30 days</option>
      </select></label></>}
      </>}
      {reportMode === "loginActivity" && <label>Login activity<select id="user-report-login-activity-filter" name="loginActivityFilter" value={value.loginActivityFilter ?? ""}
        onChange={event => update("loginActivityFilter", (event.target.value || undefined) as UserReportCriteria["loginActivityFilter"])}>
        <option value="">All activity histories</option><option value="NO_SUCCESS">No successful sign-in since rollout</option>
        <option value="OVER_30">Last sign-in over 30 days ago</option><option value="OVER_60">Last sign-in over 60 days ago</option><option value="OVER_90">Last sign-in over 90 days ago</option>
      </select></label>}
      <label>{reportMode === "lifecycle" ? "Occurred from" : reportMode === "loginActivity" ? "Activity from" : "Created from"}<input id="user-report-created-from" name="createdFrom" type="date" value={value.createdFrom ?? ""} onChange={e => update("createdFrom", e.target.value || undefined)} /></label>
      <label>{reportMode === "lifecycle" ? "Occurred through" : reportMode === "loginActivity" ? "Activity through" : "Created through"}<input id="user-report-created-to" name="createdTo" type="date" value={value.createdTo ?? ""} onChange={e => update("createdTo", e.target.value || undefined)} /></label>
      <label className="ur-search">{batchMode ? "Search source filename" : "Search users"}<input id="user-report-search" name="search" type="search" maxLength={200} placeholder={batchMode ? "Import filename" : "User code, name or email"} value={value.search ?? ""} onChange={e => update("search", e.target.value || undefined)} /></label>
    </div>
    <div className="ur-filter-footer">
      <label className="ur-checkbox"><input id="user-report-include-descendants" name="includeDescendants" type="checkbox" checked={value.includeDescendants} onChange={e => update("includeDescendants", e.target.checked)} />Include subdepartments</label>
      <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={onReset}>Clear filters</Button><Button type="submit" disabled={pending}>{pending ? "Loading…" : "View report"}</Button></div>
    </div>
    <p className="ur-help">Date filters use Vietnam time. {batchMode ? "Dates refer to batch creation; scoped reports include only your own batches." : reportMode === "onboarding" ? "Waiting thresholds include invited accounts without a setup completion timestamp, based on account creation date." : reportMode === "overview" ? "Review current account status, department, type, and active roles. Deactivated accounts are included unless filtered out." : reportMode === "lifecycle" ? "Dates refer to recorded transition time. Department and role filters use current account memberships and assignments; history starts at rollout with no backfill." : reportMode === "loginActivity" ? "Dates limit successful and failed sign-in counts; all matching accounts remain visible, including zero-count accounts. History before rollout is marked unknown. Refresh is excluded." : "Deactivated accounts are included unless filtered out."}</p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </form>;
}
