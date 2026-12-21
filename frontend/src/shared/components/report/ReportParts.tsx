import type { ReactNode } from "react";
import { Button } from "@/shared/components/ui/button";
import type { ReportGroup } from "./types";

export function ReportPurpose({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section className="ur-report-purpose" aria-labelledby={id}>
    <h2 id={id}>{title}</h2>
    <p>{children}</p>
  </section>;
}

export function ReportKpis({ label, items }: { label: string; items: { label: string; value: ReactNode }[] }) {
  return <dl className="ur-onboarding-kpis" aria-label={label}>
    {items.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
  </dl>;
}

export function ReportViewSwitch<T extends string>({ views, value, onChange }: { views: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void }) {
  return <div className="ur-view-switch" role="group" aria-label="Report view">{views.map(([key, label]) =>
    <Button type="button" variant={value === key ? "secondary" : "ghost"} key={key} aria-pressed={value === key} onClick={() => onChange(key)}>{label}</Button>)}</div>;
}

export function ReportTable({ caption, headers, children }: { caption: string; headers: string[]; children: ReactNode }) {
  return <div className="ur-table-scroll"><table><caption className="sr-only">{caption}</caption><thead><tr>
    {headers.map(header => <th key={header}>{header}</th>)}
  </tr></thead><tbody>{children}</tbody></table></div>;
}

export function ReportSummaryTable({ groups, label, countLabel = "Distinct users" }: { groups: ReportGroup[]; label: string; countLabel?: string }) {
  return <div className="ur-table-scroll"><table className="ur-summary-table"><caption className="sr-only">{label} report</caption>
    <thead><tr><th>{label}</th><th className="ur-number">{countLabel}</th></tr></thead>
    <tbody>{groups.map(g => <tr key={g.key}><td>{g.label}</td><td className="ur-number">{g.count.toLocaleString()}</td></tr>)}</tbody>
  </table></div>;
}

export function ReportPagination({ page, totalPages, pending, onPage }: { page: number; totalPages: number; pending: boolean; onPage: (page: number) => void }) {
  return <div className="ur-pagination"><span>Page {page + 1} of {totalPages}</span>
    <Button variant="outline" disabled={page === 0 || pending} onClick={() => onPage(page - 1)}>Previous</Button>
    <Button variant="outline" disabled={page + 1 >= totalPages || pending} onClick={() => onPage(page + 1)}>Next</Button></div>;
}
