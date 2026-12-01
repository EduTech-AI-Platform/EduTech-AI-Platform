import React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, ChevronUp, GripVertical, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import type { TopicSummaryDTO } from "../types/topic.types";

interface SortableTopicItemProps {
  topic: TopicSummaryDTO;
  index: number;
  total: number;
  disabled?: boolean;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onRemove: (topicId: number) => void;
  onDropFromAvailable: (targetIndex: number, topicId: number) => void;
}

export function SortableTopicItem({
  topic,
  index,
  total,
  disabled = false,
  onMoveUp,
  onMoveDown,
  onRemove,
  onDropFromAvailable,
}: SortableTopicItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: topic.id, disabled });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 1,
    opacity: isDragging ? 0.6 : 1,
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const raw = e.dataTransfer.getData("application/json");
      if (raw) {
        const data = JSON.parse(raw);
        if (data && data.source === "AVAILABLE" && typeof data.id === "number") {
          onDropFromAvailable(index, data.id);
        }
      }
    } catch {
      // ignore parse error
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="relative pl-12 py-1 select-none"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Timeline Marker: exactly anchored at left-5, centered on the vertical line */}
      <div
        className={`absolute left-5 top-1/2 -translate-y-1/2 -translate-x-1/2 h-7 w-7 rounded-full text-xs font-bold flex items-center justify-center z-10 shadow-xs ring-4 ring-card transition-all ${
          isDragging
            ? "bg-primary text-primary-foreground ring-primary/30 scale-110"
            : "bg-foreground text-background"
        }`}
        aria-hidden="true"
      >
        {index + 1}
      </div>

      {/* Card Content */}
      <div
        className={`group flex items-center justify-between p-2.5 rounded-xl border bg-card gap-2 transition-all ${
          isDragging
            ? "ring-2 ring-primary ring-offset-2 shadow-xl border-primary scale-[1.01]"
            : "hover:border-primary/40 shadow-2xs"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 pr-1">
          {/* Grip Handle for @dnd-kit reordering */}
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            disabled={disabled}
            className="p-1 rounded-md text-muted-foreground/60 hover:text-foreground hover:bg-muted cursor-grab active:cursor-grabbing touch-none transition-colors shrink-0"
            title="Drag to reorder topic sequence"
            aria-label={`Reorder topic ${topic.name}`}
          >
            <GripVertical className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono text-xs font-bold text-foreground">
                [{topic.code}]
              </span>
              <span
                className="text-xs font-semibold text-foreground truncate"
                title={topic.name}
              >
                {topic.name}
              </span>
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              version: {topic.version || "1.0"}
            </div>
          </div>
        </div>

        {/* Action Buttons: Move Up, Move Down, Remove */}
        <div className="flex items-center gap-0.5 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            onClick={() => onMoveUp(index)}
            disabled={disabled || index === 0}
            title="Move up"
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            onClick={() => onMoveDown(index)}
            disabled={disabled || index === total - 1}
            title="Move down"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            onClick={() => onRemove(topic.id)}
            disabled={disabled}
            title="Remove topic"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
