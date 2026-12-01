import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { Input } from "@/shared/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import type { SlotPatternOption } from "../../../api/calendar.api";
import type { EditableBlock, EditableDay } from "../../../types/calendar.types";
import { newUid } from "../../../utils/calendar-editor.utils";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slotPatterns: SlotPatternOption[];
  existingBlocks: EditableBlock[];
  onAddBlock: (block: EditableBlock, insertAfterIndex?: number) => void;
}

export function AddEventDayForMultipleDaysModal({
  open,
  onOpenChange,
  slotPatterns,
  existingBlocks,
  onAddBlock,
}: Props) {
  const [eventName, setEventName] = useState<string>("[CC] Course Closing");
  const [daysCount, setDaysCount] = useState<number>(1);
  const [slotPatternId, setSlotPatternId] = useState<string>("");
  const [insertPosition, setInsertPosition] = useState<"end" | "start">("end");

  useEffect(() => {
    if (open && slotPatterns.length > 0 && !slotPatternId) {
      setSlotPatternId(String(slotPatterns[0].id));
    }
  }, [open, slotPatterns, slotPatternId]);

  useEffect(() => {
    if (!open) {
      setEventName("[CC] Course Closing");
      setDaysCount(1);
    }
  }, [open]);

  const handleSubmit = () => {
    if (!eventName.trim() || !slotPatternId) {
      toast.error("Please enter event name and slot time.");
      return;
    }

    const numDays = Math.max(1, Math.min(daysCount || 1, 30));
    const newDays: EditableDay[] = Array.from({ length: numDays }, (_, i) => {
      const dNo = i + 1;
      return {
        uid: newUid("d"),
        dayNo: dNo,
        name: numDays === 1 ? eventName.trim() : `${eventName.trim()} - Day ${dNo}`,
        isOffDay: false,
        isFixedDate: false,
        activities: [
          {
            uid: newUid("a"),
            orderNo: 1,
            name: eventName.trim(),
            contributionType: "ADMINISTRATION",
            durationMinutes: 240,
            notes: "Event day activities",
          },
        ],
      };
    });

    const newBlock: EditableBlock = {
      uid: newUid("b"),
      blockType: "EVENT",
      title: eventName.trim(),
      sequenceNo: insertPosition === "start" ? 1 : existingBlocks.length + 1,
      slotPatternId: Number(slotPatternId),
      startSectionNo: 1,
      trainerIds: [],
      mentorIds: [],
      days: newDays,
    };

    onAddBlock(newBlock, insertPosition === "start" ? -1 : undefined);
    toast.success(`Created event block "${eventName.trim()}".`);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg md:max-w-xl p-0 overflow-hidden rounded-2xl border bg-card shadow-2xl">
        <DialogHeader className="p-4 bg-primary text-primary-foreground flex flex-row items-center justify-between">
          <DialogTitle className="text-base font-semibold text-white">Add Event Day for Multiple Days</DialogTitle>
        </DialogHeader>

        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-foreground">
              Event Name: <span className="text-destructive">*</span>
            </Label>
            <Input
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              placeholder="e.g. [CC] Course Closing, Review & Ceremony"
              className="text-xs h-9 font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">
                Number of Days: <span className="text-destructive">*</span>
              </Label>
              <Input
                type="number"
                min={1}
                max={30}
                value={daysCount}
                onChange={(e) => setDaysCount(Number(e.target.value))}
                className="text-xs h-9 font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">Position:</Label>
              <Select
                value={insertPosition}
                onValueChange={(val: "end" | "start") => setInsertPosition(val)}
              >
                <SelectTrigger className="w-full text-xs h-9 font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="end" className="text-xs">
                    At the end
                  </SelectItem>
                  <SelectItem value="start" className="text-xs">
                    At the beginning
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-foreground">
              Slot Time: <span className="text-destructive">*</span>
            </Label>
            <Select value={slotPatternId} onValueChange={setSlotPatternId}>
              <SelectTrigger className="w-full text-xs h-9 font-medium">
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
              disabled={!eventName.trim() || !slotPatternId}
              onClick={handleSubmit}
              className="bg-primary text-white"
            >
              Add Event Block
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
