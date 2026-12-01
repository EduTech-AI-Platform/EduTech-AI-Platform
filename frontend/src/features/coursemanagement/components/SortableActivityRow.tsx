import { memo } from "react";
import { CSS } from "@dnd-kit/utilities";
import { useSortable } from "@dnd-kit/sortable";
import { GripVertical } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { RowActionsMenu } from "./RowActionsMenu";
import type { TopicActivitySummaryDTO } from "../types/topic-activity.types";

interface SortableActivityRowProps {
  activity: TopicActivitySummaryDTO;
  sessionId: number;
  computedSessionNo: number;
  activityIndex: number;
  onEditActivity: (activity: TopicActivitySummaryDTO) => void;
  onDeleteActivity: (activityId: number) => void;
  disabled?: boolean;
}

function SortableActivityRowComponent({
  activity,
  sessionId,
  computedSessionNo,
  activityIndex,
  onEditActivity,
  onDeleteActivity,
  disabled = false,
}: SortableActivityRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `activity-${activity.id}`,
    data: {
      type: "activity",
      activity,
      sessionId,
    },
    disabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };

  const durationHours = (activity.durationMinutes / 60).toFixed(1).replace(/\.0$/, "");

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={`border-b border-border/40 transition-colors hover:bg-muted/30 ${
        isDragging ? "bg-muted/50 shadow-sm z-20" : ""
      }`}
    >
      {/* Grip & STT */}
      <td className="py-2.5 pl-4 pr-2 w-16 whitespace-nowrap text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          {!disabled && (
            <button
              type="button"
              className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-muted text-muted-foreground/70 hover:text-foreground touch-none focus-visible:ring-1 focus-visible:outline-none"
              title="Drag to reorder activity"
              {...attributes}
              {...listeners}
              ref={setActivatorNodeRef}
              onClick={(e) => e.stopPropagation()}
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
          )}
          <span className="font-mono font-medium">
            {computedSessionNo}.{activityIndex + 1}
          </span>
        </div>
      </td>

      {/* Content */}
      <td className="py-2.5 px-3 min-w-[220px] max-w-[340px]">
        <div className="text-sm font-medium text-foreground line-clamp-2" title={activity.content}>
          {activity.content}
        </div>
      </td>

      {/* Learning Objectives */}
      <td className="py-2.5 px-3 min-w-[180px] max-w-[280px]">
        {activity.learningObjectives ? (
          <div
            className="text-xs text-muted-foreground line-clamp-2"
            title={activity.learningObjectives}
          >
            {activity.learningObjectives}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground/50 italic">—</span>
        )}
      </td>

      {/* Delivery Type */}
      <td className="py-2.5 px-3 whitespace-nowrap w-32">
        <Badge variant="outline" className="text-xs font-normal bg-background">
          {activity.deliveryTypeName || activity.deliveryTypeCode || "—"}
        </Badge>
      </td>

      {/* Duration */}
      <td className="py-2.5 px-3 whitespace-nowrap w-24 text-xs font-mono text-muted-foreground">
        {durationHours}h ({activity.durationMinutes}m)
      </td>

      {/* Training Format */}
      <td className="py-2.5 px-3 whitespace-nowrap w-28">
        <span className="inline-flex items-center text-xs text-muted-foreground">
          {activity.trainingFormatName || activity.trainingFormatCode || "—"}
        </span>
      </td>

      {/* Materials & Logistics Note */}
      <td className="py-2.5 px-3 min-w-[140px] max-w-[240px]">
        {activity.materialsNote ? (
          <div className="text-xs text-muted-foreground line-clamp-1" title={activity.materialsNote}>
            {activity.materialsNote}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground/40 italic">—</span>
        )}
      </td>

      {/* Row Actions Menu */}
      <td className="py-2.5 pr-4 pl-2 whitespace-nowrap w-12 text-right">
        <RowActionsMenu
          level="activity"
          onEdit={() => onEditActivity(activity)}
          onDelete={() => onDeleteActivity(activity.id)}
          disabled={disabled}
        />
      </td>
    </tr>
  );
}

export const SortableActivityRow = memo(SortableActivityRowComponent);
