import { CalendarDays, GraduationCap, UserCheck, Users } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import type { TeachingClass } from "@/features/usermanagement/types/managed-trainee";
import { CLASS_STATUS_DISPLAY, formatClassPeriod, formatStaffRoles } from "./managed-trainee.utils";

interface TeachingClassOverviewProps {
  trainingClass: TeachingClass;
  /** Optional context line, e.g. the selected instructor on the admin page. */
  subtitle?: React.ReactNode;
}

export function TeachingClassOverview({ trainingClass, subtitle }: TeachingClassOverviewProps) {
  const status = CLASS_STATUS_DISPLAY[trainingClass.status];
  return (
    <div className="p-4 border-b bg-gradient-to-r from-muted/30 via-background to-muted/20 shrink-0">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 className="text-xl font-bold text-foreground tracking-tight">{trainingClass.name}</h2>
        <Badge variant="outline" className="font-mono text-xs">
          {trainingClass.code}
        </Badge>
        <Badge variant="outline" className={`text-[10px] uppercase font-semibold px-2 py-0 ${status?.className ?? ""}`}>
          {status?.label ?? trainingClass.status}
        </Badge>
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-muted-foreground">
        {subtitle && (
          <span className="flex items-center gap-1">
            <GraduationCap className="h-3.5 w-3.5 text-primary/70" />
            {subtitle}
          </span>
        )}
        <span className="flex items-center gap-1">
          <UserCheck className="h-3.5 w-3.5 text-primary/70" />
          <span>{formatStaffRoles(trainingClass.myRoles)}</span>
        </span>
        <span className="flex items-center gap-1">
          <CalendarDays className="h-3.5 w-3.5 text-primary/70" />
          <span>{formatClassPeriod(trainingClass)}</span>
        </span>
        <span className="flex items-center gap-1 font-medium text-foreground">
          <Users className="h-3.5 w-3.5 text-primary" />
          <span>{trainingClass.traineeCount} active / enrolled trainee(s)</span>
        </span>
      </div>
    </div>
  );
}
