import { Badge } from "@/shared/components/ui/badge";
import { cn } from "@/shared/lib/utils";
import type { ClassStatus } from "../types/training-class.types";
import { TRAINING_CLASS_STATUS } from "../utils/training-class.utils";

interface TrainingClassStatusBadgeProps {
  status: ClassStatus;
  className?: string;
}

export function TrainingClassStatusBadge({ status, className }: TrainingClassStatusBadgeProps) {
  const display = TRAINING_CLASS_STATUS[status];
  return (
    <Badge variant="outline" className={cn("rounded-md px-2.5 py-1 font-semibold", display.className, className)}>
      {display.label}
    </Badge>
  );
}
