import { Badge } from "@/shared/components/ui/badge";
import type { CalendarStatus } from "../../types/calendar.types";

interface Props {
  status: CalendarStatus;
  className?: string;
}

export function CalendarStatusBadge({ status, className = "" }: Props) {
  switch (status) {
    case "ACTIVE":
      return (
        <Badge
          variant="outline"
          className={`bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 font-semibold px-2.5 py-0.5 rounded-full ${className}`}
        >
          ACTIVE
        </Badge>
      );
    case "DRAFT":
      return (
        <Badge
          variant="outline"
          className={`bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800 font-semibold px-2.5 py-0.5 rounded-full ${className}`}
        >
          DRAFT
        </Badge>
      );
    case "INACTIVE":
    default:
      return (
        <Badge
          variant="outline"
          className={`bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700 font-semibold px-2.5 py-0.5 rounded-full ${className}`}
        >
          INACTIVE
        </Badge>
      );
  }
}
