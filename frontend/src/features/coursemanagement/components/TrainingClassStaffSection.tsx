import { classActivityQueryKeys } from "../api/class-activity.api";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Loader2, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { trainingClassApi, trainingClassQueryKeys } from "../api/training-class.api";
import type { ClassStaffDTO } from "../types/training-class.types";
import { ClassStaffAssignDialog } from "./ClassStaffAssignDialog";

interface TrainingClassStaffSectionProps {
  trainingClassId: number;
  classCode?: string;
  editable: boolean;
  initialStaffs?: ClassStaffDTO[];
}

function getRoleBadge(roleCode?: string | null, roleName?: string | null) {
  const code = (roleCode || "").toUpperCase();
  const label = roleName || roleCode || "Staff";

  switch (code) {
    case "CLASS_ADMIN":
      return (
        <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-700/10 dark:bg-blue-950 dark:text-blue-300">
          {label}
        </span>
      );
    case "MASTER_TRAINER":
      return (
        <span className="inline-flex items-center rounded-full bg-purple-50 px-2.5 py-0.5 text-xs font-semibold text-purple-700 ring-1 ring-inset ring-purple-700/10 dark:bg-purple-950 dark:text-purple-300">
          {label}
        </span>
      );
    case "TRAINER":
      return (
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-700/10 dark:bg-emerald-950 dark:text-emerald-300">
          {label}
        </span>
      );
    case "PIC":
      return (
        <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-700/10 dark:bg-amber-950 dark:text-amber-300">
          {label}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
          {label}
        </span>
      );
  }
}

export function TrainingClassStaffSection({
  trainingClassId,
  classCode,
  editable,
  initialStaffs,
}: TrainingClassStaffSectionProps) {
  const queryClient = useQueryClient();
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [removingStaff, setRemovingStaff] = useState<ClassStaffDTO | null>(null);

  const {
    data: staffs = initialStaffs ?? [],
    isLoading,
    isError,
    refetch,
  } = useQuery<ClassStaffDTO[]>({
    queryKey: trainingClassQueryKeys.staffs(trainingClassId),
    queryFn: () => trainingClassApi.getClassStaffs(trainingClassId),
    initialData: initialStaffs,
  });

  const removeMutation = useMutation({
    mutationFn: (staffId: number) =>
      trainingClassApi.removeStaff(trainingClassId, staffId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: classActivityQueryKeys.all }),
        queryClient.invalidateQueries({
          queryKey: trainingClassQueryKeys.staffs(trainingClassId),
        }),
        queryClient.invalidateQueries({
          queryKey: trainingClassQueryKeys.detail(trainingClassId),
        }),
        queryClient.invalidateQueries({
          queryKey: trainingClassQueryKeys.lists,
        }),
      ]);
      toast.success("Staff assignment removed.");
      setRemovingStaff(null);
    },
    onError: (error: unknown) => {
      const message = extractApiErrorMessage(
        error,
        "Failed to remove staff assignment.",
      );
      toast.error(message);
      setRemovingStaff(null);
    },
  });

  return (
    <section
      aria-label="Class staff assignments"
      className="min-w-0 rounded-xl border bg-card shadow-xs"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold">Staff Assignments</h2>
              <Badge variant="secondary" className="text-xs">
                {staffs.length} {staffs.length === 1 ? "member" : "members"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Class Admins, Trainers, Master Trainers, and PICs assigned to this class
            </p>
          </div>
        </div>

        {editable && (
          <Button
            type="button"
            size="sm"
            onClick={() => setAssignDialogOpen(true)}
            className="gap-1.5"
          >
            <Plus className="h-4 w-4" /> Assign Staff
          </Button>
        )}
      </header>

      <div className="p-4 sm:p-6">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading staff assignments...
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-destructive/20 p-6 text-center text-sm text-destructive">
            <AlertCircle className="h-5 w-5" />
            <span>Failed to load staff assignments.</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
            >
              Retry
            </Button>
          </div>
        ) : staffs.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-8 text-center">
            <Users className="h-10 w-10 text-muted-foreground/40 mb-2" />
            <h3 className="text-sm font-semibold text-foreground">
              No staff assigned yet
            </h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm">
              Assign trainers and administrators to manage activities, schedule, and attendance for this class.
            </p>
            {editable && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAssignDialogOpen(true)}
                className="mt-3 gap-1.5"
              >
                <Plus className="h-4 w-4" /> Assign First Staff
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="w-48">Role</TableHead>
                  <TableHead>Staff Member</TableHead>
                  <TableHead>Email</TableHead>
                  {editable && <TableHead className="w-24 text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffs.map((staff) => (
                  <TableRow key={staff.id} className="hover:bg-muted/10">
                    <TableCell>
                      {getRoleBadge(staff.roleCode, staff.roleName)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-sm">
                          {staff.userFullName || staff.userCode || `User #${staff.userId}`}
                        </span>
                        {staff.userCode && (
                          <span className="text-xs font-mono text-muted-foreground">
                            {staff.userCode}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {staff.userEmail || "—"}
                    </TableCell>
                    {editable && (
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive h-8 px-2"
                          title="Remove assignment"
                          onClick={() => setRemovingStaff(staff)}
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Remove {staff.userFullName}</span>
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Assign Dialog */}
      <ClassStaffAssignDialog
        trainingClassId={trainingClassId}
        open={assignDialogOpen}
        onOpenChange={setAssignDialogOpen}
      />

      {/* Confirmation Dialog for Remove */}
      <Dialog
        open={removingStaff !== null}
        onOpenChange={(open) => !removeMutation.isPending && !open && setRemovingStaff(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Staff Assignment?</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove{" "}
              <strong>
                {removingStaff?.userFullName || removingStaff?.userCode || "this user"}
              </strong>{" "}
              from the role{" "}
              <strong>{removingStaff?.roleName || removingStaff?.roleCode}</strong> in{" "}
              {classCode ? `class ${classCode}` : "this class"}?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={removeMutation.isPending}
              onClick={() => setRemovingStaff(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={removeMutation.isPending}
              onClick={() => {
                if (removingStaff) {
                  removeMutation.mutate(removingStaff.id);
                }
              }}
            >
              {removeMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Removing...
                </>
              ) : (
                "Remove Assignment"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
