import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { Input } from "@/shared/components/ui/input";
import { Checkbox } from "@/shared/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import type { EditableBlock, EditableActivity, ContributionType } from "../../../types/calendar.types";
import { CONTRIBUTION_TYPE_OPTIONS, type UserOption } from "../../../utils/calendar-editor.utils";
import type { TrainingFormatOption } from "../DayActivitiesEditor";
import type { TrainingRoomOption } from "../../../types/training-room.types";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  blocks: EditableBlock[];
  userOptions: UserOption[];
  formatOptions: TrainingFormatOption[];
  roomOptions?: TrainingRoomOption[];
  onAddActivitiesToDays: (blockUid: string, dayUids: string[], activityTemplate: Omit<EditableActivity, "uid" | "orderNo">) => void;
}

export function AddActivitiesForMultipleDaysModal({
  open,
  onOpenChange,
  blocks,
  userOptions,
  formatOptions,
  roomOptions = [],
  onAddActivitiesToDays,
}: Props) {
  const [selectedBlockUid, setSelectedBlockUid] = useState<string>("");
  const [selectedDayUids, setSelectedDayUids] = useState<string[]>([]);
  const [actName, setActName] = useState<string>("");
  const [contributionType, setContributionType] = useState<ContributionType>("LECTURE");
  const [picId, setPicId] = useState<string>("");
  const [formatId, setFormatId] = useState<string>("");
  const [durationMinutes, setDurationMinutes] = useState<number>(120);
  const [roomId, setRoomId] = useState<string>("");

  const selectedBlock = useMemo(
    () => blocks.find((b) => b.uid === selectedBlockUid),
    [blocks, selectedBlockUid]
  );

  const handleToggleDay = (uid: string) => {
    setSelectedDayUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSelectAllDays = () => {
    if (!selectedBlock) return;
    if (selectedDayUids.length === selectedBlock.days.length) {
      setSelectedDayUids([]);
    } else {
      setSelectedDayUids(selectedBlock.days.map((d) => d.uid));
    }
  };

  const handleSubmit = () => {
    if (!selectedBlockUid || selectedDayUids.length === 0 || !actName.trim()) {
      toast.error("Please select days and enter activity name.");
      return;
    }

    const room = roomOptions.find((r) => String(r.id) === roomId);
    onAddActivitiesToDays(selectedBlockUid, selectedDayUids, {
      name: actName.trim(),
      contributionType,
      picId: picId ? Number(picId) : undefined,
      trainingFormatId: formatId ? Number(formatId) : undefined,
      durationMinutes: durationMinutes > 0 ? durationMinutes : 120,
      trainingRoomId: roomId ? Number(roomId) : undefined,
      trainingRoomCode: room?.code,
      trainingRoomName: room?.name,
      venue: room?.name,
    });

    toast.success(`Added activity "${actName.trim()}" to ${selectedDayUids.length} day(s).`);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg md:max-w-xl p-0 overflow-hidden rounded-2xl border bg-card shadow-2xl">
        <DialogHeader className="p-4 bg-primary text-primary-foreground flex flex-row items-center justify-between">
          <DialogTitle className="text-base font-semibold text-white">Add Activities for Multiple Days</DialogTitle>
        </DialogHeader>

        <div className="p-6 space-y-4">
          {/* Target Block */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-foreground">
              Target Module / Block: <span className="text-destructive">*</span>
            </Label>
            <Select
              value={selectedBlockUid}
              onValueChange={(val) => {
                setSelectedBlockUid(val);
                const b = blocks.find((item) => item.uid === val);
                setSelectedDayUids(b ? b.days.map((d) => d.uid) : []);
              }}
            >
              <SelectTrigger className="w-full text-xs h-9">
                <SelectValue placeholder="Select target module" />
              </SelectTrigger>
              <SelectContent className="max-h-56">
                {blocks.map((b) => (
                  <SelectItem key={b.uid} value={b.uid} className="text-xs">
                    #{b.sequenceNo} {b.title} ({b.days.length} days)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Days picker */}
          {selectedBlock && (
            <div className="space-y-1.5 border rounded-lg p-3 bg-muted/10">
              <div className="flex items-center justify-between border-b pb-2">
                <span className="text-xs font-semibold text-foreground">Apply to Days:</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleSelectAllDays}
                  className="text-xs h-6 px-2 text-primary"
                >
                  {selectedDayUids.length === selectedBlock.days.length ? "Deselect All" : "Select All"}
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto pt-2">
                {selectedBlock.days.map((d) => (
                  <label
                    key={d.uid}
                    className="flex items-center gap-2 text-xs cursor-pointer p-1 rounded hover:bg-muted/40"
                  >
                    <Checkbox
                      checked={selectedDayUids.includes(d.uid)}
                      onCheckedChange={() => handleToggleDay(d.uid)}
                    />
                    <span className="truncate">
                      Day {d.dayNo}: {d.name}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Activity Template */}
          <div className="space-y-3 pt-1 border-t">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-foreground">
                Activity Name: <span className="text-destructive">*</span>
              </Label>
              <Input
                value={actName}
                onChange={(e) => setActName(e.target.value)}
                placeholder="e.g. Daily Review & Quiz"
                className="text-xs h-9 font-medium"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-foreground">Contribution Type:</Label>
                <Select
                  value={contributionType}
                  onValueChange={(val: ContributionType) => setContributionType(val)}
                >
                  <SelectTrigger className="w-full text-xs h-9 font-medium">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CONTRIBUTION_TYPE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value} className="text-xs">
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-foreground">Duration (Minutes):</Label>
                <Input
                  type="number"
                  min={15}
                  step={15}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="text-xs h-9 font-medium"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-muted-foreground">PIC (Optional):</Label>
                <Select value={picId || "none"} onValueChange={(val) => setPicId(val === "none" ? "" : val)}>
                  <SelectTrigger className="w-full text-xs h-9 font-medium">
                    <SelectValue placeholder="— None —" />
                  </SelectTrigger>
                  <SelectContent className="max-h-56">
                    <SelectItem value="none" className="text-xs text-muted-foreground">
                      — None —
                    </SelectItem>
                    {userOptions.map((u) => (
                      <SelectItem key={u.id} value={String(u.id)} className="text-xs">
                        {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-muted-foreground">Training Format:</Label>
                <Select value={formatId || "none"} onValueChange={(val) => setFormatId(val === "none" ? "" : val)}>
                  <SelectTrigger className="w-full text-xs h-9 font-medium">
                    <SelectValue placeholder="— None —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" className="text-xs text-muted-foreground">
                      — None —
                    </SelectItem>
                    {formatOptions.map((f) => (
                      <SelectItem key={f.id} value={String(f.id)} className="text-xs">
                        {f.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-muted-foreground">Venue / Room (Optional):</Label>
              <Select value={roomId || "none"} onValueChange={(val) => setRoomId(val === "none" ? "" : val)}>
                <SelectTrigger className="w-full text-xs h-9 font-medium">
                  <SelectValue placeholder="— None —" />
                </SelectTrigger>
                <SelectContent className="max-h-56">
                  <SelectItem value="none" className="text-xs text-muted-foreground">
                    — None —
                  </SelectItem>
                  {roomOptions.map((r) => (
                    <SelectItem key={r.id} value={String(r.id)} className="text-xs">
                      {r.name} {r.building ? `(${r.building})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!selectedBlockUid || selectedDayUids.length === 0 || !actName.trim()}
              onClick={handleSubmit}
              className="bg-primary text-white"
            >
              Add Activities
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
