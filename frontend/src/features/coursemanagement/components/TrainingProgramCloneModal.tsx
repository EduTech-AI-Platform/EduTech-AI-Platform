import { useState } from "react";
import { Copy, Loader2 } from "lucide-react";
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
import { trainingProgramApi } from "../api/training-program.api";
import type { TrainingProgramSummaryDTO } from "../types/training-program.types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  program: TrainingProgramSummaryDTO | null;
  onSuccess: (newProgramId?: number) => void;
}

export function TrainingProgramCloneModal({ open, onOpenChange, program, onSuccess }: Props) {
  const [newVersion, setNewVersion] = useState("");
  const [loading, setLoading] = useState(false);

  const handleOpen = (isOpen: boolean) => {
    if (isOpen && program) {
      // Suggest next minor version, e.g. 1.0 -> 1.1
      const parts = program.version.split(".");
      if (parts.length === 2 && !isNaN(Number(parts[1]))) {
        setNewVersion(`${parts[0]}.${Number(parts[1]) + 1}`);
      } else {
        setNewVersion(`${program.version}.1`);
      }
    }
    onOpenChange(isOpen);
  };

  const handleClone = async () => {
    if (!program) return;
    if (!newVersion.trim()) {
      toast.error("Please enter the new version identifier (e.g. 1.1).");
      return;
    }
    if (newVersion.trim() === program.version) {
      toast.error("New version must be different from current version.");
      return;
    }

    try {
      setLoading(true);
      const res = await trainingProgramApi.cloneProgram(program.id, newVersion.trim());
      toast.success(`Created version ${newVersion} from ${program.code} v${program.version}!`);
      onOpenChange(false);
      onSuccess(res?.id);
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, "Failed to clone training program.");
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <Copy className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg">Create New Version</DialogTitle>
              <DialogDescription className="text-xs">
                Clone an existing training program curriculum into a new version.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {program && (
          <div className="space-y-4 py-2">
            <div className="rounded-lg border bg-muted/40 p-3 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Source Program:</span>
                <span className="font-semibold text-foreground">{program.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Code & Current Version:</span>
                <span className="font-mono text-xs font-bold text-primary">
                  {program.code} (v{program.version})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Topics Included:</span>
                <span className="font-medium text-foreground">{program.totalTopics} topics</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="newVersion" className="text-sm font-medium">
                New Version String <span className="text-destructive">*</span>
              </Label>
              <Input
                id="newVersion"
                placeholder="e.g. 1.1, 2.0"
                value={newVersion}
                onChange={(e) => setNewVersion(e.target.value)}
                autoFocus
              />
              <p className="text-[12px] text-muted-foreground">
                The new version will inherit all topics, technical group, and content as a new DRAFT program.
              </p>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleClone} disabled={loading} className="gap-2">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Cloning...
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Clone Version
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
