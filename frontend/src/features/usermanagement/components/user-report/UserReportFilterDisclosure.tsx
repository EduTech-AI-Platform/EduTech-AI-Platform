import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { UserReportCriteria } from "../../types/user-report";

const COMPACT_FILTER_QUERY = "(max-width: 600px)";

function matchesCompactFilterViewport() {
  if (typeof window === "undefined") return false;
  return typeof window.matchMedia === "function"
    ? window.matchMedia(COMPACT_FILTER_QUERY).matches
    : window.innerWidth <= 600;
}

function countActiveFilters(criteria: UserReportCriteria) {
  return [
    criteria.departmentId,
    criteria.roleId,
    criteria.status,
    criteria.userType,
    criteria.setupCompleted,
    criteria.setupWaitingOverDays,
    criteria.loginActivityFilter,
    criteria.createdFrom,
    criteria.createdTo,
    criteria.search?.trim(),
  ].filter(value => value !== undefined && value !== null && value !== "").length;
}

export function UserReportFilterDisclosure({ criteria, children }: { criteria: UserReportCriteria; children: ReactNode }) {
  const initiallyCompact = matchesCompactFilterViewport();
  const [compactLayout, setCompactLayout] = useState(initiallyCompact);
  const [open, setOpen] = useState(!initiallyCompact);

  useEffect(() => {
    const media = window.matchMedia(COMPACT_FILTER_QUERY);
    const syncLayout = () => {
      setCompactLayout(media.matches);
      setOpen(!media.matches);
    };
    syncLayout();
    media.addEventListener("change", syncLayout);
    return () => media.removeEventListener("change", syncLayout);
  }, []);

  if (!compactLayout) return <>{children}</>;

  return <details className="ur-filter-disclosure" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary><span>Filters</span><span className="ur-filter-summary-meta"><span className="ur-filter-count">{countActiveFilters(criteria)} active</span>
      <ChevronDown aria-hidden="true" className={`size-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
    </span></summary>
    {children}
  </details>;
}
