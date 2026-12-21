import { ReportTable } from "@/shared/components/report";
import type { UserReportRow } from "../../types/user-report";

export function UserReportResults({ rows, mode = "overview" }: { rows: UserReportRow[]; mode?: "overview" | "onboarding" }) {
  return <ReportTable caption={mode === "onboarding" ? "Onboarding follow-up accounts" : "Account inventory details"} headers={mode === "onboarding"
    ? ["Account", "Name / email", "Account status", "Setup status", "Account created", "Setup completed", "Department"]
    : ["Account", "Name / email", "User type", "Status", "Departments", "Active roles", "Created", "Setup completed"]}>
    {rows.map(r => <tr key={r.id}>
    <td>{r.account || "—"}</td><td><span className="font-medium">{[r.firstName, r.lastName].filter(Boolean).join(" ") || "—"}</span><span className="ur-subline">{r.email}</span></td>
    {mode === "onboarding"
      ? <><td>{r.status}</td><td>{r.accountSetupCompletedAt ? "Completed" : "Waiting"}</td><td>{r.createdAt?.replace("T", " ").slice(0, 16) || "—"}</td><td>{r.accountSetupCompletedAt ? r.accountSetupCompletedAt.replace("T", " ").slice(0, 16) : "—"}</td><td>{r.departments.join(", ") || "—"}</td></>
      : <><td>{r.userType || "STAFF"}</td><td>{r.status}</td><td>{r.departments.join(", ") || "—"}</td><td>{r.roles.join(", ") || "—"}</td>
        <td>{r.createdAt?.replace("T", " ").slice(0, 16) || "—"}</td><td>{r.accountSetupCompletedAt ? "Completed" : "Not completed"}</td></>}
  </tr>)}</ReportTable>;
}
