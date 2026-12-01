import { useState, useEffect, type FormEvent } from "react";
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
import { Switch } from "@/shared/components/ui/switch";
import { toast } from "sonner";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { topicChapterApi } from "../api/topic-chapter.api";
import { Loader2, Save } from "lucide-react";

interface TopicChapterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topicId: number;
  initialData?: { id?: number; orderNo?: number; name?: string; isActive?: boolean } | null;
  defaultOrderNo?: number;
  onSuccess: () => Promise<unknown> | void;
}

export function TopicChapterDialog({
  open,
  onOpenChange,
  topicId,
  initialData,
  defaultOrderNo = 1,
  onSuccess,
}: TopicChapterDialogProps) {
  const isEdit = !!initialData?.id;

  const [name, setName] = useState("");
  const [orderNo, setOrderNo] = useState<number>(defaultOrderNo);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (initialData) {
        setName(initialData.name ?? "");
        setOrderNo(initialData.orderNo ?? defaultOrderNo);
        setIsActive(initialData.isActive !== false);
      } else {
        setName("");
        setOrderNo(defaultOrderNo);
        setIsActive(true);
      }
      setError(null);
    }
  }, [open, initialData, defaultOrderNo]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Chapter name is required.");
      return;
    }
    if (!orderNo || orderNo < 1) {
      setError("Order number must be at least 1.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      if (isEdit && initialData?.id) {
        await topicChapterApi.update(String(initialData.id), {
          topicId,
          orderNo,
          name: name.trim(),
          isActive,
        });
        await onSuccess();
        toast.success("Chapter updated successfully.");
      } else {
        await topicChapterApi.create({
          topicId,
          orderNo,
          name: name.trim(),
          isActive,
        });
        await onSuccess();
        toast.success("Chapter created successfully.");
      }
      onOpenChange(false);
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, "Failed to save chapter.");
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{isEdit ? "Edit Chapter" : "Add Chapter"}</DialogTitle>
            <DialogDescription>
              {isEdit
                ? "Update chapter details in the course syllabus."
                : "Create a new chapter in the course syllabus."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive font-medium">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="chapter-name" className="text-sm font-semibold">
                Chapter Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="chapter-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. Hibernate Mapping and Relationship"
                maxLength={255}
                required
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="chapter-orderno" className="text-sm font-semibold">
                Order Number <span className="text-destructive">*</span>
              </Label>
              <Input
                id="chapter-orderno"
                type="number"
                min={1}
                value={orderNo}
                onChange={(e) => setOrderNo(parseInt(e.target.value, 10) || 1)}
                required
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/20">
              <div>
                <Label htmlFor="chapter-is-active" className="text-xs font-semibold cursor-pointer">
                  Status
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Enable this chapter in the topic syllabus.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="chapter-is-active"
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
                  <Save className="h-4 w-4" /> Save Chapter
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
