import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Settings2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { toast } from "sonner";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { topicApi } from "../api/topic.api";
import {
  TopicGeneralInfoForm,
  type TopicGeneralInfoFormData,
} from "./TopicGeneralInfoForm";
import type { TopicDetailDTO, TopicRequestDTO } from "../types/topic.types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topic: TopicDetailDTO | null;
  onSuccess?: (updatedTopic: TopicDetailDTO) => void;
}

export function TopicGeneralInfoModal({
  open,
  onOpenChange,
  topic,
  onSuccess,
}: Props) {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!topic) return null;

  const handleCloseAttempt = (nextOpen: boolean) => {
    if (!nextOpen) {
      if (isDirty) {
        setShowDiscardConfirm(true);
      } else {
        setSaveError(null);
        onOpenChange(false);
      }
    } else {
      onOpenChange(true);
    }
  };

  const handleSave = async (formData: TopicGeneralInfoFormData) => {
    try {
      setIsSubmitting(true);
      setSaveError(null);

      // Non-destructive update: Spread full existing topic data and only override General Info fields
      const payload: TopicRequestDTO = {
        ...(topic as unknown as TopicRequestDTO),
        id: topic.id,
        code: topic.code,
        version: topic.version,
        name: formData.name,
        technicalGroupId: formData.technicalGroupId,
        passingScore: formData.passingScore,
        passCriteriaNote: formData.passCriteriaNote,
        maxRetakeCount: formData.maxRetakeCount,
        retakeScoreCap: formData.retakeScoreCap,
        status: topic.status || "DRAFT",
      };

      const res = await topicApi.updateTopic(topic.id, payload);

      toast.success("Topic general information updated successfully.");

      // Invalidate relevant queries
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["topic-detail", String(topic.id)] }),
        queryClient.invalidateQueries({ queryKey: ["topic-edit-fetch", String(topic.id)] }),
        queryClient.invalidateQueries({ queryKey: ["topics-configuration-list"] }),
      ]);

      setIsDirty(false);
      onOpenChange(false);
      onSuccess?.(res);
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, "Failed to update general information.");
      setSaveError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={handleCloseAttempt}>
        <DialogContent
          className="sm:max-w-lg"
          onInteractOutside={(e) => {
            // Prevent accidental backdrop click closing
            e.preventDefault();
          }}
        >
          <DialogHeader>
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                <Settings2 className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg">Edit General Information</DialogTitle>
                <DialogDescription className="text-xs">
                  Update general specifications and passing criteria for{" "}
                  <strong>{topic.code}</strong> (v{topic.version}).
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <TopicGeneralInfoForm
            topic={topic}
            onDirtyChange={setIsDirty}
            onSubmit={handleSave}
            onCancel={() => handleCloseAttempt(false)}
            submitLabel="Save Changes"
            cancelLabel="Cancel"
            isSubmitting={isSubmitting}
            externalError={saveError}
            onRetry={() => setSaveError(null)}
          />
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog when user tries to close with unsaved changes */}
      <Dialog open={showDiscardConfirm} onOpenChange={setShowDiscardConfirm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base">Discard changes?</DialogTitle>
            <DialogDescription className="text-xs">
              You have unsaved changes in General Information. Are you sure you want to discard them?
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowDiscardConfirm(false)}
            >
              Continue Editing
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                setShowDiscardConfirm(false);
                setIsDirty(false);
                setSaveError(null);
                onOpenChange(false);
              }}
            >
              Discard Changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
