import { useRevokeCertificateMutation } from "@/features/coursemanagement/hooks/useCertificates";
import type { CertificateResponse } from "@/features/coursemanagement/types/certificate.types";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface RevokeCertificateDialogProps {
  certificate: CertificateResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RevokeCertificateDialog({
  certificate,
  open,
  onOpenChange,
}: RevokeCertificateDialogProps) {
  const [reason, setReason] = useState("");
  const revokeMutation = useRevokeCertificateMutation();

  useEffect(() => {
    if (!open) {
      setReason("");
    }
  }, [open]);

  const handleConfirm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!certificate) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      toast.error("Please provide a reason for revocation.");
      return;
    }

    try {
      await revokeMutation.mutateAsync({
        certificateCode: certificate.certificateCode,
        reason: trimmed,
      });
      toast.success(`Certificate ${certificate.certificateCode} has been revoked.`);
      onOpenChange(false);
    } catch {
      toast.error("Failed to revoke certificate.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleConfirm}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" />
              Revoke Certificate
            </DialogTitle>
            <DialogDescription>
              {certificate ? (
                <>
                  Revoking{" "}
                  <span className="font-mono font-semibold text-foreground">
                    {certificate.certificateCode}
                  </span>{" "}
                  for <span className="font-medium text-foreground">{certificate.learnerName}</span>{" "}
                  ({certificate.courseTitle} v{certificate.courseVersionNumber}) will mark it invalid on
                  public verification and disable PDF downloads.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>

          <div className="my-4 space-y-2">
            <Label htmlFor="revoke-reason">Revocation Reason</Label>
            <Textarea
              id="revoke-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this certificate is being revoked..."
              rows={3}
              required
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={revokeMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={revokeMutation.isPending || !reason.trim()}
            >
              {revokeMutation.isPending ? "Revoking..." : "Confirm Revoke"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
