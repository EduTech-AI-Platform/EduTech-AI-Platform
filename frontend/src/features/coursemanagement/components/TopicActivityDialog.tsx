import { useState, useEffect, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Switch } from "@/shared/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { toast } from "sonner";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { topicActivityApi } from "../api/topic-activity.api";
import {
  getActiveDeliveryTypes,
  getActiveTrainingFormats,
  topicActivityQueryKeys,
} from "../api/topic-activity-lookups.api";
import type { TopicActivitySummaryDTO, TopicActivityRequestDTO } from "../types/topic-activity.types";
import { Loader2, Save } from "lucide-react";

interface TopicActivityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: number;
  sessionNo?: number;
  chapterName?: string;
  initialData?: TopicActivitySummaryDTO | null;
  defaultOrderNo?: number;
  onSuccess: () => Promise<unknown> | void;
}

export function TopicActivityDialog({
  open,
  onOpenChange,
  sessionId,
  sessionNo,
  chapterName,
  initialData,
  onSuccess,
}: TopicActivityDialogProps) {
  const isEdit = !!initialData?.id;

  const [content, setContent] = useState("");
  const [learningObjectives, setLearningObjectives] = useState("");
  const [deliveryTypeId, setDeliveryTypeId] = useState<string>("");
  const [trainingFormatId, setTrainingFormatId] = useState<string>("");
  const [durationMinutes, setDurationMinutes] = useState<number>(240);
  const [materialsNote, setMaterialsNote] = useState("");
  const [isActive, setIsActive] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const deliveryTypesQuery = useQuery({
    queryKey: topicActivityQueryKeys.deliveryTypes,
    queryFn: getActiveDeliveryTypes,
    enabled: open,
  });

  const trainingFormatsQuery = useQuery({
    queryKey: topicActivityQueryKeys.trainingFormats,
    queryFn: getActiveTrainingFormats,
    enabled: open,
  });

  useEffect(() => {
    if (open) {
      if (initialData) {
        setContent(initialData.content ?? "");
        setLearningObjectives(initialData.learningObjectives ?? "");
        setDeliveryTypeId(initialData.deliveryTypeId ? String(initialData.deliveryTypeId) : "");
        setTrainingFormatId(initialData.trainingFormatId ? String(initialData.trainingFormatId) : "");
        setDurationMinutes(initialData.durationMinutes ?? 240);
        setMaterialsNote(initialData.materialsNote ?? "");
        setIsActive(initialData.isActive !== false);
      } else {
        setContent("");
        setLearningObjectives("");
        // Preselect first available if new
        setDeliveryTypeId(deliveryTypesQuery.data?.[0]?.id ? String(deliveryTypesQuery.data[0].id) : "");
        setTrainingFormatId(trainingFormatsQuery.data?.[0]?.id ? String(trainingFormatsQuery.data[0].id) : "");
        setDurationMinutes(240);
        setMaterialsNote("");
        setIsActive(true);
      }
      setError(null);
    }
  }, [open, initialData, deliveryTypesQuery.data, trainingFormatsQuery.data]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      setError("Activity content is required.");
      return;
    }
    if (!deliveryTypeId) {
      setError("Delivery type is required.");
      return;
    }
    if (!trainingFormatId) {
      setError("Training format is required.");
      return;
    }
    if (!durationMinutes || durationMinutes <= 0) {
      setError("Duration must be greater than 0 minutes.");
      return;
    }

    setSubmitting(true);
    setError(null);

    const payload: TopicActivityRequestDTO = {
      sessionId,
      orderNo: isEdit ? initialData?.orderNo : undefined,
      content: content.trim(),
      learningObjectives: learningObjectives.trim() || undefined,
      deliveryTypeId: Number(deliveryTypeId),
      trainingFormatId: Number(trainingFormatId),
      durationMinutes: Number(durationMinutes),
      materialsNote: materialsNote.trim() || undefined,
      isActive,
    };

    try {
      if (isEdit && initialData?.id) {
        await topicActivityApi.updateActivity(initialData.id, payload);
        await onSuccess();
        toast.success("Activity updated successfully.");
      } else {
        await topicActivityApi.createActivity(payload);
        await onSuccess();
        toast.success("Activity created successfully.");
      }
      onOpenChange(false);
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, "Failed to save activity.");
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const deliveryOptions = deliveryTypesQuery.data ?? [];
  const trainingOptions = trainingFormatsQuery.data ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {isEdit ? "Edit Activity" : "Add Activity"}
              {sessionNo && (
                <span className="font-normal text-muted-foreground text-sm block mt-1">
                  for Session {sessionNo} {chapterName ? `(${chapterName})` : ""}
                </span>
              )}
            </DialogTitle>
            <DialogDescription>
              {isEdit
                ? "Update activity details and requirements."
                : "Add a learning activity or assignment to this session."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive font-medium">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="activity-delivery-type" className="text-sm font-semibold">
                  Delivery Type <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={deliveryTypeId}
                  onValueChange={(val) => {
                    setDeliveryTypeId(val);
                    if (error) setError(null);
                  }}
                  disabled={deliveryTypesQuery.isLoading}
                >
                  <SelectTrigger id="activity-delivery-type">
                    <SelectValue placeholder="Select delivery type..." />
                  </SelectTrigger>
                  <SelectContent>
                    {deliveryOptions.map((item) => (
                      <SelectItem key={item.id} value={String(item.id)}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="activity-training-format" className="text-sm font-semibold">
                  Training Format <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={trainingFormatId}
                  onValueChange={(val) => {
                    setTrainingFormatId(val);
                    if (error) setError(null);
                  }}
                  disabled={trainingFormatsQuery.isLoading}
                >
                  <SelectTrigger id="activity-training-format">
                    <SelectValue placeholder="Select format..." />
                  </SelectTrigger>
                  <SelectContent>
                    {trainingOptions.map((item) => (
                      <SelectItem key={item.id} value={String(item.id)}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="activity-session-locked" className="text-sm font-semibold">
                  Session
                </Label>
                <Input
                  id="activity-session-locked"
                  value={`Session ${sessionNo ?? ""} ${chapterName ? `(${chapterName})` : ""}`}
                  disabled
                  className="bg-muted text-muted-foreground cursor-not-allowed select-none"
                />
                <p className="text-xs text-muted-foreground">Session locked. Drag row to move between sessions.</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="activity-duration" className="text-sm font-semibold">
                  Duration (Minutes) <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="activity-duration"
                  type="number"
                  min={15}
                  step={15}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(parseInt(e.target.value, 10) || 60)}
                  required
                />
                <p className="text-xs text-muted-foreground">e.g. 60 = 1h, 120 = 2h, 240 = 4h</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="activity-content" className="text-sm font-semibold">
                Content / Topics Covered <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="activity-content"
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Outline topics covered in this activity..."
                rows={3}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="activity-learning-objectives" className="text-sm font-semibold">
                Learning Objectives (Optional)
              </Label>
              <Textarea
                id="activity-learning-objectives"
                value={learningObjectives}
                onChange={(e) => setLearningObjectives(e.target.value)}
                placeholder="What learners will be able to do after this activity..."
                rows={2}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="activity-materials" className="text-sm font-semibold">
                Training Materials / Logistics & Notes (Optional)
              </Label>
              <Textarea
                id="activity-materials"
                value={materialsNote}
                onChange={(e) => setMaterialsNote(e.target.value)}
                placeholder="Slides, lab instructions, repository links or setup notes..."
                rows={2}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/20">
              <div>
                <Label htmlFor="activity-is-active" className="text-xs font-semibold cursor-pointer">
                  Status
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Enable this activity in the session outline.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="activity-is-active"
                  checked={isActive}
                  disabled={submitting}
                  onCheckedChange={setIsActive}
                />
                <span className="text-xs font-medium text-foreground">
                  {isActive ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} className="gap-1.5">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" /> Save Activity
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
