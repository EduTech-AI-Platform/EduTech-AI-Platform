import { GraduationCap, RefreshCw } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { TooltipWrapper } from "@/shared/components/datatable/common/TooltipWrapper";
import { HierarchySidebar } from "@/shared/components/hierarchy";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  MANAGED_CLASS_STATUS_OPTIONS,
  type TeachingClass,
} from "@/features/usermanagement/types/managed-trainee";
import { CLASS_STATUS_DISPLAY, formatStaffRoles, type ClassStatusFilter } from "./managed-trainee.utils";

interface TeachingClassSidebarProps {
  classes: TeachingClass[];
  loading?: boolean;
  error?: boolean;
  selectedClassId: number | null;
  onSelect: (classId: number | null) => void;
  statusFilter: ClassStatusFilter;
  onStatusFilterChange: (value: ClassStatusFilter) => void;
  onRefresh: () => void;
  emptyMessage?: string;
  className?: string;
}

/** Left column: classes the instructor teaches, reusing the shared HierarchySidebar as a flat list. */
export function TeachingClassSidebar({
  classes,
  loading,
  error,
  selectedClassId,
  onSelect,
  statusFilter,
  onStatusFilterChange,
  onRefresh,
  emptyMessage = "No classes found",
  className,
}: TeachingClassSidebarProps) {
  return (
    <HierarchySidebar<TeachingClass>
      title="Classes"
      icon={GraduationCap}
      count={classes.length}
      headerActions={
        <div className="flex items-center gap-1">
          <Select value={statusFilter} onValueChange={(value) => onStatusFilterChange(value as ClassStatusFilter)}>
            <SelectTrigger size="sm" className="h-7 w-[104px] text-xs" aria-label="Class status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MANAGED_CLASS_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
              <SelectItem value="ALL">All</SelectItem>
            </SelectContent>
          </Select>
          <TooltipWrapper content="Refresh classes">
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={onRefresh}>
              <RefreshCw className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
          </TooltipWrapper>
        </div>
      }
      searchPlaceholder="Search classes..."
      items={classes}
      getId={(item) => item.classId}
      getLabel={(item) => item.code}
      searchFilter={(item, term) =>
        Boolean(item.code?.toLowerCase().includes(term) || item.name?.toLowerCase().includes(term))
      }
      selectedId={selectedClassId}
      onSelect={(id) => onSelect(id !== null ? Number(id) : null)}
      renderBadge={(item) => (
        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-muted text-muted-foreground shrink-0">
          {item.traineeCount}
        </span>
      )}
      renderSubtext={(item) => (
        <div className="mt-0.5 flex flex-col gap-0.5 text-[11px] text-muted-foreground">
          <span className="truncate">{item.name}</span>
          <div className="flex items-center justify-between gap-2">
            <span className="truncate">{formatStaffRoles(item.myRoles)}</span>
            <span
              className={`shrink-0 rounded border px-1 text-[10px] font-medium ${CLASS_STATUS_DISPLAY[item.status]?.className ?? ""}`}
            >
              {CLASS_STATUS_DISPLAY[item.status]?.label ?? item.status}
            </span>
          </div>
        </div>
      )}
      loading={loading}
      emptyMessage={error ? "Failed to load classes" : emptyMessage}
      className={className}
    />
  );
}
