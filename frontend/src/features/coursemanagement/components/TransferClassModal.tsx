import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowRightLeft,
  CheckCircle2,
  GraduationCap,
  Loader2,
} from "lucide-react";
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
import { trainingClassApi } from "../api/training-class.api";
import type { ClassTraineeRosterDTO } from "../types/enrollment.types";

interface TransferClassModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentClassId: number;
  currentClassCode: string;
  enrollment: ClassTraineeRosterDTO | null;
  onSuccess: () => void;
}

export function TransferClassModal({
  open,
  onOpenChange,
  currentClassId,
  currentClassCode,
  enrollment,
  onSuccess,
}: TransferClassModalProps) {
  const [targetClassId, setTargetClassId] = useState<string>("");
  const [classSearch] = useState<string>("");
  const [transferDate, setTransferDate] = useState<string>(
    () => new Date().toISOString().split("T")[0]
  );
  const [reason, setReason] = useState<string>("");
  const [invalidFields, setInvalidFields] = useState<{
    targetClassId?: boolean;
    transferDate?: boolean;
    reason?: boolean;
  }>({});

  // Fetch available destination classes
  const { data: classesData, isLoading: isLoadingClasses } = useQuery({
    queryKey: ["training-classes", "transfer-lookup", classSearch],
    queryFn: () =>
      trainingClassApi.getPage(
        { page: 0, size: 50 },
        classSearch.trim() || undefined
      ),
    enabled: open,
    staleTime: 60 * 1000,
  });

  // Filter out the current class
  const availableClasses = (classesData?.content || []).filter(
    (c) => c.id !== currentClassId && c.status !== "COMPLETED" && c.status !== "CANCELLED"
  );

  const transferMutation = useMutation({
    mutationFn: async () => {
      if (!enrollment?.id) throw new Error("Enrollment ID is missing");
      if (!targetClassId) throw new Error("Target class is required");
      return enrollmentApi.transferClass(enrollment.id, {
        targetClassId: Number(targetClassId),
        transferDate,
        reason: reason.trim() || null,
      });
    },
    onSuccess: () => {
      toast.success(
        `Trainee ${enrollment?.fullName || enrollment?.traineeCode} has been transferred successfully.`
      );
      onSuccess();
      onOpenChange(false);
      setTargetClassId("");
      setReason("");
      setInvalidFields({});
    },
    onError: (err: any) => {
      const message = getEnrollmentErrorMessage(err, "Failed to transfer trainee to target class.");
      toast.error(message);
      setInvalidFields({
        targetClassId: !targetClassId,
        transferDate: !transferDate,
        reason: !reason.trim(),
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInvalidFields({});

    if (!targetClassId) {
      setInvalidFields({ targetClassId: true });
      toast.error("Please select a target class to transfer to.");
      return;
    }
    if (!transferDate) {
      setInvalidFields({ transferDate: true });
      toast.error("Transfer date is required.");
      return;
    }
    if (!reason.trim()) {
      setInvalidFields({ reason: true });
      toast.error("Please provide a reason for the transfer.");
      return;
    }

    transferMutation.mutate();
  };

  if (!enrollment) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <ArrowRightLeft className="h-5 w-5 text-primary" />
              <DialogTitle>Transfer Trainee to Another Class</DialogTitle>
            </div>
            <DialogDescription>
              Transfer this trainee to a different active class. The trainee will be marked as{" "}
              <strong>TRANSFERRED</strong> in the current class ({currentClassCode}).
            </DialogDescription>
          </DialogHeader>

          {/* Current Info */}
          <div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">
                {enrollment.fullName} ({enrollment.traineeCode})
              </span>
              <Badge variant="outline" className="text-xs font-semibold">
                {enrollment.status}
              </Badge>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <GraduationCap className="h-3.5 w-3.5 text-muted-foreground" />
              <span>
                Current Class: <span className="font-medium text-foreground">{currentClassCode}</span>
              </span>
            </div>
          </div>

          {/* Target Class Selector */}
          <div className="space-y-1.5">
            <Label htmlFor="target-class">Target Destination Class *</Label>
            {isLoadingClasses ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>Loading available classes...</span>
              </div>
            ) : availableClasses.length === 0 ? (
              <div className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">
                No other open classes available to transfer.
              </div>
            ) : (
              <Select
                value={targetClassId}
                onValueChange={(val) => {
                  setTargetClassId(val);
                  if (invalidFields.targetClassId) {
                    setInvalidFields((prev) => ({ ...prev, targetClassId: false }));
                  }
                }}
              >
                <SelectTrigger
                  id="target-class"
                  className={cn(invalidFields.targetClassId && "border-destructive focus-visible:ring-destructive")}
                >
                  <SelectValue placeholder="Select target class..." />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {availableClasses.map((cls) => (
                    <SelectItem key={cls.id} value={cls.id.toString()}>
                      <div className="flex items-center justify-between gap-4">
                        <span className="font-semibold">{cls.code}</span>
                        <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                          {cls.name}
                        </span>
                        <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
                          {cls.status}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Effective Transfer Date */}
          <div className="space-y-1.5">
            <Label htmlFor="transfer-date">Effective Transfer Date *</Label>
            <Input
              id="transfer-date"
              type="date"
              value={transferDate}
              onChange={(e) => {
                setTransferDate(e.target.value);
                if (invalidFields.transferDate) {
                  setInvalidFields((prev) => ({ ...prev, transferDate: false }));
                }
              }}
              className={cn(invalidFields.transferDate && "border-destructive focus-visible:ring-destructive")}
              required
            />
          </div>

          {/* Reason for Transfer */}
          <div className="space-y-1.5">
            <Label htmlFor="transfer-reason">
              Transfer Reason <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="transfer-reason"
              placeholder="Explain why the trainee is transferring (e.g. schedule conflict, changed learning path, batch adjustment)..."
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (invalidFields.reason) {
                  setInvalidFields((prev) => ({ ...prev, reason: false }));
                }
              }}
              rows={3}
              className={cn(invalidFields.reason && "border-destructive focus-visible:ring-destructive")}
              required
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={transferMutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={transferMutation.isPending || !targetClassId}
            >
              {transferMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Transferring...
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Confirm Transfer
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
