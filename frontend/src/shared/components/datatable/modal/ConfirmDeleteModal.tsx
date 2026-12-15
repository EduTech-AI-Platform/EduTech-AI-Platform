import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Loader2, Trash2, type LucideIcon } from "lucide-react";

interface ConfirmDeleteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;
  title?: string;
  description?: string;
  loading?: boolean;
  confirmLabel?: string;
  loadingLabel?: string;
  actionIcon?: LucideIcon;
  destructive?: boolean;
}

export function ConfirmDeleteModal({
  open,
  onOpenChange,
  onConfirm,
  title = "Delete Confirmation",
  description,
  loading = false,
  confirmLabel = "Delete",
  loadingLabel = "Deleting...",
  actionIcon: ActionIcon = Trash2,
  destructive = true,
}: ConfirmDeleteModalProps) {
  const displayDescription =
    description || "Are you sure you want to delete this item? This action cannot be undone.";

  const handleConfirm = async () => {
    await onConfirm();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className={`flex h-10 w-10 items-center justify-center rounded-full ${destructive ? "bg-red-100 dark:bg-red-900/30" : "bg-muted"}`}>
              <ActionIcon className={`h-5 w-5 ${destructive ? "text-red-600" : "text-foreground"}`} />
            </div>
            {title}
          </DialogTitle>
          <DialogDescription className="pt-2">
            {displayDescription}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <div className="w-full flex justify-between">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              variant={destructive ? "destructive" : "default"}
              onClick={handleConfirm}
              disabled={loading}
              className={destructive ? "bg-red-600 hover:bg-red-700" : undefined}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {loadingLabel}
                </>
              ) : (
                <>
                  <ActionIcon className="mr-2 h-4 w-4" />
                  {confirmLabel}
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
