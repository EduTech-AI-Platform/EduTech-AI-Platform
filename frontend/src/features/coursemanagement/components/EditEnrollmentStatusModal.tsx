import React, { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Loader2, UserCog } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/shared/lib/utils";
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
import { Textarea } from "@/shared/components/ui/textarea";
import { Badge } from "@/shared/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { getEnrollmentErrorMessage } from "../utils/enrollment-error.utils";
import { enrollmentApi } from "../api/enrollment.api";
import type { ClassTraineeRosterDTO, EnrollmentStatus } from "../types/enrollment.types";

interface EditEnrollmentStatusModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  enrollment: ClassTraineeRosterDTO | null;
  onSuccess: () => void;
}

const statusOptions: { value: EnrollmentStatus; label: string; description: string }[] = [
  { value: "ACTIVE", label: "Active", description: "Currently studying and attending class" },
  { value: "ENROLLED", label: "Enrolled", description: "Enrolled but not yet actively started" },
  { value: "DEFERRED", label: "Deferred", description: "Temporarily suspended with approved reason" },
  { value: "DROPPED_OUT", label: "Dropped Out", description: "Left the class permanently" },
  { value: "PASSED", label: "Passed", description: "Graduated / successfully passed the course" },
  { value: "FAILED", label: "Failed", description: "Completed course but did not pass requirements" },
  { value: "REJECTED", label: "Rejected", description: "Admission or enrollment revoked" },
];

export function EditEnrollmentStatusModal({
  open,
  onOpenChange,
  enrollment,
  onSuccess,
}: EditEnrollmentStatusModalProps) {
  const [nextStatus, setNextStatus] = useState<EnrollmentStatus>("ACTIVE");
  const [endedDate, setEndedDate] = useState<string>("");
  const [statusReason, setStatusReason] = useState<string>("");
  const [invalidFields, setInvalidFields] = useState<{
    endedDate?: boolean;
    statusReason?: boolean;
  }>({});

  useEffect(() => {
    if (enrollment && open) {
      setNextStatus(enrollment.status || "ACTIVE");
      setEndedDate(enrollment.endedDate || new Date().toISOString().split("T")[0]);
      setStatusReason(enrollment.statusReason || "");
      setInvalidFields({});
    }
  }, [enrollment, open]);

  const isExitOrDeferred = nextStatus === "DEFERRED" || nextStatus === "DROPPED_OUT";

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!enrollment?.id) throw new Error("Enrollment ID is missing");
      return enrollmentApi.updateStatus(enrollment.id, {
        status: nextStatus,
        statusReason: statusReason.trim() || null,
        endedDate: isExitOrDeferred ? endedDate : endedDate || null,
      });
    },
    onSuccess: () => {
      toast.success(
        `Updated status for ${enrollment?.fullName || enrollment?.traineeCode} to ${nextStatus}.`
      );
      onSuccess();
      onOpenChange(false);
    },
    onError: (err: any) => {
      const message = getEnrollmentErrorMessage(err, "Failed to update enrollment status.");
      toast.error(message);
      setInvalidFields({
        endedDate: isExitOrDeferred && !endedDate,
        statusReason: true,
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInvalidFields({});

    if (isExitOrDeferred) {
      if (!endedDate) {
        setInvalidFields({ endedDate: true });
        toast.error("Effective date is required when setting status to Deferred or Dropped Out.");
        return;
      }
      if (!statusReason.trim()) {
        setInvalidFields({ statusReason: true });
        toast.error("Reason is mandatory when deferring or dropping out.");
        return;
      }
    }

    updateMutation.mutate();
  };

  if (!enrollment) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <UserCog className="h-5 w-5 text-primary" />
              <DialogTitle>Edit Enrollment Status</DialogTitle>
            </div>
            <DialogDescription>
              Update the academic enrollment status for this trainee.
            </DialogDescription>
          </DialogHeader>

          {/* Trainee Brief Card */}
          <div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">
                {enrollment.fullName} ({enrollment.traineeCode})
              </span>
              <Badge variant="outline" className="text-xs font-semibold">
                Current: {enrollment.status}
              </Badge>
            </div>
            {enrollment.fptAccount && (
              <p className="text-xs text-muted-foreground">Account: {enrollment.fptAccount}</p>
            )}
            {enrollment.personalEmail && (
              <p className="text-xs text-muted-foreground">Email: {enrollment.personalEmail}</p>
            )}
          </div>

          {/* Next Status Field */}
          <div className="space-y-1.5">
            <Label htmlFor="status-select">New Status *</Label>
            <Select
              value={nextStatus}
              onValueChange={(val) => {
                setNextStatus(val as EnrollmentStatus);
                if (val === "DEFERRED" || val === "DROPPED_OUT") {
                  if (!endedDate) {
                    setEndedDate(new Date().toISOString().split("T")[0]);
                  }
                }
              }}
            >
              <SelectTrigger id="status-select">
                <SelectValue placeholder="Select new status" />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    <div className="flex flex-col">
                      <span className="font-medium">{opt.label}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {opt.description}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Conditional Date field: Required for DEFERRED / DROPPED_OUT */}
          {isExitOrDeferred && (
            <div className="space-y-1.5">
              <Label htmlFor="ended-date">
                Effective End / Deferral Date <span className="text-destructive">*</span>
              </Label>
              <Input
                id="ended-date"
                type="date"
                value={endedDate}
                onChange={(e) => {
                  setEndedDate(e.target.value);
                  if (invalidFields.endedDate) {
                    setInvalidFields((prev) => ({ ...prev, endedDate: false }));
                  }
                }}
                className={cn(invalidFields.endedDate && "border-destructive focus-visible:ring-destructive")}
                required
              />
              <p className="text-[11px] text-muted-foreground">
                The date the trainee officially paused or left the class.
              </p>
            </div>
          )}

          {/* Status Reason Field */}
          <div className="space-y-1.5">
            <Label htmlFor="status-reason">
              Reason / Notes {isExitOrDeferred && <span className="text-destructive">*</span>}
            </Label>
            <Textarea
              id="status-reason"
              placeholder={
                isExitOrDeferred
                  ? "Specify the mandatory reason (e.g. personal health, relocated, paused semester)..."
                  : "Optional note or reason for status update..."
              }
              value={statusReason}
              onChange={(e) => {
                setStatusReason(e.target.value);
                if (invalidFields.statusReason) {
                  setInvalidFields((prev) => ({ ...prev, statusReason: false }));
                }
              }}
              rows={3}
              className={cn(invalidFields.statusReason && "border-destructive focus-visible:ring-destructive")}
              required={isExitOrDeferred}
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={updateMutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Save Changes
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
