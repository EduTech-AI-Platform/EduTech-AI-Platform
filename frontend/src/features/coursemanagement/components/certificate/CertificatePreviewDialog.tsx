import { CertificatePreviewCard } from "@/features/coursemanagement/components/certificate/CertificatePreviewCard";
import type { CertificateResponse } from "@/features/coursemanagement/types/certificate.types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

interface CertificatePreviewDialogProps {
  certificate: CertificateResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CertificatePreviewDialog({
  certificate,
  open,
  onOpenChange,
}: CertificatePreviewDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Course Completion Certificate</DialogTitle>
          <DialogDescription>
            {certificate
              ? `Issued to ${certificate.learnerName} for ${certificate.courseTitle} (v${certificate.courseVersionNumber}).`
              : "Certificate details"}
          </DialogDescription>
        </DialogHeader>

        {certificate ? <CertificatePreviewCard certificate={certificate} /> : null}
      </DialogContent>
    </Dialog>
  );
}
