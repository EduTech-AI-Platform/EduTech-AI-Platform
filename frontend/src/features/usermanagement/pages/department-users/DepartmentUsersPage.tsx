import { useState, useMemo } from "react";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { departmentApi, departmentUserApi } from "@/features/usermanagement/api";
import type { DepartmentDTO, UserDTO } from "@/features/usermanagement/types";
import { ProTable } from "@/shared/components/datatable/ProTable";
import { TooltipWrapper } from "@/shared/components/datatable/common/TooltipWrapper";
import { useProTable } from "@/shared/components/datatable/hook/useProTable";
import ActionButton from "@/shared/components/datatable/common/ActionButton";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { UserImportAction } from "@/features/usermanagement/components/import/UserImportAction";
import { AddDepartmentUsersModal } from "./components/AddDepartmentUsersModal";
import { ConfirmRemoveUserDialog } from "./components/ConfirmRemoveUserDialog";
import {
  Building,
  Users,
  UserMinus,
  UserPlus,
  Trash2,
  RefreshCw,
  MapPin,
  GitFork,
} from "lucide-react";
import { toast } from "sonner";
import { OrganizationSidebar } from "../location-department/components/OrganizationSidebar";
import type { EntitySchema, PageResponse, Pagination } from "@/shared/types";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Switch } from "@/shared/components/ui/switch";
import { Label } from "@/shared/components/ui/label";
import { useSearchParams } from "react-router-dom";

const SUB_DEPARTMENT = "Sub-department";

const getDepartmentId = (department: DepartmentDTO) => department.id!;
const getParentId = (department: DepartmentDTO) => department.parentDepartmentId;
const getDepartmentLabel = (department: DepartmentDTO) => department.name || department.code || "";
const matchDepartment = (department: DepartmentDTO, term: string) =>
  Boolean(department.name?.toLowerCase().includes(term) || department.code?.toLowerCase().includes(term) ||
    department.locationName?.toLowerCase().includes(term));

type DepartmentUserRow = UserDTO & { fullName: string; membershipType: string };

/** True when the user belongs to the department itself, not only through a sub-department. */
function isDirectMember(user: UserDTO, departmentId: number | null): boolean {
  if (departmentId === null) return false;
  if (user.departmentIds?.length) {
    return user.departmentIds.some((id) => Number(id) === departmentId);
  }
  return Number(user.departmentId) === departmentId;
}

export default function DepartmentUsersPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedDepartmentId = Number(searchParams.get("departmentId"));
  const { hasPermission, user, access } = usePermissions();
  const canManageMembers = hasPermission("DEPARTMENT_UPDATE") || hasPermission("USER_UPDATE");
  const scopeCacheKey = `${user.email ?? "unknown"}-${JSON.stringify({
    userRead: access?.permissionScopes?.USER_READ ?? null,
    departmentRead: access?.permissionScopes?.DEPARTMENT_READ ?? null,
    departmentUpdate: access?.permissionScopes?.DEPARTMENT_UPDATE ?? null,
    userUpdate: access?.permissionScopes?.USER_UPDATE ?? null,
  })}`;

  // Selected Department state
  const [selectedDeptIdOverride, setSelectedDeptIdOverride] = useState<number | null | undefined>(undefined);
  // When on, members of every sub-department are listed too (read-only rows).
  const [includeSubDepartments, setIncludeSubDepartments] = useState(true);

  // Modal states
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);
  const [userToRemove, setUserToRemove] = useState<DepartmentUserRow | null>(null);
  const [isBulkRemove, setIsBulkRemove] = useState(false);

  // 1. Fetch all departments for Left Column hierarchy
  const { data: deptData, isLoading: deptLoading, refetch: refetchDepts } = useQuery({
    queryKey: ["department-list-all", scopeCacheKey],
    queryFn: () =>
      departmentApi.getPage({ page: 0, size: 500, sort: "name,asc" }),
  });

  const departments: DepartmentDTO[] = useMemo(() => {
    return deptData?.content ?? deptData?.items ?? [];
  }, [deptData]);

  const selectedDeptId = selectedDeptIdOverride !== undefined
    ? selectedDeptIdOverride
    : Number.isFinite(requestedDepartmentId)
        && requestedDepartmentId > 0
        && departments.some((department) => Number(department.id) === requestedDepartmentId)
      ? requestedDepartmentId
      : null;

  // No department is pre-selected unless a dashboard link requested one.
  const selectedDepartment = useMemo(() => {
    return departments.find((d) => Number(d.id) === selectedDeptId) || null;
  }, [departments, selectedDeptId]);

  // 2. Department Users ProTable schema
  const departmentUserSchema = useMemo<EntitySchema>(
    () => ({
      // The flag is part of the name because ProTable keys its query cache by entityName.
      entityName: `department-users-${scopeCacheKey}-${selectedDeptId ?? "none"}-${includeSubDepartments ? "tree" : "direct"}`,
      idField: "id",
      fields: [
        {
          name: "account",
          label: "Account",
          type: "text",
          sortable: true,
          bold: true,
        },
        {
          name: "fullName",
          label: "Member Name",
          type: "text",
          sortable: false,
          bold: true,
        },
        {
          name: "email",
          label: "Email",
          type: "text",
          sortable: true,
          width: 220,
        },
        {
          name: "phone",
          label: "Phone",
          type: "text",
          sortable: false,
          visible: false,
        },
        {
          name: "membershipType",
          label: "Scope Role",
          type: "select",
          // Hidden by default; still in row data to tell sub-department members apart.
          visible: false,
          options: [
            { label: "Primary", value: "Primary" },
            { label: "Secondary", value: "Secondary" },
            { label: SUB_DEPARTMENT, value: SUB_DEPARTMENT },
          ],
          sortable: false,
        },
        {
          name: "departmentNames",
          label: "Departments",
          type: "text",
          sortable: false,
        },
        {
          name: "status",
          label: "Account Status",
          type: "select",
          options: [
            { label: "Active", value: "ACTIVE" },
            { label: "Invited", value: "INVITED" },
            { label: "Locked", value: "LOCKED" },
            { label: "Suspended", value: "SUSPENDED" },
            { label: "Deactivated", value: "DEACTIVATED" },
          ],
          sortable: true,
          filterable: true,
          filterType: "select",
          filterOptions: [
            { label: "Active", value: "ACTIVE" },
            { label: "Invited", value: "INVITED" },
            { label: "Locked", value: "LOCKED" },
            { label: "Suspended", value: "SUSPENDED" },
            { label: "Deactivated", value: "DEACTIVATED" },
          ],
        },
      ],
    }),
    [scopeCacheKey, selectedDeptId, includeSubDepartments]
  );

  // ProTable API adapter
  const tableApi = useMemo(
    () => ({
      getPage: async (pagination: Pagination, search?: string): Promise<PageResponse<DepartmentUserRow>> => {
        const page = pagination.page ?? 0;
        const size = pagination.size ?? 10;
        if (!selectedDeptId || !departments.some((department) => Number(department.id) === selectedDeptId)) {
          return {
            content: [],
            items: [],
            page,
            size,
            totalElements: 0,
            totalPages: 0,
            hasNext: false,
            hasPrevious: false,
          };
        }
        const sortEntries = Array.isArray(pagination.sort)
          ? pagination.sort
          : pagination.sort
            ? [pagination.sort]
            : [];
        const res = await departmentUserApi.getDepartmentUsers(selectedDeptId, {
          search: search?.trim() || undefined,
          page,
          size,
          sort: sortEntries[0],
          includeSubDepartments: includeSubDepartments || undefined,
        });
        const content = (res.content ?? res.items ?? []).map(
          (u): DepartmentUserRow => ({
            ...u,
            fullName:
              `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() ||
              u.email ||
              "Unnamed User",
            membershipType: !isDirectMember(u, selectedDeptId)
              ? SUB_DEPARTMENT
              : Number(u.departmentId) === Number(selectedDeptId)
                ? "Primary"
                : "Secondary",
          })
        );
        return {
          ...res,
          content,
          items: content,
        };
      },
      delete: async (userId: number) => {
        if (!selectedDeptId) return;
        return departmentUserApi.removeUser(selectedDeptId, userId);
      },
    }),
    [departments, selectedDeptId, includeSubDepartments]
  );

  // Setup ProTable
  const table = useProTable(tableApi, departmentUserSchema, {
    permissionOverrides: {
      canRead: !!selectedDeptId,
      // "Create" here means adding existing users to the department (see renderFormModal)
      canCreate: !!selectedDeptId && canManageMembers,
      canUpdate: false,
      canDelete: false,
      canImport: false,
      canExport: false,
    },
  });

  const handleSelectDepartment = (id: number | null) => {
    setSelectedDeptIdOverride(id);
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("departmentId");
      return next;
    }, { replace: true });
    table.setPage(0);
    table.setSelected([]);
    table.setSearch("");
  };

  const handleToggleSubDepartments = (checked: boolean) => {
    setIncludeSubDepartments(checked);
    table.setPage(0);
    table.setSelected([]);
  };

  // Sub-department members can't be removed from here: they don't belong to this department directly.
  const inheritedIds = useMemo(
    () =>
      new Set(
        ((table.data ?? []) as DepartmentUserRow[])
          .filter((row) => row.membershipType === SUB_DEPARTMENT)
          .map((row) => Number(row.id))
      ),
    [table.data]
  );
  const removableSelectedIds = table.selected
    .map(Number)
    .filter((id: number) => !inheritedIds.has(id));

  // Remove mutation (single or bulk)
  const removeMutation = useMutation({
    mutationFn: async () => {
      if (!selectedDeptId) return;
      if (isBulkRemove) {
        await departmentUserApi.removeUsers(selectedDeptId, removableSelectedIds);
      } else if (userToRemove?.id) {
        await departmentUserApi.removeUser(
          selectedDeptId,
          Number(userToRemove.id)
        );
      }
    },
    onSuccess: () => {
      const count = isBulkRemove ? removableSelectedIds.length : 1;
      toast.success(
        `Successfully removed ${count} user(s) from ${selectedDepartment?.name || "department"}.`
      );
      queryClient.invalidateQueries({
        queryKey: [departmentUserSchema.entityName],
      });
      refetchDepts();
      queryClient.invalidateQueries({
        queryKey: ["available-users-for-dept", selectedDeptId],
      });
      table.setSelected([]);
      setRemoveDialogOpen(false);
      setUserToRemove(null);
      setIsBulkRemove(false);
    },
    onError: () => {
      toast.error("Failed to remove user(s) from department.");
    },
  });

  const handleOpenSingleRemove = (user: DepartmentUserRow) => {
    setUserToRemove(user);
    setIsBulkRemove(false);
    setRemoveDialogOpen(true);
  };

  const handleOpenBulkRemove = () => {
    if (removableSelectedIds.length === 0) return;
    setUserToRemove(null);
    setIsBulkRemove(true);
    setRemoveDialogOpen(true);
  };

  return (
    <PageScaffold
      title="Department Members"
      description={canManageMembers
        ? "Select a department to review and manage its members."
        : "Review members in the departments assigned to you."}
      fill
      pathName={{ "department-users": "Department Members" }}>
      <div className="flex-1 flex flex-col md:flex-row gap-5 min-h-0 h-full w-full">
        {/* Left Column: Department Hierarchy */}
        <div className="w-full md:w-64 lg:w-70 shrink-0">
          <OrganizationSidebar<DepartmentDTO>
            title="Departments"
            icon={Building}
            count={departments.length}
            headerActions={
              <TooltipWrapper content="Refresh departments">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0"
                  onClick={() => refetchDepts()}
                >
                  <RefreshCw className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </TooltipWrapper>
            }
            searchPlaceholder="Search departments..."
            items={departments}
            getId={getDepartmentId}
            getParentId={getParentId}
            getLabel={getDepartmentLabel}
            searchFilter={matchDepartment}
            selectedId={selectedDeptId}
            onSelect={(id) => handleSelectDepartment(id !== null ? Number(id) : null)}
            renderBadge={(d) => {
              // Rolled up: distinct users of this department and all its sub-departments.
              const userCount = d.totalUserCount ?? d.userCount ?? 0;
              return (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-muted text-muted-foreground shrink-0">
                  {userCount}
                </span>
              );
            }}
            renderSubtext={(d) => (
              <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-0.5">
                <span className="font-mono text-[10px]">{d.code}</span>
                {d.locationName && (
                  <span className="flex items-center gap-1 truncate max-w-[110px] text-[10px]">
                    <MapPin className="h-2.5 w-2.5 shrink-0 text-muted-foreground/70" />
                    <span className="truncate">{d.locationName}</span>
                  </span>
                )}
              </div>
            )}
            loading={deptLoading}
            emptyMessage="No departments found"
          />
        </div>

        {/* Right Column: Department Overview & ProTable */}
        <div className="flex-1 min-w-0 min-h-0 h-full flex flex-col bg-card border rounded-xl overflow-hidden shadow-xs">
          {!selectedDepartment ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-muted-foreground gap-3">
              <Building className="h-12 w-12 text-muted-foreground/40" />
              <p className="font-medium text-sm">Please select a department from the left panel</p>
              <p className="text-xs text-muted-foreground/80">
                {canManageMembers ? "Department members and available management actions will appear here." : "Department members will appear here."}
              </p>
            </div>
          ) : (
            <>
              {/* Department Overview Banner */}
              <div className="p-4 border-b bg-gradient-to-r from-muted/30 via-background to-muted/20 shrink-0">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-xl font-bold text-foreground tracking-tight">
                        {selectedDepartment.name}
                      </h2>
                      <Badge variant="outline" className="font-mono text-xs">
                        {selectedDepartment.code}
                      </Badge>
                      <Badge
                        variant={selectedDepartment.isActive ? "default" : "secondary"}
                        className="text-[10px] uppercase font-semibold px-2 py-0"
                      >
                        {selectedDepartment.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>

                    {/* Metadata tags */}
                    <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                      {selectedDepartment.locationName && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-primary/70" />
                          <span>{selectedDepartment.locationName}</span>
                        </span>
                      )}
                      {selectedDepartment.parentDepartmentName && (
                        <span className="flex items-center gap-1">
                          <GitFork className="h-3.5 w-3.5 text-primary/70" />
                          <span>Parent: {selectedDepartment.parentDepartmentName}</span>
                        </span>
                      )}
                      <span className="flex items-center gap-1 font-medium text-foreground">
                        <Users className="h-3.5 w-3.5 text-primary" />
                        <span>{table.total} Member(s)</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Department Users ProTable */}
              <div className="flex-1 min-h-0 p-4 overflow-hidden">
                <ProTable
                  formAppearance="management"
                  table={table}
                  leadingActions={
                    <>
                      <div className="flex items-center gap-2 px-1">
                        <Switch
                          id="include-sub-departments"
                          size="sm"
                          checked={includeSubDepartments}
                          onCheckedChange={handleToggleSubDepartments}
                        />
                        <Label
                          htmlFor="include-sub-departments"
                          className="text-xs font-medium whitespace-nowrap cursor-pointer"
                        >
                          Include sub-departments
                        </Label>
                      </div>
                      <UserImportAction
                        departmentId={selectedDeptId ?? undefined}
                        disabled={!selectedDepartment.isActive}
                        appearance="toolbar"
                      />
                    </>
                  }
                  headerActions={
                    <div className="flex items-center gap-2">
                      {table.permission?.canCreate && (
                        <ActionButton
                          onClick={() => table.openCreate()}
                          tooltip="Add existing users to this department"
                          title="Add Members"
                          variant="default"
                          icon={<UserPlus size={16} />}
                        />
                      )}
                      {canManageMembers && removableSelectedIds.length > 0 && (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={handleOpenBulkRemove}
                          className="h-8 gap-1.5 text-xs shadow-xs"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                          <span>Remove Selected ({removableSelectedIds.length})</span>
                        </Button>
                      )}
                    </div>
                  }
                  renderRowActions={(user: DepartmentUserRow) =>
                    !canManageMembers || user.membershipType === SUB_DEPARTMENT ? null : (
                    <TooltipWrapper content="Remove user from this department">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label="Remove user from this department"
                        onClick={() => handleOpenSingleRemove(user)}
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TooltipWrapper>
                  )}
                  autoPageSize={false}
                  // Only a remove action per row, so the default 152px is wasted space.
                  actionColumnWidth={112}
                  // ProTable's create flow (openCreate -> isFormOpen) opens the
                  // "add existing users" picker instead of a new-entity form.
                  renderFormModal={({ open, onClose }) => (
                    <AddDepartmentUsersModal
                      open={open}
                      onOpenChange={onClose}
                      departmentId={selectedDeptId}
                      departmentName={selectedDepartment.name}
                      onSuccess={() => {
                        queryClient.invalidateQueries({
                          queryKey: [departmentUserSchema.entityName],
                        });
                        refetchDepts();
                        queryClient.invalidateQueries({
                          queryKey: ["available-users-for-dept", selectedDeptId],
                        });
                      }}
                    />
                  )}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Confirm Remove Dialog */}
      <ConfirmRemoveUserDialog
        open={removeDialogOpen}
        onOpenChange={setRemoveDialogOpen}
        title={
          isBulkRemove
            ? `Remove ${removableSelectedIds.length} User(s)?`
            : `Remove ${userToRemove?.fullName || "user"} from ${selectedDepartment?.name || "department"
            }?`
        }
        description={
          isBulkRemove
            ? `Are you sure you want to remove the selected ${removableSelectedIds.length} user(s) from "${selectedDepartment?.name}"? They will no longer belong to this department.`
            : `Are you sure you want to remove ${userToRemove
              ? `${userToRemove.firstName ?? ""} ${userToRemove.lastName ?? ""}`.trim() ||
              userToRemove.email
              : "this user"
            } from "${selectedDepartment?.name}"?`
        }
        onConfirm={async () => {
          await removeMutation.mutateAsync();
        }}
        loading={removeMutation.isPending}
      />
    </PageScaffold>
  );
}
