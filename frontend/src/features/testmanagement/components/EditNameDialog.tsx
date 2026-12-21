import { checkName } from "@/features/testmanagement/utils/candidateMember.utils";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { useState } from "react";

export function EditNameDialog({
  currentName,
  pending,
  error,
  onSave,
  onClose,
}: {
  currentName: string;
  pending: boolean;
  error?: string | null;
  onSave: (name: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(currentName);
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = () => {
    const problem = checkName(name);
    setLocalError(problem);
    if (!problem) onSave(name.trim().replace(/\s+/g, " "));
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit name</DialogTitle>
          <DialogDescription>
            The change is saved in this candidate&apos;s activity log. Results
            keep using the new name.
          </DialogDescription>
        </DialogHeader>
        <label className="block space-y-1 text-sm font-medium">
          Full name
          <Input
            value={name}
            maxLength={150}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && submit()}
            autoFocus
          />
        </label>
        {(localError ?? error) && (
          <p role="alert" className="text-sm text-destructive">
            {localError ?? error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? "Saving..." : "Save name"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
