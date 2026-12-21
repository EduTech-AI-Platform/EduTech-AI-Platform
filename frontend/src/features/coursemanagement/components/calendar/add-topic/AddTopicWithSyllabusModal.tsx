import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, HelpCircle, Loader2 } from "lucide-react";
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
import { Switch } from "@/shared/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/components/ui/tooltip";
import { calendarApi, type SlotPatternOption } from "../../../api/calendar.api";
import { topicApi } from "../../../api/topic.api";
import { getClassSkillOptions, trainingClassLookupQueryKeys } from "../../../api/training-class-lookups.api";
import type { TopicSummaryDTO } from "../../../types/topic.types";
import type { EditableBlock } from "../../../types/calendar.types";
import { toSingleEditableBlock } from "../../../utils/calendar-editor.utils";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slotPatterns: SlotPatternOption[];
  existingBlocks: EditableBlock[];
  onAddBlock: (block: EditableBlock) => void;
}

export function AddTopicWithSyllabusModal({
  open,
  onOpenChange,
  slotPatterns,
  existingBlocks,
  onAddBlock,
}: Props) {
  const [selectedTechGroupId, setSelectedTechGroupId] = useState<string>("");
  const [selectedTopicId, setSelectedTopicId] = useState<string>("");
  const [selectedSlotPatternId, setSelectedSlotPatternId] = useState<string>("");
  const [combineActivities, setCombineActivities] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Load Technical Groups
  const { data: techGroups = [] } = useQuery({
    queryKey: trainingClassLookupQueryKeys.skills,
    queryFn: getClassSkillOptions,
    enabled: open,
  });

  // Load Topics
  const { data: topicsData, isLoading: isLoadingTopics } = useQuery({
    queryKey: ["topics", "lookup", selectedTechGroupId],
    queryFn: () =>
      topicApi.getPage(
        { page: 0, size: 200, sort: "name,asc" },
        undefined,
        selectedTechGroupId ? { technicalGroupId: Number(selectedTechGroupId) } : undefined
      ),
    enabled: open,
  });

  const topics: TopicSummaryDTO[] = topicsData?.content || [];

  const selectedTopic = useMemo(
    () => topics.find((t) => String(t.id) === selectedTopicId),
    [topics, selectedTopicId]
  );

  // Set default slot pattern when open
  useEffect(() => {
    if (open && slotPatterns.length > 0 && !selectedSlotPatternId) {
      setSelectedSlotPatternId(String(slotPatterns[0].id));
    }
  }, [open, slotPatterns, selectedSlotPatternId]);

  // Reset form when modal closes
  useEffect(() => {
    if (!open) {
      setSelectedTechGroupId("");
      setSelectedTopicId("");
      setCombineActivities(true);
    }
  }, [open]);

  // Check duplicated topic
  const isDuplicated = useMemo(() => {
    if (!selectedTopic) return false;
    const targetCode = selectedTopic.code?.toLowerCase().trim();
    const targetName = selectedTopic.name?.toLowerCase().trim();
    return existingBlocks.some((b) => {
      const title = (b.title || "").toLowerCase();
      return (
        (targetCode && title.includes(`[${targetCode}]`)) ||
        (targetName && title.includes(targetName))
      );
    });
  }, [selectedTopic, existingBlocks]);

  const moduleName = selectedTopic
    ? `[${selectedTopic.code || "TOPIC"}] ${selectedTopic.name || ""}${
        selectedTopic.version ? ` (${selectedTopic.version})` : ""
      }`
    : "";

  const handleSubmit = async () => {
    if (!selectedTopicId || isDuplicated) return;

    try {
      setIsSubmitting(true);
      const slotId = selectedSlotPatternId ? Number(selectedSlotPatternId) : undefined;
      const template = await calendarApi.getTopicBlockTemplate(
        Number(selectedTopicId),
        slotId,
        combineActivities
      );

      const nextSeq = existingBlocks.length + 1;
      const newBlock = toSingleEditableBlock(template, nextSeq);

      onAddBlock(newBlock);
      toast.success(`Added ${newBlock.title} to calendar schedule.`);
      onOpenChange(false);
    } catch {
      toast.error("Failed to generate topic block from syllabus.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg md:max-w-xl p-0 overflow-hidden rounded-2xl border bg-card shadow-2xl">
        <DialogHeader className="p-4 bg-primary text-primary-foreground flex flex-row items-center justify-between">
          <DialogTitle className="text-base font-semibold text-white">Add New Topic</DialogTitle>
        </DialogHeader>

        <div className="p-6 space-y-4">
          {/* Technical Group */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-muted-foreground">Technical Group:</Label>
            <Select
              value={selectedTechGroupId || "all"}
              onValueChange={(val) => setSelectedTechGroupId(val === "all" ? "" : val)}
            >
              <SelectTrigger className="w-full text-xs h-9">
                <SelectValue placeholder="All Technical Groups" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs text-muted-foreground">
                  — All Technical Groups —
                </SelectItem>
                {techGroups.map((tg) => (
                  <SelectItem key={tg.id} value={String(tg.id)} className="text-xs">
                    {tg.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Topic */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-foreground">
              Topic: <span className="text-destructive">*</span>
            </Label>
            <Select value={selectedTopicId} onValueChange={setSelectedTopicId}>
              <SelectTrigger
                className={`w-full text-xs h-9 ${
                  isDuplicated ? "border-destructive focus-visible:ring-destructive" : ""
                }`}
              >
                <SelectValue placeholder={isLoadingTopics ? "Loading topics..." : "Select topic"} />
              </SelectTrigger>
              <SelectContent className="max-h-56">
                {topics.map((t) => (
                  <SelectItem key={t.id} value={String(t.id)} className="text-xs">
                    [{t.code}] {t.name} {t.version ? `(${t.version})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* TC023: This topic name is duplicated. */}
            {isDuplicated && (
              <p className="text-xs text-destructive flex items-center gap-1 font-medium mt-1">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                This topic name is duplicated.
              </p>
            )}
          </div>

          {/* Module Name (Read-only) */}
          {moduleName && (
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-muted-foreground">Module Name:</Label>
              <Input
                value={moduleName}
                readOnly
                title={moduleName}
                className="text-xs h-9 bg-muted/30 text-muted-foreground cursor-not-allowed font-medium truncate"
              />
            </div>
          )}

          {/* Slot time */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-foreground">
              Slot time: <span className="text-destructive">*</span>
            </Label>
            <Select value={selectedSlotPatternId} onValueChange={setSelectedSlotPatternId}>
              <SelectTrigger className="w-full text-xs h-9 font-medium">
                <SelectValue placeholder="Select slot time" />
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

          {/* Combine day activities switch */}
          <div className="flex items-center justify-between py-2 border-t border-b border-muted/40 my-1">
            <div className="flex items-center gap-1.5">
              <Label htmlFor="combine-switch" className="text-xs font-medium cursor-pointer">
                Combine day activities
              </Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <HelpCircle className="h-3.5 w-3.5 text-muted-foreground cursor-pointer" />
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs text-xs">
                    Activities of the same day, contribution type and PIC will be combined.
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <Switch
              id="combine-switch"
              checked={combineActivities}
              onCheckedChange={setCombineActivities}
              className="shrink-0"
            />
          </div>

          {/* Submit button */}
          <div className="pt-3 flex justify-end gap-3">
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
              disabled={!selectedTopicId || isDuplicated || isSubmitting}
              onClick={handleSubmit}
              className="bg-primary text-white px-4"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Adding Topic...
                </>
              ) : (
                "Add New Topic"
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
