import { useMemo, memo } from "react";
import { CSS } from "@dnd-kit/utilities";
import { useSortable, SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useDroppable } from "@dnd-kit/core";
import { GripVertical, Plus } from "lucide-react";
import { SortableActivityRow } from "./SortableActivityRow";
import { RowActionsMenu } from "./RowActionsMenu";
import type { TopicOutlineSession, TopicActivitySummaryDTO } from "../types/topic-activity.types";

interface SortableSessionBodyProps {
  session: TopicOutlineSession;
  chapterId: number;
  chapterName: string;
  computedSessionNo: number;
  onAddActivity: (sessionId: number, computedSessionNo: number, chapterName: string) => void;
  onEditActivity: (activity: TopicActivitySummaryDTO, computedSessionNo: number, chapterName: string) => void;
  onDeleteActivity: (activityId: number) => void;
  onDeleteSession: (sessionId: number) => void;
  disabled?: boolean;
}

function SortableSessionBodyComponent({
  session,
  chapterId,
  chapterName,
  computedSessionNo,
  onAddActivity,
  onEditActivity,
  onDeleteActivity,
  onDeleteSession,
  disabled = false,
}: SortableSessionBodyProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `session-${session.id}`,
    data: {
      type: "session",
      session,
      chapterId,
    },
    disabled,
  });

  const { setNodeRef: setEmptyDropRef, isOver: isOverEmptyDrop } = useDroppable({
    id: `session-dropzone-${session.id}`,
    data: {
      type: "session-dropzone",
      sessionId: session.id,
      chapterId,
    },
    disabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const activityIds = useMemo(
    () => (session.activities || []).map((a) => `activity-${a.id}`),
    [session.activities],
  );

  const totalSessionMinutes = useMemo(
    () => (session.activities || []).reduce((acc, a) => acc + (a.durationMinutes || 0), 0),
    [session.activities],
  );
  const totalSessionHours = (totalSessionMinutes / 60).toFixed(1).replace(/\.0$/, "");

  const activityCount = session.activities?.length || 0;

  return (
    <tbody
      ref={setNodeRef}
      style={style}
      className={`border-b-2 border-border/60 transition-colors ${
        isDragging ? "bg-muted/40" : "bg-card"
      }`}
    >
      {/* Session Header Row */}
      <tr className="bg-muted/40 border-y border-border/50 text-foreground">
        <td colSpan={7} className="py-2 pl-3 pr-2">
          <div className="flex items-center gap-2">
            {!disabled && (
              <button
                type="button"
                className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-muted text-muted-foreground/70 hover:text-foreground touch-none focus-visible:ring-1 focus-visible:outline-none"
                title="Drag to reorder session"
                {...attributes}
                {...listeners}
                ref={setActivatorNodeRef}
                onClick={(e) => e.stopPropagation()}
              >
                <GripVertical className="h-4 w-4" />
              </button>
            )}

            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm tracking-tight text-foreground">
                Session {computedSessionNo}
              </span>
              <span className="text-xs text-muted-foreground">
                · {activityCount} {activityCount === 1 ? "activity" : "activities"}
                {totalSessionMinutes > 0 && ` · ${totalSessionHours}h (${totalSessionMinutes}m)`}
              </span>
            </div>
          </div>
        </td>

        <td className="py-2 pr-4 pl-2 text-right">
          <RowActionsMenu
            level="session"
            title={String(computedSessionNo)}
            itemCountInfo={`${activityCount} activities`}
            onDelete={() => onDeleteSession(session.id)}
            disabled={disabled}
          />
        </td>
      </tr>

      {/* Activity Rows */}
      <SortableContext items={activityIds} strategy={verticalListSortingStrategy}>
        {(session.activities || []).map((activity, idx) => (
          <SortableActivityRow
            key={activity.id}
            activity={activity}
            sessionId={session.id}
            computedSessionNo={computedSessionNo}
            activityIndex={idx}
            onEditActivity={(act) => onEditActivity(act, computedSessionNo, chapterName)}
            onDeleteActivity={onDeleteActivity}
            disabled={disabled}
          />
        ))}
      </SortableContext>

      {/* Empty Dropzone when session has no activities */}
      {activityCount === 0 && (
        <tr ref={setEmptyDropRef}>
          <td colSpan={8} className="py-4 px-6 text-center">
            <div
              className={`rounded-md border border-dashed py-3 px-4 text-xs transition-colors ${
                isOverEmptyDrop
                  ? "border-primary bg-primary/5 text-primary font-medium"
                  : "border-border/60 text-muted-foreground bg-muted/10"
              }`}
            >
              No activities in this session yet. Drop an activity here or add one below.
            </div>
          </td>
        </tr>
      )}

      {/* Inline + Add Activity Row */}
      {!disabled && (
        <tr className="border-b border-border/20">
          <td colSpan={8} className="py-1.5 px-4">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddActivity(session.id, computedSessionNo, chapterName);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors py-1 px-2 rounded-md hover:bg-muted/50 font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add activity to Session {computedSessionNo}</span>
            </button>
          </td>
        </tr>
      )}
    </tbody>
  );
}

export const SortableSessionBody = memo(SortableSessionBodyComponent);
