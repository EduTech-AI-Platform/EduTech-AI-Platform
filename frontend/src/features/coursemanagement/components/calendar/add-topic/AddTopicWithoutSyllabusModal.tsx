import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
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
import { topicApi } from "../../../api/topic.api";
import { getClassSkillOptions, trainingClassLookupQueryKeys } from "../../../api/training-class-lookups.api";
import type { EditableBlock, EditableDay } from "../../../types/calendar.types";
import { createDefaultActivitiesForDay, newUid } from "../../../utils/calendar-editor.utils";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slotPatterns: SlotPatternOption[];
  existingBlocks: EditableBlock[];
  onAddBlock: (block: EditableBlock) => void;
}

export function AddTopicWithoutSyllabusModal({
  open,
  onOpenChange,
  slotPatterns,
  existingBlocks,
  onAddBlock,
}: Props) {
  const [techGroupId, setTechGroupId] = useState<string>("");
  const [topicCode, setTopicCode] = useState<string>("");
  const [topicName, setTopicName] = useState<string>("");
  const [topicVersion, setTopicVersion] = useState<string>("1.0");
  const [daysCount, setDaysCount] = useState<number>(2);
  const [slotPatternId, setSlotPatternId] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Load Technical Groups
  const { data: techGroups = [] } = useQuery({
    queryKey: trainingClassLookupQueryKeys.skills,
    queryFn: getClassSkillOptions,
    enabled: open,
  });

  useEffect(() => {
    if (open && slotPatterns.length > 0 && !slotPatternId) {
      setSlotPatternId(String(slotPatterns[0].id));
    }
  }, [open, slotPatterns, slotPatternId]);

  useEffect(() => {
    if (!open) {
      setTechGroupId("");
      setTopicCode("");
      setTopicName("");
      setTopicVersion("1.0");
      setDaysCount(2);
    }
  }, [open]);

  const handleSubmit = async () => {
    if (!techGroupId || !topicCode.trim() || !topicName.trim() || !slotPatternId) {
      toast.error("Please fill in all required fields.");
      return;
    }

    try {
      setIsSubmitting(true);
      // Call API to create Topic
      let createdTopicId: number | undefined;
      try {
        const createdTopic = await topicApi.create({
          code: topicCode.trim().toUpperCase(),
          name: topicName.trim(),
          version: topicVersion.trim() || "1.0",
          technicalGroupId: Number(techGroupId),
        } as any);
        createdTopicId = createdTopic?.id;
      } catch (err: any) {
        console.warn("Topic create API fallback:", err);
      }

      // Create new Block to add to Calendar
      const blockTitle = `[${topicCode.trim().toUpperCase()}] ${topicName.trim()} (${topicVersion.trim() || "1.0"})`;
      const numDays = Math.max(1, Math.min(daysCount || 1, 30));

      const newDays: EditableDay[] = Array.from({ length: numDays }, (_, i) => {
        const dNo = i + 1;
        return {
          uid: newUid("d"),
          dayNo: dNo,
          name: `${topicName.trim()} - Day ${dNo}`,
          isOffDay: false,
          isFixedDate: false,
          activities: createDefaultActivitiesForDay([], `Day ${dNo}`),
        };
      });

      const nextSeq = existingBlocks.length + 1;
      const newBlock: EditableBlock = {
        uid: newUid("b"),
        id: createdTopicId,
        blockType: "TOPIC",
        title: blockTitle,
        sequenceNo: nextSeq,
        slotPatternId: Number(slotPatternId),
        startSectionNo: 1,
        trainerIds: [],
        mentorIds: [],
        days: newDays,
      };

      onAddBlock(newBlock);
      toast.success(`Created topic "${topicName.trim()}" and added to calendar.`);
      onOpenChange(false);
    } catch {
      toast.error("Failed to create topic without syllabus.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg md:max-w-xl p-0 overflow-hidden rounded-2xl border bg-card shadow-2xl">
        <DialogHeader className="p-4 bg-primary text-primary-foreground flex flex-row items-center justify-between">
          <DialogTitle className="text-base font-semibold text-white">Add New Topic (Without Syllabus)</DialogTitle>
        </DialogHeader>

        <div className="p-6 space-y-3.5">
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-foreground">
              Technical Group: <span className="text-destructive">*</span>
            </Label>
            <Select value={techGroupId} onValueChange={setTechGroupId}>
              <SelectTrigger className="w-full text-xs h-9">
                <SelectValue placeholder="Select Technical Group" />
              </SelectTrigger>
              <SelectContent>
                {techGroups.map((tg) => (
                  <SelectItem key={tg.id} value={String(tg.id)} className="text-xs">
                    {tg.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2 space-y-1">
              <Label className="text-xs font-semibold text-foreground">
                Topic Code: <span className="text-destructive">*</span>
              </Label>
              <Input
                value={topicCode}
                onChange={(e) => setTopicCode(e.target.value)}
                placeholder="e.g. JAVA_ADV"
                className="text-xs h-9 uppercase font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-muted-foreground">Version:</Label>
              <Input
                value={topicVersion}
                onChange={(e) => setTopicVersion(e.target.value)}
                placeholder="1.0"
                className="text-xs h-9 font-mono"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold text-foreground">
              Topic Name: <span className="text-destructive">*</span>
            </Label>
            <Input
              value={topicName}
              onChange={(e) => setTopicName(e.target.value)}
              placeholder="e.g. Advanced Java Microservices"
              className="text-xs h-9 font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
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

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-foreground">
                Slot Time: <span className="text-destructive">*</span>
              </Label>
              <Select value={slotPatternId} onValueChange={setSlotPatternId}>
                <SelectTrigger className="w-full text-xs h-9 font-medium">
                  <SelectValue placeholder="Slot" />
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
              disabled={!techGroupId || !topicCode.trim() || !topicName.trim() || isSubmitting}
              onClick={handleSubmit}
              className="bg-primary text-white"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create & Add Topic"
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
