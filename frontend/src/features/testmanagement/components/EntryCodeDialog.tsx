import type { EntryCodeDTO } from "@/features/testmanagement/types/candidateMember";
import { copyText } from "@/features/testmanagement/utils/invitation.utils";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Copy } from "lucide-react";
import { useState } from "react";

export function EntryCodeDialog({
  name,
  issued,
  pending,
  error,
  onIssue,
  onClose,
}: {
  name: string;
  issued: EntryCodeDTO | null;
  pending: boolean;
  error?: string | null;
  onIssue: () => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);

  const copy = async () => {
    if (issued) setCopied((await copyText(issued.code)) ? "yes" : "no");
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Entry code for {name}</DialogTitle>
          <DialogDescription>
            {issued
              ? "Give this code to the candidate now. It works once and is not shown again."
              : "A new code replaces any earlier one. It works for 10 minutes and once only."}
          </DialogDescription>
        </DialogHeader>

        {issued && (
          <div className="space-y-2 text-center">
            <p
              aria-label={"Entry code " + issued.code.split("").join(" ")}
              className="font-mono text-4xl font-semibold tracking-[0.3em]"
            >
              {issued.code}
            </p>
            <p className="text-sm text-muted-foreground">
              Valid until{" "}
              {new Date(issued.expiresAt).toLocaleTimeString("en-GB", {
                hour: "2-digit",
                minute: "2-digit",
              })}
              .
            </p>
            {copied === "yes" && (
              <p role="status" className="text-sm">
                Code copied.
              </p>
            )}
            {copied === "no" && (
              <p role="alert" className="text-sm text-destructive">
                Could not copy. Read the code out instead.
              </p>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <DialogFooter>
          {issued ? (
            <>
              <Button variant="outline" onClick={copy}>
                <Copy className="h-4 w-4" /> Copy code
              </Button>
              <Button onClick={onClose}>Done</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={onClose} disabled={pending}>
                Cancel
              </Button>
              <Button onClick={onIssue} disabled={pending}>
                {pending ? "Issuing..." : "Issue code"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
