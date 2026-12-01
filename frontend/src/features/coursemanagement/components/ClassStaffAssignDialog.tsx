import { classActivityQueryKeys } from "../api/class-activity.api";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Loader2, Search, UserCheck } from "lucide-react";
import { toast } from "sonner";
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
import { Label } from "@/shared/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import type { ValidationErrorResponse } from "@/shared/types/common/error";
import {
  getClassStaffRoleOptions,
  getClassUserOptions,
  trainingClassLookupQueryKeys,
} from "../api/training-class-lookups.api";
import { trainingClassApi, trainingClassQueryKeys } from "../api/training-class.api";

interface ClassStaffAssignDialogProps {
  trainingClassId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function ClassStaffAssignDialog({
  trainingClassId,
  open,
  onOpenChange,
  onSuccess,
}: ClassStaffAssignDialogProps) {
  const queryClient = useQueryClient();
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedRoleId, setSelectedRoleId] = useState<string>("");
  const [userSearch, setUserSearch] = useState<string>("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const { data: users = [], isLoading: isLoadingUsers } = useQuery({
    queryKey: trainingClassLookupQueryKeys.users,
    queryFn: getClassUserOptions,
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });

  const { data: roles = [], isLoading: isLoadingRoles } = useQuery({
    queryKey: trainingClassLookupQueryKeys.staffRoles,
    queryFn: getClassStaffRoleOptions,
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });

  const { data: currentStaffs = [] } = useQuery({
    queryKey: trainingClassQueryKeys.staffs(trainingClassId),
    queryFn: () => trainingClassApi.getClassStaffs(trainingClassId),
    enabled: open,
    staleTime: 30 * 1000,
  });

  const assignedMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of currentStaffs) {
      if (s.userId != null) {
        map.set(s.userId, s.roleName || s.roleCode || "Assigned");
      }
    }
    return map;
  }, [currentStaffs]);

  const filteredUsers = useMemo(() => {
    if (!userSearch.trim()) return users;
    const term = userSearch.toLowerCase();
    return users.filter((u) => {
      const code = (u.userCode || "").toLowerCase();
      const email = (u.email || "").toLowerCase();
      const fullName = `${u.firstName || ""} ${u.lastName || ""}`.toLowerCase();
      return code.includes(term) || email.includes(term) || fullName.includes(term);
    });
  }, [users, userSearch]);

  const mutation = useMutation({
    mutationFn: () =>
      trainingClassApi.assignStaff(trainingClassId, {
        userId: Number(selectedUserId),
        roleId: Number(selectedRoleId),
      }),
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
      toast.success("Staff assigned successfully.");
      handleClose();
      onSuccess?.();
    },
    onError: (error: unknown) => {
      const body = isAxiosError<ValidationErrorResponse>(error)
        ? error.response?.data
        : undefined;
      setFieldErrors(body?.errors ?? body?.data ?? {});
      const message = extractApiErrorMessage(error, "Failed to assign staff.");
      toast.error(message);
    },
  });

  const handleClose = () => {
    setSelectedUserId("");
    setSelectedRoleId("");
    setUserSearch("");
    setFieldErrors({});
    onOpenChange(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string[]> = {};
    if (!selectedUserId) {
      errors.userId = ["Please select a user to assign."];
    }
    if (!selectedRoleId) {
      errors.roleId = ["Please select a staff role."];
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !mutation.isPending && (val ? onOpenChange(true) : handleClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle>Assign Staff to Class</DialogTitle>
              <DialogDescription>
                Assign an active user as a Class Admin, Trainer, Master Trainer, or PIC.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* User Selection */}
          <div className="space-y-1.5">
            <Label htmlFor="assign-user">
              Select User <span className="text-destructive">*</span>
            </Label>
            {isLoadingUsers ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading active users...
              </div>
            ) : (
              <Select
                value={selectedUserId}
                onValueChange={(val) => {
                  setSelectedUserId(val);
                  setFieldErrors((prev) => ({ ...prev, userId: [] }));
                }}
              >
                <SelectTrigger id="assign-user" className="w-full">
                  <SelectValue placeholder="Choose an active user..." />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  <div className="p-2 pb-1.5 sticky top-0 bg-popover z-10 border-b">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        placeholder="Search by code, name, email..."
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="pl-8 h-8 text-xs"
                      />
                    </div>
                  </div>
                  <div className="pt-1">
                    {filteredUsers.length === 0 ? (
                      <div className="p-3 text-center text-sm text-muted-foreground">
                        No active users found.
                      </div>
                    ) : (
                      filteredUsers.map((user) => {
                        if (user.id == null) return null;
                        const fullName = `${user.firstName || ""} ${user.lastName || ""}`.trim();
                        const display = `${user.userCode || `User #${user.id}`} ${fullName ? `— ${fullName}` : ""} (${user.email || ""})`;
                        const assignedRole = assignedMap.get(user.id);
                        return (
                          <SelectItem
                            key={user.id}
                            value={String(user.id)}
                            disabled={Boolean(assignedRole)}
                          >
                            <div className="flex items-center justify-between w-full gap-2">
                              <span className="truncate">{display}</span>
                              {assignedRole && (
                                <span className="text-xs text-amber-600 dark:text-amber-400 font-medium shrink-0">
                                  (Already {assignedRole})
                                </span>
                              )}
                            </div>
                          </SelectItem>
                        );
                      })
                    )}
                  </div>
                </SelectContent>
              </Select>
            )}
            {!!fieldErrors.userId?.length && (
              <p className="text-xs text-destructive">{fieldErrors.userId.join(" ")}</p>
            )}
          </div>

          {/* Role Selection */}
          <div className="space-y-1.5">
            <Label htmlFor="assign-role">
              Staff Role <span className="text-destructive">*</span>
            </Label>
            {isLoadingRoles ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading staff roles...
              </div>
            ) : (
              <Select
                value={selectedRoleId}
                onValueChange={(val) => {
                  setSelectedRoleId(val);
                  setFieldErrors((prev) => ({ ...prev, roleId: [] }));
                }}
              >
                <SelectTrigger id="assign-role" className="w-full">
                  <SelectValue placeholder="Choose role (e.g. Class Admin, Trainer)..." />
                </SelectTrigger>
                <SelectContent>
                  {roles.length === 0 ? (
                    <div className="p-3 text-center text-sm text-muted-foreground">
                      No roles available.
                    </div>
                  ) : (
                    roles.map((role) => (
                      <SelectItem key={role.id} value={String(role.id)}>
                        <div className="flex items-center justify-between w-full gap-2">
                          <span className="font-medium">{role.name}</span>
                          <span className="text-xs text-muted-foreground font-mono">({role.code})</span>
                        </div>
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            )}
            {!!fieldErrors.roleId?.length && (
              <p className="text-xs text-destructive">{fieldErrors.roleId.join(" ")}</p>
            )}
          </div>

          <DialogFooter className="pt-3 gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={handleClose}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Assigning...
                </>
              ) : (
                "Assign Staff"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
