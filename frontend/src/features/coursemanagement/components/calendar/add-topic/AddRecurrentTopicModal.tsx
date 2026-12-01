import { useState, useMemo } from "react";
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
import type { EditableBlock, EditableDay, EditableActivity } from "../../../types/calendar.types";
import { newUid } from "../../../utils/calendar-editor.utils";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slotPatterns: SlotPatternOption[];
  existingBlocks: EditableBlock[];
  onAddBlock: (block: EditableBlock, insertAfterIndex?: number) => void;
}

export function AddRecurrentTopicModal({
  open,
  onOpenChange,
  slotPatterns,
  existingBlocks,
  onAddBlock,
}: Props) {
  const [sourceBlockUid, setSourceBlockUid] = useState<string>("");
  const [labelSuffix, setLabelSuffix] = useState<string>("Round 2");
  const [slotPatternId, setSlotPatternId] = useState<string>("");
  const [insertPosition, setInsertPosition] = useState<"end" | "after">("end");

  const sourceBlock = useMemo(
    () => existingBlocks.find((b) => b.uid === sourceBlockUid),
    [existingBlocks, sourceBlockUid]
  );

  const handleSubmit = () => {
    if (!sourceBlock) return;

    const sourceIdx = existingBlocks.findIndex((b) => b.uid === sourceBlockUid);
    const newTitle = `${sourceBlock.title} (${labelSuffix.trim() || "Round 2"})`;

    const clonedDays: EditableDay[] = sourceBlock.days.map((d) => ({
      uid: newUid("d"),
      dayNo: d.dayNo,
      name: `${d.name} (${labelSuffix.trim() || "Round 2"})`,
      isOffDay: false,
      isFixedDate: false,
      activities: d.activities.map((a): EditableActivity => ({
        uid: newUid("a"),
        orderNo: a.orderNo,
        name: a.name,
        picId: a.picId,
        contributionType: a.contributionType,
        trainingFormatId: a.trainingFormatId,
        durationMinutes: a.durationMinutes,
        trainingRoomId: a.trainingRoomId,
        trainingRoomCode: a.trainingRoomCode,
        trainingRoomName: a.trainingRoomName,
        venue: a.venue,
        notes: a.notes,
      })),
    }));

    const clonedBlock: EditableBlock = {
      uid: newUid("b"),
      classTopicId: sourceBlock.classTopicId,
      blockType: sourceBlock.blockType,
      title: newTitle,
      sequenceNo: insertPosition === "after" ? sourceIdx + 2 : existingBlocks.length + 1,
      slotPatternId: slotPatternId ? Number(slotPatternId) : sourceBlock.slotPatternId,
      startSectionNo: sourceBlock.startSectionNo || 1,
      trainerIds: [...(sourceBlock.trainerIds || [])],
      mentorIds: [...(sourceBlock.mentorIds || [])],
      days: clonedDays,
    };

    onAddBlock(clonedBlock, insertPosition === "after" ? sourceIdx : undefined);
    toast.success(`Created recurrent topic block "${newTitle}".`);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg md:max-w-xl p-0 overflow-hidden rounded-2xl border bg-card shadow-2xl">
        <DialogHeader className="p-4 bg-primary text-primary-foreground flex flex-row items-center justify-between">
          <DialogTitle className="text-base font-semibold text-white">Add Recurrent Topic</DialogTitle>
        </DialogHeader>

        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-foreground">
              Select Source Topic to Repeat: <span className="text-destructive">*</span>
            </Label>
            <Select value={sourceBlockUid} onValueChange={(val) => {
              setSourceBlockUid(val);
              const b = existingBlocks.find((item) => item.uid === val);
              if (b?.slotPatternId) setSlotPatternId(String(b.slotPatternId));
            }}>
              <SelectTrigger className="w-full text-xs h-9">
                <SelectValue placeholder="Choose a module from current calendar" />
              </SelectTrigger>
              <SelectContent className="max-h-56">
                {existingBlocks.map((b) => (
                  <SelectItem key={b.uid} value={b.uid} className="text-xs">
                    #{b.sequenceNo} {b.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">
                Recurrence Label: <span className="text-destructive">*</span>
              </Label>
              <Input
                value={labelSuffix}
                onChange={(e) => setLabelSuffix(e.target.value)}
                placeholder="e.g. Round 2, Phase 2"
                className="text-xs h-9 font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">Insert Position:</Label>
              <Select
                value={insertPosition}
                onValueChange={(val: "end" | "after") => setInsertPosition(val)}
              >
                <SelectTrigger className="w-full text-xs h-9 font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="end" className="text-xs">
                    At the end of schedule
                  </SelectItem>
                  <SelectItem value="after" className="text-xs">
                    Immediately after source
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-foreground">Slot Time:</Label>
            <Select value={slotPatternId} onValueChange={setSlotPatternId}>
              <SelectTrigger className="w-full text-xs h-9 font-medium">
                <SelectValue placeholder="Slot Pattern" />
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
              disabled={!sourceBlockUid}
              onClick={handleSubmit}
              className="bg-primary text-white"
            >
              Add Recurrent Module
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
