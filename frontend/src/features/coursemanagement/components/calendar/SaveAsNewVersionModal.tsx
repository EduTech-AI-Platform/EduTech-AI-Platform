import { useState } from "react";
import { GitBranch, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";

interface Props {
  open: boolean;
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (historyChange: string) => void;
}

export function SaveAsNewVersionModal({
  open,
  pending = false,
  onOpenChange,
  onConfirm,
}: Props) {
  const [historyChange, setHistoryChange] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!historyChange.trim()) {
      setError("Please describe the reasons for creating a new version.");
      return;
    }
    setError(null);
    onConfirm(historyChange.trim());
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GitBranch className="h-5 w-5 text-primary" />
              Save as New Version
            </DialogTitle>
            <DialogDescription>
              A new DRAFT version will be created from the current schedule. You must provide a change reason.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-4">
            <div className="space-y-1.5">
              <Label htmlFor="historyChange" className="text-sm font-semibold">
                Reason for change <span className="text-destructive">*</span>
              </Label>
              <textarea
                id="historyChange"
                rows={3}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="e.g. Update trainer for Java Module, adjust schedule to Saturday..."
                value={historyChange}
                disabled={pending}
                onChange={(e) => {
                  setHistoryChange(e.target.value);
                  if (error) setError(null);
                }}
              />
              {error && <p className="text-xs text-destructive">{error}</p>}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !historyChange.trim()}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save New Version
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
