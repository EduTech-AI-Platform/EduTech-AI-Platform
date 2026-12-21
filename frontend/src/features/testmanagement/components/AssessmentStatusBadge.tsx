import { Badge } from "@/shared/components/ui/badge";
import type { AssessmentStatus } from "@/features/testmanagement/types";

const labels: Record<string, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  CLOSED: "Closed",
  ARCHIVED: "Archived",
};

export function AssessmentStatusBadge({ status }: { status: AssessmentStatus }) {
  const className = status === "PUBLISHED"
    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
    : status === "DRAFT"
      ? "border-amber-200 bg-amber-50 text-amber-800"
      : "border-slate-200 bg-slate-100 text-slate-700";

  return <Badge variant="outline" className={className}>{labels[status] ?? status}</Badge>;
}
