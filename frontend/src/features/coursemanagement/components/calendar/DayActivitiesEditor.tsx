import { useEffect, useMemo, useState } from "react";
import { AlertCircle, GripVertical, Loader2, Plus, Trash2, Wand2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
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
import type { SlotSectionOption, OccupiedRoomSlot } from "../../api/calendar.api";
import type { ContributionType, EditableActivity, EditableBlock } from "../../types/calendar.types";
import type { TrainingRoomOption } from "../../types/training-room.types";
import {
  CONTRIBUTION_TYPE_OPTIONS,
  createDefaultActivity,
  formatSectionLabel,
  isActivityInvalid,
  sectionDuration,
  type UserOption,
} from "../../utils/calendar-editor.utils";

const NONE = "__none__";

export interface TrainingFormatOption {
  id: number;
  name: string;
}

interface DayActivitiesEditorProps {
  dayDate?: string;
  activities: EditableActivity[];
  sections: SlotSectionOption[];
  picOptions: UserOption[];
  formatOptions: TrainingFormatOption[];
  roomOptions?: TrainingRoomOption[];
  occupiedRooms?: OccupiedRoomSlot[];
  allBlocks?: EditableBlock[];
  canExtract: boolean;
  extracting: boolean;
  onChange: (activities: EditableActivity[]) => void;
  onExtract: () => void;
}

function matchesRoom(
  candId: number | undefined | null,
  candCode: string | undefined | null,
  candVenue: string | undefined | null,
  r: TrainingRoomOption
): boolean {
  if (candId != null && !Number.isNaN(Number(candId)) && Number(candId) === Number(r.id)) {
    return true;
  }
  if (candCode && r.code && candCode.trim().toLowerCase() === r.code.trim().toLowerCase()) {
    return true;
  }
  const target = (candVenue || "").trim().toLowerCase();
  if (!target) return false;
  const rName = (r.name || "").trim().toLowerCase();
  const rFull = `${r.name} ${r.building ? `(${r.building})` : ""}`.trim().toLowerCase();
  return (
    rName === target ||
    rFull === target ||
    target.startsWith(rName) ||
    target.includes(rName) ||
    rName.includes(target)
  );
}

function DurationInput({
  minutes,
  invalid,
  onChange,
}: {
  minutes?: number;
  invalid: boolean;
  onChange: (minutes?: number) => void;
}) {
  const initHours = minutes != null ? Math.floor(minutes / 60) : "";
  const initMins = minutes != null ? minutes % 60 : "";

  const [hoursText, setHoursText] = useState<string>(
    initHours === "" ? "" : String(initHours)
  );
  const [minsText, setMinsText] = useState<string>(
    initMins === "" ? "" : String(initMins)
  );

  // Re-sync when the value is changed from outside (e.g. Extract Activities)
  useEffect(() => {
    const curTotal =
      (parseInt(hoursText, 10) || 0) * 60 + (parseInt(minsText, 10) || 0);
    if (minutes !== curTotal) {
      if (minutes == null || minutes <= 0) {
        setHoursText("");
        setMinsText("");
      } else {
        setHoursText(String(Math.floor(minutes / 60)));
        setMinsText(String(minutes % 60));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minutes]);

  const notifyChange = (newH: string, newM: string) => {
    const h = parseInt(newH, 10) || 0;
    const m = parseInt(newM, 10) || 0;
    const total = h * 60 + m;
    onChange(total > 0 ? total : undefined);
  };

  return (
    <div className="flex items-center gap-1.5" title={`${minutes ?? 0}m (${Math.round(((minutes ?? 0) / 60) * 100) / 100}h)`}>
      <div className="relative flex items-center w-14">
        <Input
          value={hoursText}
          inputMode="numeric"
          placeholder="0"
          onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, "");
            setHoursText(raw);
            notifyChange(raw, minsText);
          }}
          className={`h-8 text-xs pr-4 text-center font-medium ${
            invalid ? "border-destructive focus-visible:ring-destructive" : ""
          }`}
        />
        <span className="pointer-events-none absolute right-1.5 text-[11px] text-muted-foreground font-semibold">
          h
        </span>
      </div>

      <div className="relative flex items-center w-14">
        <Input
          value={minsText}
          inputMode="numeric"
          placeholder="0"
          onChange={(e) => {
            let raw = e.target.value.replace(/\D/g, "");
            const val = parseInt(raw, 10);
            if (!Number.isNaN(val) && val > 59) {
              raw = "59";
            }
            setMinsText(raw);
            notifyChange(hoursText, raw);
          }}
          className={`h-8 text-xs pr-4 text-center font-medium ${
            invalid ? "border-destructive focus-visible:ring-destructive" : ""
          }`}
        />
        <span className="pointer-events-none absolute right-1.5 text-[11px] text-muted-foreground font-semibold">
          m
        </span>
      </div>
    </div>
  );
}

export function DayActivitiesEditor({
  dayDate,
  activities,
  sections,
  picOptions,
  formatOptions,
  roomOptions = [],
  occupiedRooms = [],
  allBlocks,
  canExtract,
  extracting,
  onChange,
  onExtract,
}: DayActivitiesEditorProps) {
  const formatName = (id?: number) => formatOptions.find((f) => f.id === id)?.name;

  const getAvailableRoomsForActivity = (act: EditableActivity): TrainingRoomOption[] => {
    if (!roomOptions || roomOptions.length === 0) return [];
    if (!dayDate) return roomOptions;

    const actSec = sections.find((s) => s.id === act.slotSectionId);
    const actFrom = act.fromTime || actSec?.startTime;
    const actTo = act.toTime || actSec?.endTime;

    return roomOptions.filter((r) => {
      // 1. If currently assigned to this activity, keep it visible/selectable
      const isCurrent = matchesRoom(
        act.trainingRoomId,
        act.trainingRoomCode,
        act.trainingRoomName || act.venue,
        r
      );
      if (isCurrent) return true;

      // 2. Check conflict with other active classes
      for (const occ of occupiedRooms) {
        if (occ.date !== dayDate) continue;

        const isSame = matchesRoom(
          occ.roomId,
          occ.roomCode,
          occ.roomName || occ.venue,
          r
        );
        if (!isSame) continue;

        // Section or time window overlap
        if (act.slotSectionId != null && occ.slotSectionId != null) {
          if (Number(act.slotSectionId) === Number(occ.slotSectionId)) {
            return false; // Occupied -> exclude from dropdown
          }
        }
        if (actFrom && actTo && occ.fromTime && occ.toTime) {
          if (actFrom < occ.toTime && occ.fromTime < actTo) {
            return false; // Occupied -> exclude from dropdown
          }
        }
      }

      // 3. Check conflict with sibling activities in the current calendar draft on the same date
      if (allBlocks) {
        for (const b of allBlocks) {
          for (const d of b.days) {
            if (d.isOffDay || d.date !== dayDate) continue;
            for (const sib of d.activities) {
              if (sib.uid === act.uid) continue; // skip self

              const sibHasThisRoom = matchesRoom(
                sib.trainingRoomId,
                sib.trainingRoomCode,
                sib.trainingRoomName || sib.venue,
                r
              );
              if (!sibHasThisRoom) continue;

              const sibSec = sections.find((s) => s.id === sib.slotSectionId);
              const sibFrom = sib.fromTime || sibSec?.startTime;
              const sibTo = sib.toTime || sibSec?.endTime;

              if (act.slotSectionId != null && sib.slotSectionId != null) {
                if (Number(act.slotSectionId) === Number(sib.slotSectionId)) {
                  return false; // Internal conflict -> exclude from dropdown
                }
              }
              if (actFrom && actTo && sibFrom && sibTo) {
                if (actFrom < sibTo && sibFrom < actTo) {
                  return false; // Internal conflict -> exclude from dropdown
                }
              }
            }
          }
        }
      }

      return true;
    });
  };

  const update = (idx: number, patch: Partial<EditableActivity>) => {
    const updatedActivities = activities.map((a, i) => (i === idx ? { ...a, ...patch } : a));
    onChange(updatedActivities);
  };

  const remove = (idx: number) =>
    onChange(activities.filter((_, i) => i !== idx).map((a, i) => ({ ...a, orderNo: i + 1 })));

  const insertAfter = (idx: number) => {
    const usedIds = new Set(activities.map((a) => a.slotSectionId));
    const nextSection = sections.filter((s) => !usedIds.has(s.id)) ;
    const fresh = createDefaultActivity(nextSection.length ? nextSection : sections);
    const next = [...activities];
    next.splice(idx + 1, 0, fresh);
    onChange(next.map((a, i) => ({ ...a, orderNo: i + 1 })));
  };

  const changeSection = (idx: number, sectionId: number) => {
    const sec = sections.find((s) => s.id === sectionId);
    update(idx, {
      slotSectionId: sectionId,
      fromTime: sec?.startTime,
      toTime: sec?.endTime,
    });
  };

  // Warn (non-blocking) when the activities of one section exceed the section length.
  const overbooked = useMemo(() => {
    const warnings: string[] = [];
    for (const sec of sections) {
      const total = activities
        .filter((a) => a.slotSectionId === sec.id)
        .reduce((sum, a) => sum + (a.durationMinutes || 0), 0);
      if (total > sectionDuration(sec)) {
        warnings.push(
          `Section ${sec.sectionNo}: ${total / 60}h scheduled but the slot only has ${
            sectionDuration(sec) / 60
          }h.`
        );
      }
    }
    return warnings;
  }, [activities, sections]);

  return (
    <div className="space-y-3 border-l-2 border-primary/40 pl-4 py-1">
      <Table>
        <TableHeader className="bg-muted/20">
          <TableRow className="text-xs">
            <TableHead className="w-8" />
            <TableHead className="min-w-52">
              Name <span className="text-destructive">*</span>
            </TableHead>
            <TableHead className="w-40">PIC</TableHead>
            <TableHead className="w-40">Contribution Type</TableHead>
            <TableHead className="w-32">Training Format</TableHead>
            <TableHead className="w-36">Venue / Room</TableHead>
            <TableHead className="w-36">
              Duration <span className="text-destructive">*</span>
            </TableHead>
            <TableHead className="w-44">
              Section <span className="text-destructive">*</span>
            </TableHead>
            <TableHead className="w-20 text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {activities.length === 0 && (
            <TableRow>
              <TableCell colSpan={9} className="text-center text-xs text-muted-foreground py-4">
                No activity in this day yet.
              </TableCell>
            </TableRow>
          )}
          {activities.map((act, idx) => {
            const nameEmpty = !act.name?.trim();
            const invalid = isActivityInvalid(act, sections.length > 0);
            const inherited = Boolean(act.sourceTopicActivityId);
            return (
              <TableRow key={act.uid} className="hover:bg-muted/10 align-middle">
                <TableCell className="px-1">
                  <GripVertical className="h-4 w-4 text-muted-foreground/50" />
                </TableCell>

                <TableCell>
                  <div className="relative flex items-center">
                    <Input
                      value={act.name}
                      onChange={(e) => update(idx, { name: e.target.value })}
                      placeholder="Enter activity name..."
                      className={`h-8 text-xs ${nameEmpty ? "border-destructive pr-8" : ""}`}
                    />
                    {nameEmpty && (
                      <span title="Activity name is required">
                        <AlertCircle className="absolute right-2.5 h-4 w-4 text-destructive" />
                      </span>
                    )}
                  </div>
                </TableCell>

                <TableCell>
                  <Select
                    value={act.picId ? String(act.picId) : NONE}
                    onValueChange={(v) => update(idx, { picId: v === NONE ? undefined : Number(v) })}
                  >
                    <SelectTrigger className="h-8 text-xs w-full">
                      <SelectValue placeholder="Select PIC" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE} className="text-xs text-muted-foreground">
                        — None —
                      </SelectItem>
                      {picOptions.map((u) => (
                        <SelectItem key={u.id} value={String(u.id)} className="text-xs">
                          {u.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>

                <TableCell>
                  <Select
                    value={act.contributionType ?? NONE}
                    onValueChange={(v) =>
                      update(idx, {
                        contributionType: v === NONE ? undefined : (v as ContributionType),
                      })
                    }
                  >
                    <SelectTrigger className="h-8 text-xs w-full">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {CONTRIBUTION_TYPE_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value} className="text-xs">
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>

                {/* Training format: read-only when inherited from the topic outline, editable otherwise */}
                <TableCell className="text-xs">
                  {inherited ? (
                    <span className="text-muted-foreground">
                      {formatName(act.trainingFormatId) || "—"}
                    </span>
                  ) : (
                    <Select
                      value={act.trainingFormatId ? String(act.trainingFormatId) : NONE}
                      onValueChange={(v) =>
                        update(idx, { trainingFormatId: v === NONE ? undefined : Number(v) })
                      }
                    >
                      <SelectTrigger className="h-8 text-xs w-full">
                        <SelectValue placeholder="Format" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE} className="text-xs text-muted-foreground">
                          — None —
                        </SelectItem>
                        {formatOptions.map((f) => (
                          <SelectItem key={f.id} value={String(f.id)} className="text-xs">
                            {f.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </TableCell>

                {/* Venue / Room */}
                <TableCell>
                  <Select
                    value={(() => {
                      if (act.trainingRoomId != null && !Number.isNaN(Number(act.trainingRoomId))) {
                        const byId = roomOptions.find((r) => Number(r.id) === Number(act.trainingRoomId));
                        if (byId) return String(byId.id);
                      }
                      if (act.trainingRoomCode) {
                        const byCode = roomOptions.find(
                          (r) => r.code?.toLowerCase() === act.trainingRoomCode?.toLowerCase()
                        );
                        if (byCode) return String(byCode.id);
                      }
                      const target = (act.trainingRoomName || act.venue || "").trim().toLowerCase();
                      if (target) {
                        const byName = roomOptions.find((r) => {
                          if (!r.name) return false;
                          const rName = r.name.toLowerCase();
                          const rFull = `${r.name} ${r.building ? `(${r.building})` : ""}`.toLowerCase();
                          return (
                            rName === target ||
                            rFull === target ||
                            target.startsWith(rName) ||
                            target.includes(rName) ||
                            rName.includes(target)
                          );
                        });
                        if (byName) return String(byName.id);
                      }
                      return NONE;
                    })()}
                    onValueChange={(v) => {
                      if (v === NONE) {
                        console.log("%c[ROOM DESELECTED] None", "color: #f59e0b; font-weight: bold;");
                        update(idx, {
                          trainingRoomId: undefined,
                          trainingRoomCode: undefined,
                          trainingRoomName: undefined,
                          venue: undefined,
                        });
                      } else {
                        const room = roomOptions.find(
                          (r) => String(r.id) === v || r.code === v || r.name === v
                        );
                        const numericId = room ? Number(room.id) : Number(v);
                        const validId = Number.isFinite(numericId) ? numericId : undefined;
                        const roomCode = room?.code || undefined;
                        const roomName = room?.name || undefined;

                        console.log(
                          "%c[ROOM SELECTED]",
                          "background: #16a34a; color: white; padding: 2px 6px; border-radius: 4px; font-weight: bold;",
                          {
                            id: validId,
                            code: roomCode,
                            name: roomName,
                            building: room?.building,
                            capacity: room?.capacity,
                            matchedRoom: room,
                            selectedValue: v,
                          }
                        );

                        update(idx, {
                          trainingRoomId: validId,
                          trainingRoomCode: roomCode,
                          trainingRoomName: roomName,
                          venue: roomName || undefined,
                        });
                      }
                    }}
                  >
                    <SelectTrigger className="h-8 text-xs w-full">
                      <SelectValue placeholder="Select room" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE} className="text-xs text-muted-foreground">
                        — None —
                      </SelectItem>
                      {getAvailableRoomsForActivity(act).map((r) => (
                        <SelectItem key={r.id} value={String(r.id)} className="text-xs">
                          {r.name} {r.building ? `(${r.building})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>

                <TableCell>
                  <DurationInput
                    minutes={act.durationMinutes}
                    invalid={!act.durationMinutes}
                    onChange={(m) => update(idx, { durationMinutes: m })}
                  />
                </TableCell>

                <TableCell>
                  <Select
                    value={act.slotSectionId ? String(act.slotSectionId) : ""}
                    onValueChange={(v) => changeSection(idx, Number(v))}
                    disabled={sections.length === 0}
                  >
                    <SelectTrigger
                      className={`h-8 text-xs w-full ${
                        sections.length > 0 && !act.slotSectionId ? "border-destructive" : ""
                      }`}
                    >
                      <SelectValue
                        placeholder={sections.length === 0 ? "No slot" : "Select section"}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {sections.map((s) => (
                        <SelectItem key={s.id} value={String(s.id)} className="text-xs">
                          {formatSectionLabel(s)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>

                <TableCell className="text-right whitespace-nowrap">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-primary"
                    title="Add activity below"
                    onClick={() => insertAfter(idx)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={`h-7 w-7 hover:text-destructive ${
                      invalid ? "text-destructive" : "text-muted-foreground"
                    }`}
                    title="Delete activity"
                    onClick={() => remove(idx)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {overbooked.length > 0 && (
        <div className="text-xs text-amber-700 dark:text-amber-400 space-y-0.5">
          {overbooked.map((w) => (
            <p key={w} className="flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5" /> {w}
            </p>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs gap-1.5"
          onClick={() => insertAfter(activities.length - 1)}
        >
          <Plus className="h-3.5 w-3.5" />
          Add Activity
        </Button>
        <Button
          type="button"
          size="sm"
          className="h-8 text-xs gap-1.5"
          disabled={!canExtract || extracting}
          title={
            canExtract
              ? "Reload activities from the topic outline"
              : "This day was added manually and has no source session"
          }
          onClick={onExtract}
        >
          {extracting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Wand2 className="h-3.5 w-3.5" />
          )}
          Extract Activities
        </Button>
      </div>
    </div>
  );
}
