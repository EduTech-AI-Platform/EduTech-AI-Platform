import { useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  pointerWithin,
  closestCenter,
  defaultDropAnimationSideEffects,
  type DropAnimation,
  type CollisionDetection,
  type DragStartEvent,
  type DragOverEvent,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { useDroppable } from "@dnd-kit/core";

const dropAnimationConfig: DropAnimation = {
  sideEffects: defaultDropAnimationSideEffects({
    styles: {
      active: {
        opacity: "0.4",
      },
    },
  }),
};

import {
  ChevronDown,
  Plus,
  BookOpen,
  GripVertical,
  Loader2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/shared/components/ui/tooltip";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/components/ui/collapsible";
import { Badge } from "@/shared/components/ui/badge";
import { toast } from "sonner";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { RowActionsMenu } from "./RowActionsMenu";
import { SortableSessionBody } from "./SortableSessionBody";
import type {
  TopicOutlineChapter,
  TopicOutlineSession,
  TopicActivitySummaryDTO,
} from "../types/topic-activity.types";
import type { TopicOutlineReorderPayload } from "../api/topic-outline.api";

interface TopicOutlineSectionProps {
  topicId?: number;
  chapters: TopicOutlineChapter[];
  readOnly?: boolean;
  onReorder?: (
    payload: TopicOutlineReorderPayload,
    finalOutline: TopicOutlineChapter[],
    dragStartSnapshot: TopicOutlineChapter[],
  ) => Promise<unknown> | void;
  onCreateChapter?: () => void;
  onEditChapter?: (chapter: TopicOutlineChapter) => void;
  onDeleteChapter?: (chapterId: number, chapterName: string) => void;
  onCreateSession?: (chapterId: number) => void;
  onDeleteSession?: (sessionId: number) => void;
  onCreateActivity?: (sessionId: number, computedSessionNo: number, chapterName: string) => void;
  onEditActivity?: (activity: TopicActivitySummaryDTO, computedSessionNo: number, chapterName: string) => void;
  onDeleteActivity?: (activityId: number) => void;
  onAiPreview?: () => void;
  isAiPreviewDisabled?: boolean;
  aiPreviewTooltip?: string;
}

// Droppable container for empty chapters
function EmptyChapterDropzone({
  chapterId,
  chapterName,
  onCreateSession,
  disabled,
}: {
  chapterId: number;
  chapterName: string;
  onCreateSession?: (chapterId: number) => void;
  disabled?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `chapter-empty-${chapterId}`,
    data: {
      type: "chapter-empty",
      chapterId,
    },
    disabled,
  });

  return (
    <div
      ref={setNodeRef}
      className={`p-6 text-center border border-dashed rounded-lg m-4 transition-colors ${
        isOver
          ? "border-primary bg-primary/5 text-primary"
          : "border-border/60 bg-muted/20 text-muted-foreground"
      }`}
    >
      <p className="text-sm font-medium mb-2">No sessions in chapter &ldquo;{chapterName}&rdquo; yet.</p>
      <p className="text-xs text-muted-foreground mb-4">
        Drop a session here, or add a new session to get started.
      </p>
      {!disabled && onCreateSession && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onCreateSession(chapterId)}
          className="gap-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Session
        </Button>
      )}
    </div>
  );
}

export function TopicOutlineSection({
  chapters,
  readOnly = false,
  onReorder,
  onCreateChapter,
  onEditChapter,
  onDeleteChapter,
  onCreateSession,
  onDeleteSession,
  onCreateActivity,
  onEditActivity,
  onDeleteActivity,
  onAiPreview,
  isAiPreviewDisabled = false,
  aiPreviewTooltip,
}: TopicOutlineSectionProps) {
  const [localOutline, setLocalOutline] = useState<TopicOutlineChapter[]>(chapters);
  const [openChapters, setOpenChapters] = useState<Record<number, boolean>>({});
  const [activeItem, setActiveItem] = useState<{
    id: string;
    type: "session" | "activity";
    session?: TopicOutlineSession;
    activity?: TopicActivitySummaryDTO;
  } | null>(null);

  const [showSavingBadge, setShowSavingBadge] = useState(false);
  // Snapshot taken at onDragStart, used for clean rollback on onDragCancel or API error
  const dragStartSnapshotRef = useRef<TopicOutlineChapter[]>(chapters);
  const hoverExpandTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Sync from props when not dragging. Because onReorder updates React Query cache immediately with finalOutline,
  // chapters from props is already the new data, avoiding any stale props glitch.
  useEffect(() => {
    if (!activeItem) {
      setLocalOutline(chapters);
      dragStartSnapshotRef.current = chapters;

      // Expand all chapters by default on initial load
      setOpenChapters((prev) => {
        const next = { ...prev };
        for (const ch of chapters) {
          if (next[ch.id] === undefined) {
            next[ch.id] = true;
          }
        }
        return next;
      });
    }
  }, [chapters, activeItem]);

  const toggleChapter = (chapterId: number) => {
    setOpenChapters((prev) => ({
      ...prev,
      [chapterId]: !prev[chapterId],
    }));
  };

  // Sensor configuration: PointerSensor requires 5px drag distance to avoid accidental drags
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // Calculate global continuous session numbers for instant display
  const computedSessionNumbers = useMemo(() => {
    const map = new Map<number, number>();
    let counter = 1;
    for (const chapter of localOutline) {
      for (const session of chapter.sessions || []) {
        map.set(session.id, counter++);
      }
    }
    return map;
  }, [localOutline]);

  // Total outline stats
  const totalSessions = computedSessionNumbers.size;
  const totalActivities = useMemo(() => {
    return localOutline.reduce(
      (sum, ch) =>
        sum +
        (ch.sessions || []).reduce(
          (sSum, sess) => sSum + (sess.activities || []).length,
          0,
        ),
      0,
    );
  }, [localOutline]);

  // Custom collision detection ensuring session drops only into session containers
  // and activity drops only into activity containers
  const collisionDetection: CollisionDetection = (args) => {
    const activeType = args.active.data.current?.type;

    if (activeType === "session") {
      const filteredContainers = args.droppableContainers.filter((container) => {
        const type = container.data.current?.type;
        return type === "session" || type === "chapter-empty";
      });

      const pointerCollisions = pointerWithin({
        ...args,
        droppableContainers: filteredContainers,
      });
      if (pointerCollisions.length > 0) return pointerCollisions;

      return closestCenter({
        ...args,
        droppableContainers: filteredContainers,
      });
    }

    if (activeType === "activity") {
      const filteredContainers = args.droppableContainers.filter((container) => {
        const type = container.data.current?.type;
        return type === "activity" || type === "session-dropzone";
      });

      const pointerCollisions = pointerWithin({
        ...args,
        droppableContainers: filteredContainers,
      });
      if (pointerCollisions.length > 0) return pointerCollisions;

      return closestCenter({
        ...args,
        droppableContainers: filteredContainers,
      });
    }

    return closestCenter(args);
  };

  const handleDragStart = (event: DragStartEvent) => {
    if (readOnly) return;
    const { active } = event;
    const type = active.data.current?.type as "session" | "activity";
    // Capture snapshot of outline before this drag begins for clean rollback on cancel or error
    dragStartSnapshotRef.current = JSON.parse(JSON.stringify(localOutline));

    if (type === "session") {
      setActiveItem({
        id: String(active.id),
        type: "session",
        session: active.data.current?.session,
      });
    } else if (type === "activity") {
      setActiveItem({
        id: String(active.id),
        type: "activity",
        activity: active.data.current?.activity,
      });
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeType = active.data.current?.type;
    const overType = over.data.current?.type;

    // Handle auto-expand chapter when dragging over collapsed chapter header
    if (hoverExpandTimerRef.current) {
      clearTimeout(hoverExpandTimerRef.current);
      hoverExpandTimerRef.current = null;
    }

    // 1. Moving Activity across sessions
    if (activeType === "activity") {
      const activeActivityId = active.data.current?.activity?.id;
      let targetSessionId: number | null = null;
      let targetActivityId: number | null = null;

      if (overType === "activity") {
        targetSessionId = over.data.current?.sessionId;
        targetActivityId = over.data.current?.activity?.id;
      } else if (overType === "session-dropzone") {
        targetSessionId = over.data.current?.sessionId;
      }

      if (!activeActivityId || !targetSessionId) return;

      setLocalOutline((prev) => {
        let sourceChapterIdx = -1;
        let sourceSessionIdx = -1;
        let activeActivityIdx = -1;
        let movedActivity: TopicActivitySummaryDTO | null = null;

        for (let c = 0; c < prev.length; c++) {
          for (let s = 0; s < prev[c].sessions.length; s++) {
            const aIdx = prev[c].sessions[s].activities.findIndex(
              (a) => a.id === activeActivityId,
            );
            if (aIdx !== -1) {
              sourceChapterIdx = c;
              sourceSessionIdx = s;
              activeActivityIdx = aIdx;
              movedActivity = prev[c].sessions[s].activities[aIdx];
              break;
            }
          }
          if (movedActivity) break;
        }

        if (!movedActivity) return prev;

        // Check if moving to a different session
        const currentSession = prev[sourceChapterIdx].sessions[sourceSessionIdx];
        if (currentSession.id === targetSessionId) {
          // Same session reordering is handled in onDragEnd
          return prev;
        }

        // Find target session
        let targetChapterIdx = -1;
        let targetSIdx = -1;
        for (let c = 0; c < prev.length; c++) {
          const sIdx = prev[c].sessions.findIndex((s) => s.id === targetSessionId);
          if (sIdx !== -1) {
            targetChapterIdx = c;
            targetSIdx = sIdx;
            break;
          }
        }

        if (targetChapterIdx === -1 || targetSIdx === -1) return prev;

        // Clone chapters
        const next = prev.map((ch) => ({
          ...ch,
          sessions: ch.sessions.map((sess) => ({
            ...sess,
            activities: [...sess.activities],
          })),
        }));

        // Remove from source session
        next[sourceChapterIdx].sessions[sourceSessionIdx].activities.splice(
          activeActivityIdx,
          1,
        );

        // Insert into target session
        const targetActivities =
          next[targetChapterIdx].sessions[targetSIdx].activities;
        let insertIndex = targetActivities.length;
        if (targetActivityId) {
          const overIdx = targetActivities.findIndex(
            (a) => a.id === targetActivityId,
          );
          if (overIdx !== -1) {
            insertIndex = overIdx;
          }
        }

        targetActivities.splice(insertIndex, 0, {
          ...movedActivity,
          sessionId: targetSessionId,
        });

        return next;
      });
    }

    // 2. Moving Session across chapters
    if (activeType === "session") {
      const activeSessionId = active.data.current?.session?.id;
      let targetChapterId: number | null = null;
      let targetSessionId: number | null = null;

      if (overType === "session") {
        targetChapterId = over.data.current?.chapterId;
        targetSessionId = over.data.current?.session?.id;
      } else if (overType === "chapter-empty") {
        targetChapterId = over.data.current?.chapterId;
      }

      if (!activeSessionId || !targetChapterId) return;

      setLocalOutline((prev) => {
        let sourceChapterIdx = -1;
        let activeSessionIdx = -1;
        let movedSession: TopicOutlineSession | null = null;

        for (let c = 0; c < prev.length; c++) {
          const sIdx = prev[c].sessions.findIndex((s) => s.id === activeSessionId);
          if (sIdx !== -1) {
            sourceChapterIdx = c;
            activeSessionIdx = sIdx;
            movedSession = prev[c].sessions[sIdx];
            break;
          }
        }

        if (!movedSession) return prev;

        const currentChapter = prev[sourceChapterIdx];
        if (currentChapter.id === targetChapterId) {
          // Same chapter reordering handled in onDragEnd
          return prev;
        }

        const targetChapterIdx = prev.findIndex((c) => c.id === targetChapterId);
        if (targetChapterIdx === -1) return prev;

        const next = prev.map((ch) => ({
          ...ch,
          sessions: [...ch.sessions],
        }));

        // Remove from source chapter
        next[sourceChapterIdx].sessions.splice(activeSessionIdx, 1);

        // Insert into target chapter
        const targetSessions = next[targetChapterIdx].sessions;
        let insertIndex = targetSessions.length;
        if (targetSessionId) {
          const overIdx = targetSessions.findIndex((s) => s.id === targetSessionId);
          if (overIdx !== -1) {
            insertIndex = overIdx;
          }
        }

        targetSessions.splice(insertIndex, 0, {
          ...movedSession,
          chapterId: targetChapterId,
        });

        return next;
      });
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveItem(null);

    if (hoverExpandTimerRef.current) {
      clearTimeout(hoverExpandTimerRef.current);
      hoverExpandTimerRef.current = null;
    }

    if (!over) return;

    let finalOutline = localOutline;

    // Handle same-container reordering if dropped on an item of same type
    const activeType = active.data.current?.type;
    const overType = over.data.current?.type;

    if (activeType === "activity" && overType === "activity") {
      const activeId = active.data.current?.activity?.id;
      const overId = over.data.current?.activity?.id;

      if (activeId && overId && activeId !== overId) {
        // Find which session contains activeId right now in localOutline
        let currentSessionId: number | null = null;
        for (const ch of localOutline) {
          for (const s of ch.sessions || []) {
            if (s.activities.some((a) => a.id === activeId)) {
              currentSessionId = s.id;
              break;
            }
          }
          if (currentSessionId !== null) break;
        }

        if (currentSessionId !== null) {
          finalOutline = localOutline.map((ch) => ({
            ...ch,
            sessions: ch.sessions.map((sess) => {
              if (sess.id !== currentSessionId) return sess;
              const oldIdx = sess.activities.findIndex((a) => a.id === activeId);
              const newIdx = sess.activities.findIndex((a) => a.id === overId);
              if (oldIdx !== -1 && newIdx !== -1) {
                return {
                  ...sess,
                  activities: arrayMove(sess.activities, oldIdx, newIdx),
                };
              }
              return sess;
            }),
          }));
        }
      }
    } else if (activeType === "session" && overType === "session") {
      const activeId = active.data.current?.session?.id;
      const overId = over.data.current?.session?.id;

      if (activeId && overId && activeId !== overId) {
        // Find which chapter contains activeId session right now in localOutline
        let currentChapterId: number | null = null;
        for (const ch of localOutline) {
          if (ch.sessions.some((s) => s.id === activeId)) {
            currentChapterId = ch.id;
            break;
          }
        }

        if (currentChapterId !== null) {
          finalOutline = localOutline.map((ch) => {
            if (ch.id !== currentChapterId) return ch;
            const oldIdx = ch.sessions.findIndex((s) => s.id === activeId);
            const newIdx = ch.sessions.findIndex((s) => s.id === overId);
            if (oldIdx !== -1 && newIdx !== -1) {
              return {
                ...ch,
                sessions: arrayMove(ch.sessions, oldIdx, newIdx),
              };
            }
            return ch;
          });
        }
      }
    }

    // Check if the outline actually changed compared to snapshot before drag started
    const hasChanged =
      JSON.stringify(
        finalOutline.map((c) => ({
          id: c.id,
          sessions: (c.sessions || []).map((s) => ({
            id: s.id,
            acts: (s.activities || []).map((a) => a.id),
          })),
        })),
      ) !==
      JSON.stringify(
        dragStartSnapshotRef.current.map((c) => ({
          id: c.id,
          sessions: (c.sessions || []).map((s) => ({
            id: s.id,
            acts: (s.activities || []).map((a) => a.id),
          })),
        })),
      );

    if (!hasChanged) {
      setLocalOutline(finalOutline);
      return;
    }

    // Immediately commit optimistic local outline
    setLocalOutline(finalOutline);

    // Send reorder payload to backend asynchronously
    const payload: TopicOutlineReorderPayload = {
      chapters: finalOutline.map((ch) => ({
        chapterId: ch.id,
        sessions: (ch.sessions || []).map((sess) => ({
          sessionId: sess.id,
          activityIds: (sess.activities || []).map((a) => a.id),
        })),
      })),
    };

    if (onReorder) {
      // Debounce saving badge by 300ms so fast saves don't flicker
      const timer = setTimeout(() => {
        setShowSavingBadge(true);
      }, 300);

      try {
        await onReorder(payload, finalOutline, dragStartSnapshotRef.current);
        toast.success("Outline order saved successfully.");
      } catch (err: any) {
        const msg = extractApiErrorMessage(err, "Failed to save outline order.");
        toast.error(msg);
        // Rollback to dragStartSnapshot on error
        setLocalOutline(dragStartSnapshotRef.current);
      } finally {
        clearTimeout(timer);
        setShowSavingBadge(false);
      }
    }
  };

  const handleDragCancel = () => {
    setActiveItem(null);
    if (hoverExpandTimerRef.current) {
      clearTimeout(hoverExpandTimerRef.current);
      hoverExpandTimerRef.current = null;
    }
    // Rollback to snapshot from start of drag
    setLocalOutline(dragStartSnapshotRef.current);
  };

  const isDndDisabled = readOnly;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="space-y-4">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-card p-4 rounded-lg border shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-md bg-primary/10 text-primary">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  Schedule Outline
                </h2>
                {showSavingBadge && (
                  <Badge variant="secondary" className="gap-1 text-xs">
                    <Loader2 className="h-3 w-3 animate-spin" /> Saving order...
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {localOutline.length} {localOutline.length === 1 ? "Chapter" : "Chapters"} ·{" "}
                {totalSessions} {totalSessions === 1 ? "Session" : "Sessions"} ·{" "}
                {totalActivities} {totalActivities === 1 ? "Activity" : "Activities"}
                {!readOnly && " · Drag ⠿ handles to reorder"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onAiPreview && (
              isAiPreviewDisabled && aiPreviewTooltip ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span tabIndex={0} className="inline-block">
                      <Button
                        type="button"
                        variant="outline"
                        disabled
                        size="sm"
                        className="gap-1.5 shadow-xs text-indigo-600 border-indigo-200 dark:text-indigo-400 dark:border-indigo-800 opacity-50 cursor-not-allowed"
                      >
                        <Sparkles className="h-4 w-4 text-indigo-500" />
                        AI Preview
                      </Button>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>{aiPreviewTooltip}</TooltipContent>
                </Tooltip>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onAiPreview}
                  size="sm"
                  className="gap-1.5 shadow-xs text-indigo-600 border-indigo-200 hover:bg-indigo-50 dark:text-indigo-400 dark:border-indigo-800 dark:hover:bg-indigo-950/50"
                >
                  <Sparkles className="h-4 w-4 text-indigo-500" />
                  AI Preview
                </Button>
              )
            )}

            {!readOnly && onCreateChapter && (
              <Button
                type="button"
                onClick={onCreateChapter}
                size="sm"
                className="gap-1.5 shadow-sm"
              >
                <Plus className="h-4 w-4" />
                Add Chapter
              </Button>
            )}
          </div>
        </div>

        {/* Empty Outline State */}
        {localOutline.length === 0 && (
          <div className="border border-dashed rounded-lg p-12 text-center bg-card">
            <BookOpen className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-foreground mb-1">No chapters added yet</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto mb-4">
              Add your first chapter or use AI Preview to automatically generate structured sessions and learning activities.
            </p>
            <div className="flex items-center justify-center gap-2">
              {onAiPreview && (
                isAiPreviewDisabled && aiPreviewTooltip ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span tabIndex={0} className="inline-block">
                        <Button
                          type="button"
                          variant="outline"
                          disabled
                          size="sm"
                          className="gap-1.5 text-indigo-600 border-indigo-200 dark:text-indigo-400 dark:border-indigo-800 opacity-50 cursor-not-allowed"
                        >
                          <Sparkles className="h-4 w-4 text-indigo-500" />
                          AI Preview
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>{aiPreviewTooltip}</TooltipContent>
                  </Tooltip>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onAiPreview}
                    size="sm"
                    className="gap-1.5 text-indigo-600 border-indigo-200 hover:bg-indigo-50 dark:text-indigo-400 dark:border-indigo-800 dark:hover:bg-indigo-950/50"
                  >
                    <Sparkles className="h-4 w-4 text-indigo-500" />
                    AI Preview
                  </Button>
                )
              )}

              {!readOnly && onCreateChapter && (
                <Button type="button" onClick={onCreateChapter} size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  Add Chapter
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Chapters Accordion List */}
        <div className="space-y-3">
          {localOutline.map((chapter) => {
            const isOpen = !!openChapters[chapter.id];
            const sessionIds = (chapter.sessions || []).map((s) => `session-${s.id}`);
            const chapterActivityCount = (chapter.sessions || []).reduce(
              (acc, s) => acc + (s.activities || []).length,
              0,
            );
            const chapterMinutes = (chapter.sessions || []).reduce(
              (acc, s) =>
                acc +
                (s.activities || []).reduce(
                  (aAcc, a) => aAcc + (a.durationMinutes || 0),
                  0,
                ),
              0,
            );
            const chapterHours = (chapterMinutes / 60).toFixed(1).replace(/\.0$/, "");

            return (
              <Collapsible
                key={chapter.id}
                open={isOpen}
                onOpenChange={() => toggleChapter(chapter.id)}
                className="border rounded-lg bg-card shadow-sm overflow-hidden transition-all"
              >
                {/* Chapter Header */}
                <div
                  className="flex items-center justify-between px-4 py-3 bg-muted/20 border-b border-border/40 select-none hover:bg-muted/30 transition-colors"
                  onMouseEnter={() => {
                    // Auto expand after 500ms when hovering with a dragged item
                    if (activeItem && !isOpen) {
                      hoverExpandTimerRef.current = setTimeout(() => {
                        setOpenChapters((prev) => ({ ...prev, [chapter.id]: true }));
                      }, 500);
                    }
                  }}
                  onMouseLeave={() => {
                    if (hoverExpandTimerRef.current) {
                      clearTimeout(hoverExpandTimerRef.current);
                      hoverExpandTimerRef.current = null;
                    }
                  }}
                >
                  <CollapsibleTrigger asChild>
                    <button
                      type="button"
                      className="flex items-center gap-2.5 text-left flex-1 focus-visible:outline-none focus-visible:ring-1 rounded py-1"
                    >
                      <ChevronDown
                        className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${
                          isOpen ? "" : "-rotate-90"
                        }`}
                      />
                      <span className="font-semibold text-sm text-foreground">
                        {chapter.name}
                      </span>
                      <span className="text-xs text-muted-foreground font-normal">
                        · {chapter.sessions.length} {chapter.sessions.length === 1 ? "session" : "sessions"}
                        {chapterActivityCount > 0 && ` · ${chapterActivityCount} activities`}
                        {chapterMinutes > 0 && ` · ${chapterHours}h`}
                      </span>
                    </button>
                  </CollapsibleTrigger>

                  {/* Chapter Actions */}
                  <div className="flex items-center gap-1.5 ml-2" onClick={(e) => e.stopPropagation()}>
                    {!readOnly && onCreateSession && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onCreateSession(chapter.id)}
                        className="h-7 text-xs gap-1 text-muted-foreground hover:text-foreground"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Session</span>
                      </Button>
                    )}

                    <RowActionsMenu
                      level="chapter"
                      title={chapter.name}
                      itemCountInfo={`${chapter.sessions.length} sessions, ${chapterActivityCount} activities`}
                      onEdit={onEditChapter ? () => onEditChapter(chapter) : undefined}
                      onDelete={
                        onDeleteChapter
                          ? () => onDeleteChapter(chapter.id, chapter.name)
                          : undefined
                      }
                      disabled={readOnly}
                    />
                  </div>
                </div>

                {/* Chapter Collapsible Body */}
                <CollapsibleContent>
                  {chapter.sessions.length === 0 ? (
                    <EmptyChapterDropzone
                      chapterId={chapter.id}
                      chapterName={chapter.name}
                      onCreateSession={onCreateSession}
                      disabled={isDndDisabled}
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse table-auto">
                        <thead className="bg-muted/10 border-b border-border/40 text-xs font-semibold text-muted-foreground">
                          <tr>
                            <th className="py-2.5 pl-4 pr-2 w-16">#</th>
                            <th className="py-2.5 px-3 min-w-[220px]">Content / Topic Covered</th>
                            <th className="py-2.5 px-3 min-w-[180px]">Learning Objectives</th>
                            <th className="py-2.5 px-3 w-32">Delivery Type</th>
                            <th className="py-2.5 px-3 w-24">Duration</th>
                            <th className="py-2.5 px-3 w-28">Training Format</th>
                            <th className="py-2.5 px-3 min-w-[140px]">Materials / Notes</th>
                            <th className="py-2.5 pr-4 pl-2 w-12 text-right">Actions</th>
                          </tr>
                        </thead>

                        <SortableContext
                          items={sessionIds}
                          strategy={verticalListSortingStrategy}
                        >
                          {chapter.sessions.map((session) => (
                            <SortableSessionBody
                              key={session.id}
                              session={session}
                              chapterId={chapter.id}
                              chapterName={chapter.name}
                              computedSessionNo={computedSessionNumbers.get(session.id) || 1}
                              onAddActivity={(sessId, sNo, chName) =>
                                onCreateActivity?.(sessId, sNo, chName)
                              }
                              onEditActivity={(act, sNo, chName) =>
                                onEditActivity?.(act, sNo, chName)
                              }
                              onDeleteActivity={(actId) => onDeleteActivity?.(actId)}
                              onDeleteSession={(sessId) => onDeleteSession?.(sessId)}
                              disabled={isDndDisabled}
                            />
                          ))}
                        </SortableContext>
                      </table>
                    </div>
                  )}
                </CollapsibleContent>
              </Collapsible>
            );
          })}
        </div>
      </div>

      {/* Drag Overlay for smooth preview */}
      <DragOverlay dropAnimation={dropAnimationConfig}>
        {activeItem?.type === "session" && activeItem.session && (
          <div className="flex items-center gap-2 py-2 px-3 bg-background border border-primary/40 rounded-md shadow-lg opacity-90 text-sm font-medium">
            <GripVertical className="h-4 w-4 text-primary" />
            <span>Session {computedSessionNumbers.get(activeItem.session.id) || 1}</span>
            <span className="text-xs text-muted-foreground">
              · {(activeItem.session.activities || []).length} activities
            </span>
          </div>
        )}

        {activeItem?.type === "activity" && activeItem.activity && (
          <div className="flex items-center gap-2 py-2 px-3 bg-background border border-primary/40 rounded-md shadow-lg opacity-90 text-xs font-medium max-w-sm">
            <GripVertical className="h-3.5 w-3.5 text-primary" />
            <span className="line-clamp-1 flex-1">{activeItem.activity.content}</span>
            <Badge variant="outline" className="text-[10px] whitespace-nowrap">
              {activeItem.activity.deliveryTypeCode}
            </Badge>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
