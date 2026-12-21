import { AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";

interface Props {
  open: boolean;
  dayNo?: number;
  dayName?: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export function RemoveDayConfirmModal({
  open,
  dayNo,
  dayName,
  onOpenChange,
  onConfirm,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Remove Day Confirmation
          </DialogTitle>
          <DialogDescription className="pt-2 text-sm text-foreground">
            Are you sure you want to remove{" "}
            <span className="font-semibold">
              Day {dayNo}: {dayName}
            </span>
            ?
          </DialogDescription>
        </DialogHeader>

        <p className="text-xs text-muted-foreground bg-muted/60 p-3 rounded-lg border">
          <strong>Note:</strong> Removing this learning day will shorten the block and automatically
          cascade subsequent blocks to earlier dates.
        </p>

        <DialogFooter className="gap-2 sm:gap-0 mt-3">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            Remove Day
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
