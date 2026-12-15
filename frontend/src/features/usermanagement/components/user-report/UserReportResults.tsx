import type { UserReportGroup, UserReportRow } from "../../types/user-report";

export function UserReportResults({ rows, mode = "overview" }: { rows: UserReportRow[]; mode?: "overview" | "onboarding" }) {
  return <div className="ur-table-scroll"><table><caption className="sr-only">{mode === "onboarding" ? "Onboarding follow-up accounts" : "Account inventory details"}</caption><thead><tr>
    {mode === "onboarding"
      ? ["Account", "Name / email", "Account status", "Setup status", "Account created", "Setup completed", "Department"].map(t => <th key={t}>{t}</th>)
      : ["Account", "Name / email", "User type", "Status", "Departments", "Active roles", "Created", "Setup completed"].map(t => <th key={t}>{t}</th>)}
  </tr></thead><tbody>{rows.map(r => <tr key={r.id}>
    <td>{r.account || "—"}</td><td><span className="font-medium">{[r.firstName, r.lastName].filter(Boolean).join(" ") || "—"}</span><span className="ur-subline">{r.email}</span></td>
    {mode === "onboarding"
      ? <><td>{r.status}</td><td>{r.accountSetupCompletedAt ? "Completed" : "Waiting"}</td><td>{r.createdAt?.replace("T", " ").slice(0, 16) || "—"}</td><td>{r.accountSetupCompletedAt ? r.accountSetupCompletedAt.replace("T", " ").slice(0, 16) : "—"}</td><td>{r.departments.join(", ") || "—"}</td></>
      : <><td>{r.userType || "STAFF"}</td><td>{r.status}</td><td>{r.departments.join(", ") || "—"}</td><td>{r.roles.join(", ") || "—"}</td>
        <td>{r.createdAt?.replace("T", " ").slice(0, 16) || "—"}</td><td>{r.accountSetupCompletedAt ? "Completed" : "Not completed"}</td></>}
  </tr>)}</tbody></table></div>;
}
export function UserReportSummaryTable({ groups, label }: { groups: UserReportGroup[]; label: string }) {
  return <div className="ur-table-scroll"><table className="ur-summary-table"><caption className="sr-only">{label} report</caption>
    <thead><tr><th>{label}</th><th className="ur-number">Distinct users</th></tr></thead>
    <tbody>{groups.map(g => <tr key={g.key}><td>{g.label}</td><td className="ur-number">{g.count.toLocaleString()}</td></tr>)}</tbody>
  </table></div>;
}
