import { Fragment } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertCircle,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronRight,
  Clock,
  GripVertical,
  Plus,
  Trash2,
} from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Input } from "@/shared/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { DayActivitiesEditor, type TrainingFormatOption } from "./DayActivitiesEditor";
import { StaffMultiSelect } from "./StaffMultiSelect";
import type { SlotPatternOption, SlotSectionOption, OccupiedRoomSlot } from "../../api/calendar.api";
import type { EditableBlock, EditableDay } from "../../types/calendar.types";
import type { TrainingRoomOption } from "../../types/training-room.types";
import { formatDisplayDate, type UserOption } from "../../utils/calendar-editor.utils";

interface Props {
  block: EditableBlock;
  bIdx: number;
  blocks: EditableBlock[];
  slotPatterns: SlotPatternOption[];
  sectionsByPattern: Record<number, SlotSectionOption[]>;
  userOptions: UserOption[];
  formatOptions: TrainingFormatOption[];
  roomOptions?: TrainingRoomOption[];
  occupiedRooms?: OccupiedRoomSlot[];
  expandedDays: Record<string, boolean>;
  extractingDayUid: string | null;
  getDaySections: (block: EditableBlock, day: EditableDay) => SlotSectionOption[];
  onPatchBlock: (bIdx: number, patch: Partial<EditableBlock>) => void;
  onPatchDay: (bIdx: number, dIdx: number, patch: Partial<EditableDay>) => void;
  onSlotPatternChange: (bIdx: number, slotPatternId: number) => void;
  onStartSectionChange?: (bIdx: number, startSectionNo: number) => void;
  onPrerequisiteChange?: (bIdx: number, prerequisiteBlockId?: number) => void;
  onToggleFixedDate: (bIdx: number, dIdx: number, checked: boolean) => void;
  onToggleExpandDay: (dayUid: string) => void;
  onExtractActivities: (bIdx: number, dIdx: number) => void;
  onAddDay: (bIdx: number) => void;
  onRemoveDay: (target: { blockIdx: number; dayIdx: number; dayNo: number; dayName: string }) => void;
}

export function SortableBlockCard({
  block,
  bIdx,
  blocks,
  slotPatterns,
  sectionsByPattern,
  userOptions,
  formatOptions,
  roomOptions = [],
  occupiedRooms = [],
  expandedDays,
  extractingDayUid,
  getDaySections,
  onPatchBlock,
  onPatchDay,
  onSlotPatternChange,
  onStartSectionChange,
  onPrerequisiteChange,
  onToggleFixedDate,
  onToggleExpandDay,
  onExtractActivities,
  onAddDay,
  onRemoveDay,
}: Props) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block.uid });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    zIndex: isDragging ? 50 : "auto",
  };

  const patternSections = block.slotPatternId
    ? sectionsByPattern[block.slotPatternId] ?? []
    : [];
  const startSectionNos = Array.from(
    new Set(patternSections.map((s) => s.sectionNo))
  ).sort((a, b) => a - b);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-xl border bg-card shadow-xs overflow-hidden transition-all ${isDragging ? "ring-2 ring-primary ring-offset-2 shadow-xl" : ""
        }`}
    >
      {/* Block Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-muted/30 border-b">
        <div className="flex flex-wrap items-center gap-2">
          {/* Drag Handle */}
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Drag to reorder module"
          >
            <GripVertical className="h-5 w-5" />
          </div>

          <span className="text-xs font-mono font-bold bg-muted px-2 py-0.5 rounded text-muted-foreground">
            #{bIdx + 1}
          </span>
          <h3 className="font-bold text-sm sm:text-base text-foreground">
            {block.title}
          </h3>
          <Badge variant="secondary" className="text-xs">
            {block.blockType}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {/* Block start → end (domino-calculated) */}
          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground" />
            <span>
              {formatDisplayDate(block.startDate)} &rarr; {formatDisplayDate(block.endDate)}
            </span>
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            <span>
              {block.days.length} day{block.days.length === 1 ? "" : "s"}
            </span>
          </div>
        </div>
      </div>

      {/* Block settings: Slot Time / Start Section / Trainers / Mentors */}
      <div className="flex flex-wrap items-end gap-4 px-4 py-3 border-b bg-muted/10">
        <div className="space-y-1">
          <span className="text-xs text-muted-foreground font-medium">Slot Time:</span>
          <Select
            value={block.slotPatternId ? String(block.slotPatternId) : ""}
            onValueChange={(val) => onSlotPatternChange(bIdx, Number(val))}
          >
            <SelectTrigger className="h-8 text-xs w-64 font-medium">
              <SelectValue placeholder="Select Slot Time" />
            </SelectTrigger>
            <SelectContent>
              {slotPatterns.map((sp) => (
                <SelectItem key={sp.id} value={String(sp.id)} className="text-xs">
                  {sp.displayOption || sp.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <span className="text-xs text-muted-foreground font-medium">Start Section:</span>
          <Select
            value={String(block.startSectionNo ?? 1)}
            onValueChange={(val) => {
              const newSection = Number(val);
              if (onStartSectionChange) {
                onStartSectionChange(bIdx, newSection);
              } else {
                onPatchBlock(bIdx, { startSectionNo: newSection });
              }
            }}
            disabled={startSectionNos.length === 0}
          >
            <SelectTrigger className="h-8 text-xs w-32 font-medium">
              <SelectValue placeholder="Section" />
            </SelectTrigger>
            <SelectContent>
              {startSectionNos.map((no) => (
                <SelectItem key={no} value={String(no)} className="text-xs">
                  Section {no}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Prerequisite Module */}
        <div className="space-y-1">
          <span className="text-xs text-muted-foreground font-medium">Prerequisite Module:</span>
          <Select
            value={block.prerequisiteBlockId ? String(block.prerequisiteBlockId) : "none"}
            onValueChange={(val) => {
              const pId = val === "none" ? undefined : Number(val);
              if (onPrerequisiteChange) {
                onPrerequisiteChange(bIdx, pId);
              } else {
                onPatchBlock(bIdx, { prerequisiteBlockId: pId });
              }
            }}
            disabled={bIdx === 0}
          >
            <SelectTrigger className="h-8 text-xs w-64 max-w-xs font-medium truncate">
              <SelectValue placeholder="— None —" />
            </SelectTrigger>
            <SelectContent className="max-w-md">
              <SelectItem value="none" className="text-xs text-muted-foreground">
                — None —
              </SelectItem>
              {blocks.slice(0, bIdx).map((pb) => (
                <SelectItem
                  key={pb.id ?? pb.uid}
                  value={String(pb.id ?? pb.sequenceNo)}
                  className="text-xs"
                >
                  {pb.title || `Block ${pb.sequenceNo}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <span className="text-xs text-muted-foreground font-medium">Trainers:</span>
          <StaffMultiSelect
            options={userOptions}
            value={block.trainerIds ?? []}
            placeholder="Select trainers"
            onChange={(ids) => onPatchBlock(bIdx, { trainerIds: ids })}
          />
        </div>

        <div className="space-y-1">
          <span className="text-xs text-muted-foreground font-medium">Mentors:</span>
          <StaffMultiSelect
            options={userOptions}
            value={block.mentorIds ?? []}
            placeholder="Select mentors"
            onChange={(ids) => onPatchBlock(bIdx, { mentorIds: ids })}
          />
        </div>
      </div>

      {/* Days Table */}
      <div className="p-0">
        <Table>
          <TableHeader className="bg-muted/10">
            <TableRow className="text-xs">
              <TableHead className="w-12 text-center">Day</TableHead>
              <TableHead>
                Day Name <span className="text-destructive">*</span>
              </TableHead>
              <TableHead className="w-32">From</TableHead>
              <TableHead className="w-32">To</TableHead>
              <TableHead className="w-28">Day of Week</TableHead>
              <TableHead className="w-24 text-center">Fixed Date</TableHead>
              <TableHead className="w-28 text-center">Activities</TableHead>
              <TableHead className="w-16 text-right">Delete</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {block.days.map((day, dIdx) => {
              const isNameEmpty = !day.name || !day.name.trim();
              const isOpen = Boolean(expandedDays[day.uid]);
              const daySections = getDaySections(block, day);
              const isOffDay = Boolean(day.isOffDay);
              const isFixed = Boolean(day.isFixedDate);

              return (
                <Fragment key={day.uid}>
                  <TableRow
                    className={`transition-colors ${isOffDay
                      ? "bg-muted/60 text-muted-foreground hover:bg-muted/70"
                      : isFixed
                        ? "bg-amber-500/10 border-l-4 border-l-amber-500 hover:bg-amber-500/15"
                        : "hover:bg-muted/20"
                      }`}
                  >
                    <TableCell className="text-center font-bold text-muted-foreground text-xs">
                      {day.dayNo}
                    </TableCell>

                    {/* Name input */}
                    <TableCell>
                      <div className="relative flex items-center gap-2">
                        <Input
                          value={day.name}
                          disabled={isOffDay}
                          onChange={(e) =>
                            onPatchDay(bIdx, dIdx, { name: e.target.value })
                          }
                          className={`h-8 text-xs font-medium ${isNameEmpty
                            ? "border-destructive focus-visible:ring-destructive pr-8"
                            : ""
                            } ${isOffDay ? "bg-muted cursor-not-allowed line-through opacity-75" : ""}`}
                          placeholder="Enter day name..."
                        />
                        {isNameEmpty && (
                          <span title="Day Name is required">
                            <AlertCircle className="absolute right-2.5 h-4 w-4 text-destructive shrink-0" />
                          </span>
                        )}
                        {/* Status badges */}
                        {isOffDay && (
                          <Badge variant="outline" className="text-[10px] bg-muted text-muted-foreground border-muted-foreground/30 whitespace-nowrap shrink-0">
                            Off Day (Skipped)
                          </Badge>
                        )}
                        {isFixed && (
                          <Badge variant="outline" className="text-[10px] bg-amber-500/20 text-amber-700 dark:text-amber-400 border-amber-500/40 whitespace-nowrap shrink-0 font-medium">
                            Fixed Date
                          </Badge>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="text-xs font-medium text-foreground">
                      {formatDisplayDate(day.date)}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-foreground">
                      {formatDisplayDate(day.date)}
                    </TableCell>

                    <TableCell className="text-xs text-muted-foreground">
                      {day.dayOfWeek || "—"}
                    </TableCell>

                    {/* Fixed Date Checkbox */}
                    <TableCell className="text-center">
                      <Checkbox
                        checked={isFixed}
                        onCheckedChange={(checked) =>
                          onToggleFixedDate(bIdx, dIdx, Boolean(checked))
                        }
                      />
                    </TableCell>

                    {/* Activities toggle */}
                    <TableCell className="text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isOffDay}
                        className="h-7 gap-1 px-2 text-xs"
                        onClick={() => onToggleExpandDay(day.uid)}
                      >
                        <Badge variant="secondary" className="font-mono text-xs">
                          {day.activities.length}
                        </Badge>
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </Button>
                    </TableCell>

                    {/* Delete Day Button */}
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          onRemoveDay({
                            blockIdx: bIdx,
                            dayIdx: dIdx,
                            dayNo: day.dayNo,
                            dayName: day.name,
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>

                  {isOpen && !isOffDay && (
                    <TableRow className="bg-muted/10 hover:bg-muted/10">
                      <TableCell colSpan={8} className="p-4 pl-10">
                        <DayActivitiesEditor
                          dayDate={day.date}
                          activities={day.activities}
                          sections={daySections}
                          picOptions={userOptions}
                          formatOptions={formatOptions}
                          roomOptions={roomOptions}
                          occupiedRooms={occupiedRooms}
                          allBlocks={blocks}
                          canExtract={Boolean(day.sourceTopicSessionId)}
                          extracting={extractingDayUid === day.uid}
                          onChange={(activities) => {
                            onPatchDay(bIdx, dIdx, { activities });
                          }}
                          onExtract={() => onExtractActivities(bIdx, dIdx)}
                        />
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>

        {/* Footer with Legend (TC026) and Add Day Button */}
        <div className="p-3 border-t bg-muted/10 flex flex-wrap items-center justify-between gap-4">
          {/* Legend from HTML TC026: Off Day (gray), Fixed Date (yellow) */}
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-muted border border-muted-foreground/40 inline-block" />
              <span>Off Day</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded bg-amber-400 border border-amber-600 inline-block" />
              <span>Fixed Date</span>
            </div>
          </div>

          {/* Add Day Button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onAddDay(bIdx)}
            className="text-xs gap-1.5 h-7"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Learning Day
          </Button>
        </div>
      </div>
    </div>
  );
}
