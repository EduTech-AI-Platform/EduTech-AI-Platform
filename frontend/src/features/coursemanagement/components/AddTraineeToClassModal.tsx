import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2, Search, UserPlus } from "lucide-react";
import axiosInstance from "@/shared/api/axios";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/shared/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { toast } from "sonner";
import { getEnrollmentErrorMessage } from "../utils/enrollment-error.utils";
import { enrollmentApi } from "../api/enrollment.api";
import type { EnrollmentStatus } from "../types/enrollment.types";

interface AddTraineeToClassModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trainingClassId: number;
  classCode: string;
  onSuccess: () => void;
}

interface TraineeLookupItem {
  id: number;
  userCode?: string;
  traineeCode: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  academicStatus?: string;
  isActive?: boolean;
}

export function AddTraineeToClassModal({
  open,
  onOpenChange,
  trainingClassId,
  classCode,
  onSuccess,
}: AddTraineeToClassModalProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTraineeId, setSelectedTraineeId] = useState<string>("");
  const [status, setStatus] = useState<EnrollmentStatus>("ACTIVE");
  const [enrolledDate, setEnrolledDate] = useState<string>(
    () => new Date().toISOString().split("T")[0]
  );
  const [statusReason, setStatusReason] = useState("");
  const [hasTraineeError, setHasTraineeError] = useState(false);

  useEffect(() => {
    if (open) {
      setHasTraineeError(false);
    }
  }, [open]);

  // Search trainees query
  const traineesQuery = useQuery({
    queryKey: ["users", "lookup", "trainees", searchTerm],
    queryFn: async () => {
      const res = await axiosInstance.get<{ content: TraineeLookupItem[] }>("/trainees", {
        params: { search: searchTerm, size: 20 },
      });
      return res.data.content || [];
    },
    enabled: open,
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      if (!selectedTraineeId) {
        throw new Error("Please select a trainee to enroll.");
      }
      return enrollmentApi.create({
        trainingClassId,
        traineeId: Number(selectedTraineeId),
        status,
        enrolledDate,
        statusReason: statusReason.trim() || undefined,
      } as any);
    },
    onSuccess: () => {
      setHasTraineeError(false);
      setSelectedTraineeId("");
      setStatusReason("");
      onSuccess();
      onOpenChange(false);
    },
    onError: (err: unknown) => {
      const message = getEnrollmentErrorMessage(err, "Failed to add trainee to class.");
      toast.error(message);
      setHasTraineeError(true);
    },
  });

  const handleAddTrainee = () => {
    if (!selectedTraineeId) {
      setHasTraineeError(true);
      toast.error("Please select a trainee to enroll.");
      return;
    }
    setHasTraineeError(false);
    addMutation.mutate();
  };

  const isPending = addMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            Add Trainee to Class
          </DialogTitle>
          <DialogDescription>
            Enroll a trainee into class <strong>{classCode}</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Search & Trainee picker */}
          <div className="space-y-2">
            <Label htmlFor="trainee-search">Select Trainee *</Label>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="trainee-search"
                type="text"
                placeholder="Search by code, name, or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>

            <Select
              value={selectedTraineeId}
              onValueChange={(val) => {
                setSelectedTraineeId(val);
                setHasTraineeError(false);
              }}
            >
              <SelectTrigger
                id="trainee-select"
                className={cn("w-full", hasTraineeError && "border-destructive focus-visible:ring-destructive")}
              >
                <SelectValue placeholder="-- Choose a Trainee --" />
              </SelectTrigger>
              <SelectContent className="max-h-56">
                {traineesQuery.isLoading ? (
                  <div className="flex items-center justify-center p-4 text-xs text-muted-foreground">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Searching...
                  </div>
                ) : (traineesQuery.data || []).length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    No trainees found.
                  </div>
                ) : (
                  (traineesQuery.data || []).map((t) => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      <span className="font-medium">{t.traineeCode || t.userCode}</span> -{" "}
                      {[t.firstName, t.lastName].filter(Boolean).join(" ")} ({t.email})
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          {/* Enrolled Date */}
          <div className="space-y-2">
            <Label htmlFor="enrolled-date">Enrolled Date *</Label>
            <Input
              id="enrolled-date"
              type="date"
              value={enrolledDate}
              onChange={(e) => setEnrolledDate(e.target.value)}
            />
          </div>

          {/* Initial Status */}
          <div className="space-y-2">
            <Label htmlFor="enroll-status">Status</Label>
            <Select value={status} onValueChange={(val) => setStatus(val as EnrollmentStatus)}>
              <SelectTrigger id="enroll-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ACTIVE">ACTIVE (In training)</SelectItem>
                <SelectItem value="ENROLLED">ENROLLED (Waitlist / Registered)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Notes / Reason */}
          <div className="space-y-2">
            <Label htmlFor="status-reason">Note / Reason (Optional)</Label>
            <Input
              id="status-reason"
              placeholder="E.g., Batch 1 intake, late joiner..."
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={isPending || !enrolledDate}
            onClick={handleAddTrainee}
          >
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Adding...
              </>
            ) : (
              "Add Trainee"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}