import {
  checkAmount,
  checkReason,
  REASON_MAX,
} from "@/features/testmanagement/utils/candidateMember.utils";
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
import { Textarea } from "@/shared/components/ui/textarea";
import { useState } from "react";

export interface AmountField {
  label: string;
  min: number;
  max: number;
  initial: number;
}

export function MemberActionDialog({
  title,
  description,
  confirmLabel,
  pendingLabel,
  amount,
  destructive = false,
  pending,
  error,
  onSubmit,
  onClose,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  pendingLabel: string;
  amount?: AmountField;
  destructive?: boolean;
  pending: boolean;
  error?: string | null;
  onSubmit: (amount: number, reason: string) => void;
  onClose: () => void;
}) {
  const [amountText, setAmountText] = useState(String(amount?.initial ?? 0));
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = () => {
    const problem =
      (amount ? checkAmount(amountText, amount.min, amount.max) : null) ??
      checkReason(reason);
    setLocalError(problem);
    if (!problem) onSubmit(Number(amountText), reason.trim());
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {amount && (
            <label className="block space-y-1 text-sm font-medium">
              {amount.label}
              <Input
                type="number"
                min={amount.min}
                max={amount.max}
                value={amountText}
                onChange={(event) => setAmountText(event.target.value)}
                autoFocus
              />
            </label>
          )}
          <label className="block space-y-1 text-sm font-medium">
            Reason
            <Textarea
              value={reason}
              maxLength={REASON_MAX}
              rows={3}
              onChange={(event) => setReason(event.target.value)}
              autoFocus={!amount}
            />
            <span className="block text-xs font-normal text-muted-foreground">
              Saved in the activity log with your name. The candidate never sees
              it.
            </span>
          </label>
        </div>
        {(localError ?? error) && (
          <p role="alert" className="text-sm text-destructive">
            {localError ?? error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            onClick={submit}
            disabled={pending}
          >
            {pending ? pendingLabel : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
