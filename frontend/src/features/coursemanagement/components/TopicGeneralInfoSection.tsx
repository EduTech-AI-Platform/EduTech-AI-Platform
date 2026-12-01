import { Edit } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import type { TopicDetailDTO } from "../types/topic.types";

interface TopicGeneralInfoSectionProps {
  topic: TopicDetailDTO;
  totalSessions?: number;
  canEdit?: boolean;
  onEdit?: () => void;
}

export function TopicGeneralInfoSection({
  topic,
  totalSessions,
  canEdit = false,
  onEdit,
}: TopicGeneralInfoSectionProps) {
  const passCriteriaText =
    topic.passCriteriaNote ||
    (topic.passingScore
      ? `Total topic GPA >= ${topic.passingScore}/10`
      : "Total topic GPA >= 6/10");

  const reTestNumberText =
    topic.maxRetakeCount !== undefined && topic.maxRetakeCount !== null
      ? `${topic.maxRetakeCount} Times`
      : "2 Times";

  const rows = [
    { label: "Code", value: topic.code },
    { label: "Name", value: topic.name },
    { label: "Version", value: topic.version || "1.0" },
    {
      label: "Technical Group",
      value: topic.technicalGroupName || topic.technicalGroupCode || "-",
    },
    { label: "Total Session/Day", value: totalSessions ?? "—" },
    { label: "Pass Criteria", value: passCriteriaText },
    { label: "Re-Test Number", value: reTestNumberText },
  ];

  return (
    <div className="w-full h-full flex flex-col space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold text-foreground tracking-tight">
          1. General Info
        </h3>
        {canEdit && onEdit && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onEdit}
            className="h-7 px-2.5 text-xs text-muted-foreground hover:text-primary gap-1.5 rounded-md border border-border/50 hover:bg-muted/60 transition-all"
            title="Edit General Information"
          >
            <Edit className="h-3.5 w-3.5" />
            <span>Edit</span>
          </Button>
        )}
      </div>

      <div className="rounded-lg border overflow-hidden text-sm divide-y bg-card shadow-xs flex-1 flex flex-col justify-between">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-[160px_1fr] sm:grid-cols-[180px_1fr] transition-colors flex-1 min-h-[38px]"
          >
            <div className="py-2.5 px-4 bg-muted/30 font-bold text-foreground border-r flex items-center">
              {row.label}
            </div>
            <div className="py-2.5 px-4 font-normal text-foreground flex items-center">
              {row.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
