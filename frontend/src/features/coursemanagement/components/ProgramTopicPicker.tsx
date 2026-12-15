import { useState, useMemo, type DragEvent } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
  arrayMove,
} from "@dnd-kit/sortable";
import {
  Search,
  Plus,
  ChevronsRight,
  BookOpen,
  Layers,
  CheckSquare,
  Square,
  X,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import type { TopicSummaryDTO } from "../types/topic.types";
import { SortableTopicItem } from "./SortableTopicItem";

interface ProgramTopicPickerProps {
  allTopics: TopicSummaryDTO[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  disabled?: boolean;
}

export function ProgramTopicPicker({
  allTopics = [],
  selectedIds = [],
  onChange,
  disabled = false,
}: ProgramTopicPickerProps) {
  const [search, setSearch] = useState("");
  const [highlightedAvailableIds, setHighlightedAvailableIds] = useState<Set<number>>(new Set());
  const [isOverSelectedContainer, setIsOverSelectedContainer] = useState(false);

  // @dnd-kit sensors: PointerSensor with 5px distance constraint to prevent accidental drag on button clicks
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Map of topics by ID for O(1) lookup
  const topicsMap = useMemo(() => {
    const map = new Map<number, TopicSummaryDTO>();
    allTopics.forEach((t) => map.set(t.id, t));
    return map;
  }, [allTopics]);

  // Selected topics in specified order
  const selectedTopics = useMemo(() => {
    return selectedIds
      .map((id) => topicsMap.get(id))
      .filter((t): t is TopicSummaryDTO => Boolean(t));
  }, [selectedIds, topicsMap]);

  // Available topics (not already selected), filtered by search
  const availableTopics = useMemo(() => {
    const selectedSet = new Set(selectedIds);
    let list = allTopics.filter((t) => !selectedSet.has(t.id));
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (t) =>
          t.code?.toLowerCase().includes(q) ||
          t.name?.toLowerCase().includes(q) ||
          (t.technicalGroupName && t.technicalGroupName.toLowerCase().includes(q))
      );
    }
    return list;
  }, [allTopics, selectedIds, search]);

  // Toggle highlight in Available list
  const toggleAvailableHighlight = (id: number) => {
    if (disabled) return;
    setHighlightedAvailableIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAllAvailable = () => {
    if (disabled) return;
    if (highlightedAvailableIds.size === availableTopics.length) {
      setHighlightedAvailableIds(new Set());
    } else {
      setHighlightedAvailableIds(new Set(availableTopics.map((t) => t.id)));
    }
  };

  // Transfer single topic to selected list (appended to end)
  const handleAddTopic = (topicId: number) => {
    if (disabled) return;
    if (!selectedIds.includes(topicId)) {
      onChange([...selectedIds, topicId]);
      setHighlightedAvailableIds((prev) => {
        const next = new Set(prev);
        next.delete(topicId);
        return next;
      });
    }
  };

  // Batch transfer highlighted topics to selected list
  const handleBatchTransfer = () => {
    if (disabled || highlightedAvailableIds.size === 0) return;
    const toAdd = availableTopics
      .filter((t) => highlightedAvailableIds.has(t.id))
      .map((t) => t.id);
    const uniqueToAdd = toAdd.filter((id) => !selectedIds.includes(id));
    if (uniqueToAdd.length > 0) {
      onChange([...selectedIds, ...uniqueToAdd]);
    }
    setHighlightedAvailableIds(new Set());
  };

  // Remove topic from selected list
  const handleRemoveTopic = (topicId: number) => {
    if (disabled) return;
    onChange(selectedIds.filter((id) => id !== topicId));
  };

  const handleClearAllSelected = () => {
    if (disabled) return;
    onChange([]);
  };

  // Move up/down handlers via arrayMove
  const handleMoveUp = (index: number) => {
    if (disabled || index <= 0) return;
    onChange(arrayMove(selectedIds, index, index - 1));
  };

  const handleMoveDown = (index: number) => {
    if (disabled || index >= selectedIds.length - 1) return;
    onChange(arrayMove(selectedIds, index, index + 1));
  };

  // @dnd-kit drag end: reorder within selected list
  const handleSortEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = selectedIds.findIndex((id) => id === active.id);
    const newIndex = selectedIds.findIndex((id) => id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    onChange(arrayMove(selectedIds, oldIndex, newIndex));
  };

  // HTML5 Drop: drop from Available into a specific row position in Selected
  const handleDropFromAvailableAt = (targetIndex: number, topicId: number) => {
    if (disabled) return;
    if (!selectedIds.includes(topicId)) {
      const next = [...selectedIds];
      const safeIndex = Math.max(0, Math.min(targetIndex, next.length));
      next.splice(safeIndex, 0, topicId);
      onChange(next);
      setHighlightedAvailableIds((prev) => {
        const s = new Set(prev);
        s.delete(topicId);
        return s;
      });
    }
  };

  // HTML5 Drag handlers on Available items
  const handleAvailableDragStart = (e: DragEvent, topicId: number) => {
    if (disabled) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData(
      "application/json",
      JSON.stringify({ source: "AVAILABLE", id: topicId })
    );
    e.dataTransfer.effectAllowed = "copyMove";
  };

  // HTML5 Drop handlers on Selected container (drop into empty space/end of list)
  const handleSelectedContainerDragOver = (e: DragEvent) => {
    if (disabled) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (!isOverSelectedContainer) setIsOverSelectedContainer(true);
  };

  const handleSelectedContainerDragLeave = (e: DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsOverSelectedContainer(false);
    }
  };

  const handleSelectedContainerDrop = (e: DragEvent) => {
    if (disabled) return;
    e.preventDefault();
    setIsOverSelectedContainer(false);
    try {
      const raw = e.dataTransfer.getData("application/json");
      if (raw) {
        const data = JSON.parse(raw);
        if (data && data.source === "AVAILABLE" && typeof data.id === "number") {
          handleAddTopic(data.id);
        }
      }
    } catch { /* ignore invalid drag payload */ }
  };

  return (
    <div className="w-full h-full min-h-0 flex flex-col">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-3 items-stretch h-full min-h-0 flex-1">
        {/* ================= LEFT COLUMN: AVAILABLE TOPICS ================= */}
        <Card className="flex flex-col border shadow-xs border-border h-full min-h-0 overflow-hidden">
          <CardHeader className="p-3 border-b bg-muted/10 pb-2.5 space-y-2 shrink-0">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-primary" />
                  Topic Repository
                  <Badge variant="secondary" className="text-[11px] font-semibold py-0 px-1.5">
                    {availableTopics.length}
                  </Badge>
                </CardTitle>
                <CardDescription className="text-[11px]">
                  Double-click or drag to add to sequence
                </CardDescription>
              </div>

              {availableTopics.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs gap-1 text-muted-foreground hover:text-foreground"
                  onClick={handleSelectAllAvailable}
                  disabled={disabled}
                >
                  {highlightedAvailableIds.size === availableTopics.length ? (
                    <>
                      <CheckSquare className="h-3.5 w-3.5 text-primary" /> Deselect All
                    </>
                  ) : (
                    <>
                      <Square className="h-3.5 w-3.5" /> Select All
                    </>
                  )}
                </Button>
              )}
            </div>

            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Choose or Search a Topic..."
                className="pl-8 h-8 text-xs bg-background"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                disabled={disabled}
              />
              {search && (
                <button
                  type="button"
                  className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                  onClick={() => setSearch("")}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </CardHeader>

          <CardContent className="p-2 flex-1 min-h-[340px] xl:min-h-0 overflow-y-auto space-y-1.5">
            {availableTopics.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-center p-4 text-muted-foreground">
                <BookOpen className="h-8 w-8 text-muted-foreground/30 mb-2" />
                <p className="text-xs font-medium">
                  {search ? "No topics matched your search." : "All topics have been added."}
                </p>
                {search && (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="text-xs mt-1 h-6"
                    onClick={() => setSearch("")}
                  >
                    Clear search filter
                  </Button>
                )}
              </div>
            ) : (
              availableTopics.map((topic) => {
                const isHighlighted = highlightedAvailableIds.has(topic.id);
                return (
                  <div
                    key={topic.id}
                    draggable={!disabled}
                    onDragStart={(e) => handleAvailableDragStart(e, topic.id)}
                    onDoubleClick={() => handleAddTopic(topic.id)}
                    onClick={() => toggleAvailableHighlight(topic.id)}
                    className={`group flex items-center justify-between p-2.5 rounded-lg border text-left cursor-pointer transition-all select-none ${
                      isHighlighted
                        ? "bg-primary/10 border-primary shadow-xs"
                        : "bg-card hover:bg-muted/40 border-border hover:border-primary/40"
                    } ${disabled ? "opacity-60 cursor-not-allowed" : ""}`}
                    title="Click to select for batch transfer, double-click or drag to add"
                  >
                    <div className="flex items-start gap-2 min-w-0 pr-2">
                      <div className="pt-0.5 shrink-0 text-muted-foreground/60 group-hover:text-foreground">
                        {isHighlighted ? (
                          <CheckSquare className="h-3.5 w-3.5 text-primary" />
                        ) : (
                          <Square className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-xs font-bold text-foreground">
                            [{topic.code}]
                          </span>
                          <span className="text-xs font-medium text-foreground truncate">
                            - {topic.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-muted-foreground">
                          <span>version: {topic.version || "1.0"}</span>
                          {topic.technicalGroupName && (
                            <span className="truncate">({topic.technicalGroupName})</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0 text-muted-foreground hover:text-primary hover:bg-primary/10"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddTopic(topic.id);
                      }}
                      disabled={disabled}
                      title="Add to sequence"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* ================= CENTER ACTION BUTTONS ================= */}
        <div className="shrink-0 flex lg:flex-col items-center justify-center gap-2 py-2">
          <Button
            type="button"
            variant="default"
            size="icon"
            className="h-10 w-10 rounded-full shadow-md hover:scale-105 active:scale-95 transition-all bg-primary text-primary-foreground"
            onClick={handleBatchTransfer}
            disabled={disabled || highlightedAvailableIds.size === 0}
            title={
              highlightedAvailableIds.size > 0
                ? `Add ${highlightedAvailableIds.size} selected topic(s) (»)`
                : "Select topics on the left to add (»)"
            }
          >
            <ChevronsRight className="h-5 w-5" />
          </Button>
          {highlightedAvailableIds.size > 0 && (
            <span className="text-[11px] font-bold text-primary px-1.5 py-0.5 rounded-full bg-primary/10 animate-in fade-in">
              +{highlightedAvailableIds.size}
            </span>
          )}
        </div>

        {/* ================= RIGHT COLUMN: SELECTED TOPICS SEQUENCE ================= */}
        <Card
          className={`flex flex-col border shadow-xs transition-all h-full min-h-0 overflow-hidden ${
            isOverSelectedContainer
              ? "ring-2 ring-primary/20 border-primary"
              : "border-border"
          }`}
        >
          <CardHeader className="p-3 border-b bg-muted/10 pb-2.5 shrink-0">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4 text-primary" />
                  Selected Topics Sequence
                  <Badge variant="default" className="text-[11px] font-semibold py-0 px-1.5">
                    {selectedIds.length}
                  </Badge>
                </CardTitle>
                <CardDescription className="text-[11px]">
                  Order in which trainees will study the topics
                </CardDescription>
              </div>

              {selectedIds.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClearAllSelected}
                  disabled={disabled}
                  className="h-7 text-xs text-destructive hover:bg-destructive/10"
                >
                  Clear All
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent
            className="p-2 flex-1 min-h-[340px] xl:min-h-0 overflow-y-auto"
            onDragOver={handleSelectedContainerDragOver}
            onDragLeave={handleSelectedContainerDragLeave}
            onDrop={handleSelectedContainerDrop}
          >
            {selectedIds.length === 0 ? (
              <div className="h-48 flex flex-col items-center justify-center text-center p-6 border-2 border-dashed rounded-lg text-muted-foreground my-2">
                <BookOpen className="h-8 w-8 text-muted-foreground/30 mb-2" />
                <p className="text-xs font-semibold text-foreground">No topics in sequence</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Select or drag topics from the repository on the left
                </p>
              </div>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleSortEnd}
              >
                <SortableContext
                  items={selectedIds}
                  strategy={verticalListSortingStrategy}
                >
                  {/* Timeline list container: relative without left padding */}
                  <div className="relative py-1">
                    {/* Vertical timeline line: anchored at left-5, continuous from top to bottom */}
                    <div
                      className="absolute left-5 top-3 bottom-3 w-0.5 -translate-x-1/2 bg-border z-0"
                      aria-hidden="true"
                    />

                    <div className="space-y-1.5">
                      {selectedTopics.map((topic, index) => (
                        <SortableTopicItem
                          key={topic.id}
                          topic={topic}
                          index={index}
                          total={selectedTopics.length}
                          disabled={disabled}
                          onMoveUp={handleMoveUp}
                          onMoveDown={handleMoveDown}
                          onRemove={handleRemoveTopic}
                          onDropFromAvailable={handleDropFromAvailableAt}
                        />
                      ))}
                    </div>
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
