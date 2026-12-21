import { Badge } from "@/shared/components/ui/badge";
import { cn } from "@/shared/lib/utils";
import { STATUS_PRESENTATION, TONE_CLASSES } from "../constants/interview.constants";
import type { InterviewStatus } from "../types/interview.types";

interface InterviewStatusBadgeProps {
    status: InterviewStatus;
    className?: string;
}

export function InterviewStatusBadge({ status, className }: InterviewStatusBadgeProps) {
    const presentation = STATUS_PRESENTATION[status];
    return (
        <Badge variant="outline" title={presentation.meaning} className={cn(TONE_CLASSES[presentation.tone], className)}>
            {presentation.label}
        </Badge>
    );
}
