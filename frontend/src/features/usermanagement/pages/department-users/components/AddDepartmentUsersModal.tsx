import { departmentUserApi } from "@/features/usermanagement/api";
import type { UserDTO } from "@/features/usermanagement/types";
import "@/shared/components/form/form-layout.css";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Loader2, Search, UserPlus, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

interface AddDepartmentUsersModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  departmentId: number | null;
  departmentName?: string;
  onSuccess?: () => void;
}

export function AddDepartmentUsersModal({
  open,
  onOpenChange,
  departmentId,
  departmentName = "Department",
  onSuccess,
}: AddDepartmentUsersModalProps) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 8;
  const [selectedUserIds, setSelectedUserIds] = useState<Set<number>>(new Set());

  // Query available users (users NOT in this department)
  const { data, isLoading } = useQuery({
    queryKey: ["available-users-for-dept", departmentId, search, page],
    queryFn: () => {
      if (!departmentId) return null;
      return departmentUserApi.getAvailableUsers(departmentId, {
        search: search.trim() || undefined,
        page,
        size: pageSize,
      });
    },
    enabled: open && !!departmentId,
  });

  const users: UserDTO[] = useMemo(() => {
    return (data?.content ?? (data as any)?.items ?? []) as UserDTO[];
  }, [data]);

  const totalElements = data?.totalElements ?? 0;
  const totalPages = data?.totalPages ?? 1;

  // Toggle single user selection
  const toggleUser = (userId: number) => {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
  };

  // Toggle all visible users
  const isAllVisibleSelected =
    users.length > 0 &&
    users.every((u) => u.id && selectedUserIds.has(Number(u.id)));

  const toggleSelectAllVisible = () => {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (isAllVisibleSelected) {
        users.forEach((u) => {
          if (u.id) next.delete(Number(u.id));
        });
      } else {
        users.forEach((u) => {
          if (u.id) next.add(Number(u.id));
        });
      }
      return next;
    });
  };

  // Mutation to add users
  const addMutation = useMutation({
    mutationFn: async () => {
      if (!departmentId || selectedUserIds.size === 0) return;
      await departmentUserApi.addUsers(departmentId, Array.from(selectedUserIds));
    },
    onSuccess: () => {
      toast.success(
        `Successfully added ${selectedUserIds.size} user(s) to ${departmentName}.`
      );
      queryClient.invalidateQueries({
        queryKey: ["department-users", departmentId],
      });
      queryClient.invalidateQueries({
        queryKey: ["available-users-for-dept", departmentId],
      });
      queryClient.invalidateQueries({ queryKey: ["department"] });
      setSelectedUserIds(new Set());
      onOpenChange(false);
      onSuccess?.();
    },
    onError: () => {
      toast.error("Failed to add users to department. Please try again.");
    },
  });

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      setSelectedUserIds(new Set());
      setSearch("");
      setPage(0);
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-2xl um-form app-form-dialog p-6">
        <DialogHeader className="space-y-1">
          <div className="flex items-center gap-2 text-primary font-semibold text-lg">
            <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold">
                Add Users to {departmentName}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Select one or more available users to add to this department.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Search input */}
        <div className="relative mt-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search by name, email, or user code..."
            className="pl-9 text-sm"
          />
        </div>

        {/* Users list container */}
        <div className="flex-1 overflow-y-auto border rounded-md mt-3 min-h-0 max-h-[360px]">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <span className="text-sm">Loading available users...</span>
            </div>
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
              <Users className="h-8 w-8 text-muted-foreground/60" />
              <span className="text-sm font-medium">No available users found</span>
              <span className="text-xs text-muted-foreground">
                All users may already belong to this department or match no search result.
              </span>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 border-b sticky top-0 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-3 w-10 text-center">
                    <Checkbox
                      checked={isAllVisibleSelected}
                      onCheckedChange={toggleSelectAllVisible}
                      aria-label="Select all"
                    />
                  </th>
                  <th className="py-2.5 px-3">User</th>
                  <th className="py-2.5 px-3">User Code</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((user) => {
                  const id = Number(user.id);
                  const isChecked = selectedUserIds.has(id);
                  const fullName =
                    `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() ||
                    "Unnamed User";

                  return (
                    <tr
                      key={user.id}
                      onClick={() => toggleUser(id)}
                      className={`cursor-pointer transition-colors hover:bg-muted/40 ${
                        isChecked ? "bg-primary/5" : ""
                      }`}
                    >
                      <td
                        className="py-2.5 px-3 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Checkbox
                          checked={isChecked}
                          onCheckedChange={() => toggleUser(id)}
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center text-xs shrink-0">
                            {user.firstName?.[0]?.toUpperCase() ?? "U"}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-foreground truncate text-xs">
                              {fullName}
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {user.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-xs font-mono text-muted-foreground">
                        {user.userCode || "—"}
                      </td>
                      <td className="py-2.5 px-3 text-xs">
                        <Badge
                          variant={
                            user.status === "ACTIVE"
                              ? "default"
                              : user.status === "INVITED"
                              ? "outline"
                              : "secondary"
                          }
                          className="text-[10px] uppercase font-medium px-1.5 py-0"
                        >
                          {user.status || "UNKNOWN"}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination controls */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-muted-foreground pt-2">
            <span>
              Showing {users.length} of {totalElements} user(s)
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 w-7 p-0"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0 || isLoading}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="px-2 font-medium">
                Page {page + 1} of {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 w-7 p-0"
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1 || isLoading}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}

        {/* Footer */}
        <DialogFooter className="shrink-0 mt-3 flex items-center justify-between gap-3 sm:gap-0">
          <div className="text-xs text-muted-foreground">
            {selectedUserIds.size > 0 ? (
              <span className="font-medium text-primary">
                {selectedUserIds.size} user(s) selected
              </span>
            ) : (
              <span>Select users to add</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleClose(false)}
              disabled={addMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => addMutation.mutate()}
              disabled={selectedUserIds.size === 0 || addMutation.isPending}
            >
              {addMutation.isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Adding...
                </>
              ) : (
                `Add Selected (${selectedUserIds.size})`
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
