import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Copy, Loader2, Settings2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { toast } from "sonner";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { topicApi } from "../api/topic.api";
import {
  TopicGeneralInfoForm,
  type TopicGeneralInfoFormData,
} from "./TopicGeneralInfoForm";
import type {
  TopicDetailDTO,
  TopicRequestDTO,
  TopicSummaryDTO,
} from "../types/topic.types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topic:
    | TopicSummaryDTO
    | TopicDetailDTO
    | { id: number; code: string; name: string; version: string; status?: string }
    | null;
  onSuccess: (newTopicId?: number) => void;
}

type Step = "clone" | "edit-general";

export function TopicCloneModal({ open, onOpenChange, topic, onSuccess }: Props) {
  const queryClient = useQueryClient();

  const [step, setStep] = useState<Step>("clone");
  const [newVersion, setNewVersion] = useState("");
  const [clonedTopic, setClonedTopic] = useState<TopicDetailDTO | null>(null);

  const [isCloning, setIsCloning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleOpen = (isOpen: boolean) => {
    if (isOpen && topic) {
      setStep("clone");
      setClonedTopic(null);
      setIsDirty(false);
      setSaveError(null);
      setShowDiscardConfirm(false);

      // Suggest next minor version, e.g. 1.0 -> 1.1
      const parts = (topic.version || "1.0").split(".");
      if (parts.length === 2 && !isNaN(Number(parts[1]))) {
        setNewVersion(`${parts[0]}.${Number(parts[1]) + 1}`);
      } else {
        setNewVersion(`${topic.version || "1"}.1`);
      }
      onOpenChange(true);
    } else {
      // User is attempting to close dialog
      if (step === "edit-general" && clonedTopic) {
        if (isDirty) {
          setShowDiscardConfirm(true);
        } else {
          // !isDirty in step 2: acts as Skip
          onOpenChange(false);
          onSuccess(clonedTopic.id);
        }
      } else {
        onOpenChange(false);
      }
    }
  };

  const handleClone = async () => {
    if (!topic) return;
    if (!newVersion.trim()) {
      toast.error("Please enter the new version identifier (e.g. 1.1).");
      return;
    }
    if (newVersion.trim() === topic.version) {
      toast.error("New version must be different from current version.");
      return;
    }

    try {
      setIsCloning(true);
      const res = await topicApi.cloneTopic(topic.id, newVersion.trim());

      // Success: advance to step 2 seamlessly WITHOUT toast
      setClonedTopic(res);
      setStep("edit-general");
      setIsDirty(false);
      setSaveError(null);
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, "Failed to clone topic.");
      toast.error(msg);
    } finally {
      setIsCloning(false);
    }
  };

  const handleSkip = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else if (clonedTopic) {
      onOpenChange(false);
      onSuccess(clonedTopic.id);
    } else {
      onOpenChange(false);
    }
  };

  const handleSaveGeneral = async (formData: TopicGeneralInfoFormData) => {
    if (!clonedTopic) return;

    try {
      setIsSaving(true);
      setSaveError(null);

      // Non-destructive update: Preserve all cloned content and principles, override only General Info
      const payload: TopicRequestDTO = {
        ...(clonedTopic as unknown as TopicRequestDTO),
        id: clonedTopic.id,
        code: clonedTopic.code,
        version: clonedTopic.version,
        name: formData.name,
        technicalGroupId: formData.technicalGroupId,
        passingScore: formData.passingScore,
        passCriteriaNote: formData.passCriteriaNote,
        maxRetakeCount: formData.maxRetakeCount,
        retakeScoreCap: formData.retakeScoreCap,
        status: "DRAFT",
      };

      await topicApi.updateTopic(clonedTopic.id, payload);

      // Toast ONLY once on save
      toast.success(
        `Created version ${clonedTopic.version} and updated General Info!`,
      );

      // Invalidate relevant queries
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["topics-configuration-list"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["topic-detail", String(clonedTopic.id)],
        }),
        queryClient.invalidateQueries({
          queryKey: ["topic-edit-fetch", String(clonedTopic.id)],
        }),
      ]);

      setIsDirty(false);
      onOpenChange(false);
      onSuccess(clonedTopic.id);
    } catch (err: any) {
      const msg = extractApiErrorMessage(
        err,
        "Failed to update general information.",
      );
      setSaveError(
        `Version ${clonedTopic.version} was created, but General Info could not be saved: ${msg}`,
      );
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpen}>
        <DialogContent
          className={step === "edit-general" ? "sm:max-w-lg" : "sm:max-w-md"}
          onInteractOutside={(e) => {
            // Block closing on backdrop click at Step 2 to protect entered data
            if (step === "edit-general") {
              e.preventDefault();
            }
          }}
        >
          {step === "clone" ? (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                    <Copy className="h-5 w-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-lg">Create New Topic Version</DialogTitle>
                    <DialogDescription className="text-xs">
                      Clone an existing topic syllabus and assessment scheme into a new DRAFT version.
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              {topic && (
                <div className="space-y-4 py-2">
                  <div className="rounded-lg border bg-muted/40 p-3 text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Source Topic:</span>
                      <span className="font-semibold text-foreground">{topic.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Code & Current Version:</span>
                      <span className="font-mono text-xs font-bold text-primary">
                        {topic.code} (v{topic.version})
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="topic-clone-version" className="text-xs font-medium">
                      New Version Identifier <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="topic-clone-version"
                      value={newVersion}
                      onChange={(e) => setNewVersion(e.target.value)}
                      placeholder="e.g. 1.1 or 2.0"
                      className="font-mono text-sm"
                      disabled={isCloning}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      The new version will start in <strong>DRAFT</strong> status. Source version remains intact.
                    </p>
                  </div>
                </div>
              )}

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={isCloning}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleClone}
                  disabled={isCloning || !newVersion.trim()}
                  className="gap-1.5"
                >
                  {isCloning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Cloning...</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Clone Topic</span>
                    </>
                  )}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              {/* STEP 2: Edit General Information */}
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                    <Settings2 className="h-5 w-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-lg">Edit General Information</DialogTitle>
                    <DialogDescription className="text-xs">
                      Adjust general specifications and passing criteria for new version{" "}
                      <strong>{clonedTopic?.code}</strong> (v{clonedTopic?.version}).
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              {clonedTopic && (
                <TopicGeneralInfoForm
                  topic={clonedTopic}
                  onDirtyChange={setIsDirty}
                  onSubmit={handleSaveGeneral}
                  onCancel={handleSkip}
                  submitLabel="Save Changes"
                  cancelLabel="Skip"
                  isSubmitting={isSaving}
                  externalError={saveError}
                  onRetry={() => setSaveError(null)}
                />
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Discard Confirmation Dialog */}
      <Dialog open={showDiscardConfirm} onOpenChange={setShowDiscardConfirm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base">Discard changes?</DialogTitle>
            <DialogDescription className="text-xs">
              Version {clonedTopic?.version} has already been created. Are you sure you want to discard your edits to General Information and proceed?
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
                if (clonedTopic) onSuccess(clonedTopic.id);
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
