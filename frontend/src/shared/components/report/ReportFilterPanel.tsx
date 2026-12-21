import type { FormEvent, ReactNode } from "react";
import { Button } from "@/shared/components/ui/button";

/** Filter card of a report page. The fields are the page's own; `options` sits beside the buttons. */
export function ReportFilterPanel({ children, options, help, error, pending, onApply, onReset }: {
  children: ReactNode; options?: ReactNode; help: ReactNode; error?: string; pending: boolean; onApply: () => void; onReset: () => void;
}) {
  const submit = (event: FormEvent) => { event.preventDefault(); onApply(); };
  return <form className="ur-filters" aria-label="Report filters" onSubmit={submit}>
    <div className="ur-filter-grid">{children}</div>
    <div className="ur-filter-footer">
      {options ?? <span />}
      <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={onReset}>Clear filters</Button><Button type="submit" disabled={pending}>{pending ? "Loading…" : "View report"}</Button></div>
    </div>
    <p className="ur-help">{help}</p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </form>;
}
