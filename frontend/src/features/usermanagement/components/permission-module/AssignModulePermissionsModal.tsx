import type { PermissionDTO } from "@/features/usermanagement/types/permission";
import type { PermissionModuleDTO } from "@/features/usermanagement/types/permission-module";
import { permissionModuleApi } from "@/features/usermanagement/api/permission-module.api";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Loader2, Search, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type PermissionTab = "add" | "assigned";
const PAGE_SIZE = 10;

interface AssignModulePermissionsModalProps {
  module: PermissionModuleDTO;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AssignModulePermissionsModal({ module, open, onOpenChange }: AssignModulePermissionsModalProps) {
  const queryClient = useQueryClient();
  const moduleId = Number(module.id);
  const [tab, setTab] = useState<PermissionTab>("add");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [includeOtherModules, setIncludeOtherModules] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const addQuery = useQuery({
    queryKey: ["permission-module", moduleId, "assignable-permissions", search, page, includeOtherModules],
    queryFn: () => permissionModuleApi.getAssignablePermissions(moduleId, {
      search: search.trim(),
      unassignedOnly: !includeOtherModules,
      page,
      size: PAGE_SIZE,
    }),
    enabled: open && Number.isFinite(moduleId) && tab === "add",
    placeholderData: keepPreviousData,
  });

  const assignedQuery = useQuery({
    queryKey: ["permission-module", moduleId, "permissions", search, page],
    queryFn: () => permissionModuleApi.getPermissions(moduleId, { search: search.trim(), page, size: PAGE_SIZE }),
    enabled: open && Number.isFinite(moduleId) && tab === "assigned",
    placeholderData: keepPreviousData,
  });

  const activeQuery = tab === "add" ? addQuery : assignedQuery;
  const permissions = useMemo(() => activeQuery.data?.content ?? [], [activeQuery.data?.content]);
  const totalElements = activeQuery.data?.totalElements ?? 0;
  const totalPages = Math.max(1, activeQuery.data?.totalPages ?? 1);

  const groupedPermissions = useMemo(() => {
    const grouped = new Map<string, PermissionDTO[]>();
    permissions.forEach((permission) => {
      const resource = permission.resource || "Other";
      grouped.set(resource, [...(grouped.get(resource) ?? []), permission]);
    });
    return [...grouped.entries()].sort(([left], [right]) => left.localeCompare(right));
  }, [permissions]);

  const selectedOnPage = permissions
    .map((permission) => Number(permission.id))
    .filter((id) => Number.isFinite(id) && selectedIds.has(id));
  const allPageSelected = permissions.length > 0 && selectedOnPage.length === permissions.length;

  const invalidatePermissionCaches = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["permission-module"] }),
      queryClient.invalidateQueries({ queryKey: ["permission-catalog"] }),
      queryClient.invalidateQueries({ queryKey: ["permission"] }),
      queryClient.invalidateQueries({ queryKey: ["permission-matrix"] }),
    ]);
  };

  const assignMutation = useMutation({
    mutationFn: () => permissionModuleApi.assignPermissions(moduleId, [...selectedIds]),
    onSuccess: async () => {
      await invalidatePermissionCaches();
      setSelectedIds(new Set());
      toast.success(`Assigned ${selectedIds.size} permission(s) to ${module.name}.`);
    },
    onError: () => toast.error("Could not assign the selected permissions."),
  });

  const unassignMutation = useMutation({
    mutationFn: () => permissionModuleApi.unassignPermissions(moduleId, [...selectedIds]),
    onSuccess: async () => {
      await invalidatePermissionCaches();
      setSelectedIds(new Set());
      toast.success(`Removed ${selectedIds.size} permission(s) from ${module.name}.`);
    },
    onError: () => toast.error("Could not remove the selected permissions."),
  });

  const selectPage = () => {
    setSelectedIds((current) => {
      const next = new Set(current);
      permissions.forEach((permission) => {
        const id = Number(permission.id);
        if (!Number.isFinite(id)) return;
        if (allPageSelected) next.delete(id);
        else next.add(id);
      });
      return next;
    });
  };

  const selectPermission = (id: number) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const changeTab = (value: string) => {
    setTab(value as PermissionTab);
    setPage(0);
    setSelectedIds(new Set());
  };

  const changeSearch = (value: string) => {
    setSearch(value);
    setPage(0);
    setSelectedIds(new Set());
  };

  const assignedCount = assignedQuery.data?.totalElements ?? module.permissionCount ?? 0;
  const isMutationPending = assignMutation.isPending || unassignMutation.isPending;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setTab("add");
          setSearch("");
          setPage(0);
          setIncludeOtherModules(false);
          setSelectedIds(new Set());
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="um-form app-form-dialog flex max-h-[88vh] flex-col overflow-hidden p-6 sm:max-w-3xl">
        <DialogHeader className="shrink-0 space-y-1">
          <div className="flex items-center gap-2 text-primary">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold">Manage permissions</DialogTitle>
              <DialogDescription className="mt-1 text-xs">
                Classify backend-registered permission codes in {module.name}.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Tabs value={tab} onValueChange={changeTab} className="min-h-0 flex-1">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="add">Add Permissions</TabsTrigger>
            <TabsTrigger value="assigned">Assigned ({assignedCount})</TabsTrigger>
          </TabsList>

          <div className="mt-4 flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                value={search}
                onChange={(event) => changeSearch(event.target.value)}
                placeholder="Search code, resource, action..."
                aria-label="Search permissions"
                className="pl-9"
              />
            </div>
            {tab === "add" && (
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={includeOtherModules}
                  onCheckedChange={(checked) => {
                    setIncludeOtherModules(checked === true);
                    setPage(0);
                    setSelectedIds(new Set());
                  }}
                  aria-label="Include permissions from other modules"
                />
                Include permissions from other modules (move)
              </label>
            )}
          </div>

          <TabsContent value="add" className="mt-3 min-h-0 flex-1">
            <PermissionList
              groups={groupedPermissions}
              selectedIds={selectedIds}
              allPageSelected={allPageSelected}
              loading={addQuery.isLoading}
              error={addQuery.isError}
              showCurrentModule={includeOtherModules}
              onSelectPage={selectPage}
              onSelectPermission={selectPermission}
            />
          </TabsContent>
          <TabsContent value="assigned" className="mt-3 min-h-0 flex-1">
            <PermissionList
              groups={groupedPermissions}
              selectedIds={selectedIds}
              allPageSelected={allPageSelected}
              loading={assignedQuery.isLoading}
              error={assignedQuery.isError}
              onSelectPage={selectPage}
              onSelectPermission={selectPermission}
            />
          </TabsContent>
        </Tabs>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t pt-3 text-xs text-muted-foreground">
          <span>{activeQuery.isLoading ? "Loading permissions…" : `${permissions.length} of ${totalElements} permissions`}</span>
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <Button type="button" size="icon-sm" variant="outline" aria-label="Previous page" disabled={page === 0 || activeQuery.isFetching} onClick={() => setPage((current) => Math.max(0, current - 1))}>
                <ChevronLeft className="size-4" />
              </Button>
              <span>Page {page + 1} of {totalPages}</span>
              <Button type="button" size="icon-sm" variant="outline" aria-label="Next page" disabled={page >= totalPages - 1 || activeQuery.isFetching} onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}>
                <ChevronRight className="size-4" />
              </Button>
            </div>
          )}
        </div>

        <DialogFooter className="shrink-0 items-center justify-between gap-3 sm:flex-row">
          <span className="text-xs text-muted-foreground">
            {selectedIds.size > 0 ? `${selectedIds.size} permission(s) selected` : "Select permissions on this page"}
          </span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isMutationPending}>Close</Button>
            {tab === "add" ? (
              <Button type="button" onClick={() => assignMutation.mutate()} disabled={selectedIds.size === 0 || isMutationPending || module.isActive === false}>
                {assignMutation.isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                Assign Selected ({selectedIds.size})
              </Button>
            ) : (
              <Button type="button" variant="destructive" onClick={() => unassignMutation.mutate()} disabled={selectedIds.size === 0 || isMutationPending}>
                {unassignMutation.isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                Unassign Selected ({selectedIds.size})
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PermissionList({
  groups,
  selectedIds,
  allPageSelected,
  loading,
  error,
  showCurrentModule = false,
  onSelectPage,
  onSelectPermission,
}: {
  groups: [string, PermissionDTO[]][];
  selectedIds: Set<number>;
  allPageSelected: boolean;
  loading: boolean;
  error: boolean;
  showCurrentModule?: boolean;
  onSelectPage: () => void;
  onSelectPermission: (id: number) => void;
}) {
  if (loading) return <div className="flex h-52 items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Loading permissions…</div>;
  if (error) return <div role="alert" className="rounded-md border border-destructive/40 p-4 text-sm">Could not load permissions. Try again.</div>;
  if (!groups.length) return <div className="flex h-52 items-center justify-center text-sm text-muted-foreground">No permissions found for this filter.</div>;

  return (
    <div className="h-full min-h-0 overflow-y-auto rounded-md border">
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b bg-muted/70 px-3 py-2 text-xs font-medium">
        <Checkbox checked={allPageSelected} onCheckedChange={onSelectPage} aria-label="Select all on page" />
        Select all on page
      </div>
      {groups.map(([resource, permissions]) => (
        <section key={resource} aria-label={`${resource} permissions`}>
          <div className="border-b bg-muted/30 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{resource}</div>
          {permissions.map((permission) => {
            const id = Number(permission.id);
            return (
              <label key={permission.id} className="flex min-w-0 cursor-pointer items-center gap-3 border-b px-3 py-2.5 last:border-b-0 hover:bg-muted/30">
                <Checkbox
                  checked={selectedIds.has(id)}
                  onCheckedChange={() => Number.isFinite(id) && onSelectPermission(id)}
                  aria-label={`Select ${permission.code ?? permission.id}`}
                  disabled={!Number.isFinite(id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-xs font-semibold">{permission.code}</span>
                  <span className="block truncate text-xs text-muted-foreground">{permission.name || permission.action || "Permission"}</span>
                </span>
                {showCurrentModule && permission.moduleCode && <Badge variant="secondary" className="shrink-0">{permission.moduleCode}</Badge>}
                {permission.action && <Badge variant="outline" className="shrink-0">{permission.action}</Badge>}
              </label>
            );
          })}
        </section>
      ))}
    </div>
  );
}
