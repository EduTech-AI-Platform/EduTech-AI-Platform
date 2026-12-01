import { useFormValidation } from "@/shared/validation/useFormValidation";
import { FormValidationSummary } from "@/shared/validation/FormValidationSummary";
import { FieldError } from "@/shared/components/datatable/modal/form/FieldError";
import { roleRules } from "../../validation/rbac.validation";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Copy, Download, Plus, RotateCcw, Save, Upload } from "lucide-react";
import { SearchInput } from "@/shared/components/datatable/toolbar/SearchInput";
import ActionButton from "@/shared/components/datatable/common/ActionButton";
import { ImportModal } from "@/shared/components/datatable/dataio/ImportModal";
import { ExportModal } from "@/shared/components/datatable/dataio/ExportModal";
import { ImportResultModal } from "@/shared/components/datatable/dataio/ImportResultModal";
import { downloadBlob, getFilenameFromHeader } from "@/shared/components/datatable/util/dataio.utils";
import type { FileFormat, ImportResult } from "@/shared/types";
import {PermissionMatrix} from "@/features/usermanagement/components/PermissionMatrix";
import { groupPermissionCatalog } from "@/features/usermanagement/utils/permission-matrix.utils";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import {permissionApi, roleApi} from "@/features/usermanagement/api";
import type {PermissionDTO, RoleDTO} from "@/features/usermanagement/types";
import {Button} from "@/shared/components/ui/button";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {useEffect, useMemo, useState} from "react";
import {toast} from "sonner";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";

const getItems = <T, >(page?: { content?: T[]; items?: T[] }) => page?.content ?? page?.items ?? [];

export default function RoleManagementPage() {
    const validation = useFormValidation();
    const queryClient = useQueryClient();

    const [page, setPage] = useState(0);
    const [pageSize, setPageSize] = useState(5);
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearch(searchQuery.trim());
            setPage(0);
        }, 350);
        return () => clearTimeout(handler);
    }, [searchQuery]);

    const rolesPagination = useMemo(() => ({ page: 0, size: 100, sort: "name,asc" }), []);
    const rolesQuery = useQuery({
        queryKey: ["roles", rolesPagination],
        queryFn: () => roleApi.getPage(rolesPagination),
    });

    const permissionsPagination = useMemo(() => ({
        page: 0,
        size: 1000,
        sort: "resource,asc",
    }), []);

    const permissionsQuery = useQuery({
        queryKey: ["permissions", "matrix", permissionsPagination, debouncedSearch],
        queryFn: () => permissionApi.getPage(permissionsPagination, debouncedSearch || undefined),
    });

    const roles = useMemo(() => getItems(rolesQuery.data) as RoleDTO[], [rolesQuery.data]);
    const rawPermissions = useMemo(() => getItems(permissionsQuery.data) as PermissionDTO[], [permissionsQuery.data]);

    const allModuleGroups = useMemo(() => groupPermissionCatalog(rawPermissions), [rawPermissions]);
    const totalModules = allModuleGroups.length;
    const totalPermissions = rawPermissions.length;
    const totalPages = Math.max(1, Math.ceil(totalModules / pageSize));

    const paginatedModuleGroups = useMemo(() => {
        const start = page * pageSize;
        return allModuleGroups.slice(start, start + pageSize);
    }, [allModuleGroups, page, pageSize]);

    const paginatedPermissions = useMemo(() => {
        return paginatedModuleGroups.flatMap((module) =>
            module.functions.flatMap((fn) => fn.permissions)
        );
    }, [paginatedModuleGroups]);

    const [draftsByRole, setDraftsByRole] = useState<Record<string, string[]>>({});
    const [creating, setCreating] = useState(false);
    const [newName, setNewName] = useState("");
    const [newDescription, setNewDescription] = useState("");
    const [cloning, setCloning] = useState(false);
    const [sourceRoleId, setSourceRoleId] = useState<string>("");
    const [cloneName, setCloneName] = useState("");
    const [cloneDescription, setCloneDescription] = useState("");

    const displayRoles = useMemo(() => {
        if (!debouncedSearch) return roles;
        const query = debouncedSearch.toLowerCase();
        const roleMatches = roles.filter(
            (r) =>
                r.name?.toLowerCase().includes(query) ||
                r.description?.toLowerCase().includes(query)
        );
        return roleMatches.length > 0 ? roleMatches : roles;
    }, [roles, debouncedSearch]);

    const paginationItems = useMemo(() => {
        const items: number[] = [];
        const start = Math.max(0, Math.min(page - 2, totalPages - 5));
        const end = Math.min(totalPages, start + 5);
        for (let i = Math.max(0, start); i < end; i++) {
            items.push(i);
        }
        return items;
    }, [page, totalPages]);

    const dirtyRoleIds = useMemo(() => {
        return roles
            .filter((role) => {
                const roleId = String(role.id);
                if (!draftsByRole[roleId]) return false;
                const original = new Set((role.permissionIds ?? []).map(String));
                const draft = draftsByRole[roleId];
                if (draft.length !== original.size) return true;
                return draft.some((id) => !original.has(id));
            })
            .map((role) => String(role.id));
    }, [roles, draftsByRole]);

    const saveMutation = useMutation({
        mutationFn: async () => {
            if (dirtyRoleIds.length === 0) return;
            const promises = dirtyRoleIds.map((roleId) => {
                const role = roles.find((r) => String(r.id) === roleId);
                if (!role) return Promise.resolve();
                const permissionIds = draftsByRole[roleId] ?? (role.permissionIds ?? []).map(String);
                return roleApi.update(roleId, {
                    ...role,
                    permissionIds,
                });
            });
            await Promise.all(promises);
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({queryKey: ["roles"]}),
                queryClient.invalidateQueries({queryKey: ["current-access"]}),
            ]);
            setDraftsByRole({});
            toast.success("Role permissions saved successfully.");
        },
        onError: () => toast.error("Could not save role permissions."),
    });

    const createMutation = useMutation({
        mutationFn: (data?: { name: string; description: string; permissionIds: string[] }) => {
            const payloadName = data ? data.name : newName.trim();
            const payloadDesc = data ? data.description : newDescription.trim();
            const payloadPermissions = data ? data.permissionIds : [];

            return roleApi.create({
                name: payloadName,
                description: payloadDesc,
                isActive: true,
                permissionIds: payloadPermissions,
            } as RoleDTO);
        },
        onSuccess: async (createdRole, variables) => {
            await queryClient.invalidateQueries({queryKey: ["roles"]});

            if (variables?.permissionIds && createdRole?.id) {
                setDraftsByRole((prev) => ({
                    ...prev,
                    [String(createdRole.id)]: variables.permissionIds,
                }));
                setCloning(false);
                setSourceRoleId("");
                setCloneName("");
                setCloneDescription("");
                toast.success(`Role "${createdRole.name}" cloned successfully.`);
            } else {
                setCreating(false);
                setNewName("");
                setNewDescription("");
                toast.success("Role created successfully.");
            }
        },
        onError: (error: unknown) => {
            validation.capture(error);
            toast.error(getApiErrorMessage(error, "Could not create or clone role."));
        },
    });

    const handleSelectSourceRole = (roleId: string) => {
        setSourceRoleId(roleId);
        const sourceRole = roles.find((r) => String(r.id) === roleId);
        if (sourceRole) {
            setCloneName(`${sourceRole.name}_COPY`);
            setCloneDescription(sourceRole.description ? `${sourceRole.description} (Copy)` : "");
        }
    };

    const handleConfirmClone = (e: React.FormEvent) => {
        e.preventDefault();
        if (createMutation.isPending || !validation.check({ name: cloneName, description: cloneDescription }, roleRules, e.currentTarget as HTMLFormElement)) return;
        if (!sourceRoleId) {
            toast.error("Please select a source role to clone.");
            return;
        }
        if (!cloneName.trim()) {
            toast.error("Please enter a role name.");
            return;
        }

        const sourceRole = roles.find((r) => String(r.id) === sourceRoleId);
        if (!sourceRole) return;

        const sourcePermissions =
            draftsByRole[sourceRoleId] ?? (sourceRole.permissionIds ?? []).map(String);

        createMutation.mutate({
            name: cloneName.trim(),
            description: cloneDescription.trim(),
            permissionIds: sourcePermissions,
        });
    };

    const togglePermission = (roleId: string, permissionId?: string) => {
        if (!permissionId) return;
        const role = roles.find((r) => String(r.id) === roleId);
        const current = new Set(
            draftsByRole[roleId] ?? (role?.permissionIds ?? []).map(String)
        );
        if (current.has(permissionId)) {
            current.delete(permissionId);
        } else {
            current.add(permissionId);
        }
        setDraftsByRole((prev) => ({...prev, [roleId]: [...current]}));
    };

    const handleDiscard = () => {
        setDraftsByRole({});
        toast.info("Unsaved changes discarded.");
    };

    const totalSelected = useMemo(() => {
        let count = 0;
        roles.forEach((r) => {
            const ids = draftsByRole[String(r.id)] ?? (r.permissionIds ?? []).map(String);
            count += ids.length;
        });
        return count;
    }, [roles, draftsByRole]);

    const [importOpen, setImportOpen] = useState(false);
    const [exportOpen, setExportOpen] = useState(false);
    const [importResult, setImportResult] = useState<ImportResult | null>(null);
    const [resultOpen, setResultOpen] = useState(false);

    const handleExportFile = async (format: FileFormat) => {
        const res = await roleApi.export(format);
        const contentDisposition = (res as any)?.headers?.["content-disposition"];
        const filename = getFilenameFromHeader(contentDisposition);
        const contentType =
            format === "EXCEL"
                ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                : format === "CSV"
                  ? "text/csv"
                  : "application/pdf";
        const blob = new Blob([(res as any).data], { type: contentType });
        downloadBlob(blob, filename || `roles.${format === "EXCEL" ? "xlsx" : format.toLowerCase()}`);
    };

    const handleImportFile = async (file: File) => {
        const result = await roleApi.import(file);
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["roles"] }),
            queryClient.invalidateQueries({ queryKey: ["permissions"] }),
            queryClient.invalidateQueries({ queryKey: ["current-access"] }),
        ]);
        return result;
    };

    const handleImportSuccess = (result: ImportResult) => {
        setImportResult(result);
        setResultOpen(true);
    };

    const tableAdapter = useMemo(() => ({
        schema: { entityName: "role" },
        importFile: handleImportFile,
        exportFile: handleExportFile,
    }), []);

    const loading = rolesQuery.isLoading || permissionsQuery.isLoading;
    const error = rolesQuery.isError || permissionsQuery.isError;

    return (
        <PageScaffold
      title="Role permission matrix"
      description="Configure permissions across all roles simultaneously. Click any permission model to expand or collapse."
      pathName={{roles: "Roles"}}>

                {(creating || cloning) && <FormValidationSummary errors={validation.errors} />}
                {cloning ? (
                    <form
                        className="grid gap-4 rounded-xl border bg-card p-5 shadow-sm"
                        onSubmit={handleConfirmClone}
                    >
                        <div className="flex items-center justify-between border-b pb-3">
                            <h2 className="text-base font-semibold">Clone Existing Role</h2>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setCloning(false)}
                            >
                                Cancel
                            </Button>
                        </div>

                        <div className="grid gap-3 md:grid-cols-3">
                            <div>
                                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                                    Source Role *
                                </label>
                                <select
                                    className="h-10 w-full rounded-md border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                                    value={sourceRoleId}
                                    onChange={(e) => handleSelectSourceRole(e.target.value)}
                                    required
                                >
                                    <option value="">Select role to clone...</option>
                                    {roles.map((role) => (
                                        <option key={role.id} value={String(role.id)}>
                                            {role.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                                    New Role Name *
                                </label>
                                <input name="name" aria-invalid={!!validation.errors["name"]?.length} aria-describedby={validation.errors["name"]?.length ? "name-error" : undefined} maxLength={roleRules["name"]?.maxLength} min={roleRules["name"]?.min} max={roleRules["name"]?.max}
                                    className="h-10 w-full rounded-md border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                                    placeholder="New role name"
                                    value={cloneName}
                                    onChange={(e) => { setCloneName(e.target.value); validation.clear("name"); }}
                                    required
                                /><FieldError id="name-error" errors={validation.errors["name"]} />
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                                    Description
                                </label>
                                <input name="description" aria-invalid={!!validation.errors["description"]?.length} aria-describedby={validation.errors["description"]?.length ? "description-error" : undefined} maxLength={roleRules["description"]?.maxLength} min={roleRules["description"]?.min} max={roleRules["description"]?.max}
                                    className="h-10 w-full rounded-md border bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                                    placeholder="Role description"
                                    value={cloneDescription}
                                    onChange={(e) => { setCloneDescription(e.target.value); validation.clear("description"); }}
                                /><FieldError id="description-error" errors={validation.errors["description"]} />
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <Button
                                type="submit"
                                disabled={createMutation.isPending || !sourceRoleId || !cloneName.trim()}
                            >
                                {createMutation.isPending ? "Cloning..." : "Confirm & Clone"}
                            </Button>
                        </div>
                    </form>
                ) : null}

                {creating ? (
                    <form
                        className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-[1fr_2fr_auto]"
                        onSubmit={(event) => {
                            event.preventDefault();
                            if (createMutation.isPending || !validation.check({ name: newName, description: newDescription }, roleRules, event.currentTarget)) return;
                            if (!newName.trim()) return;
                            createMutation.mutate(undefined);
                        }}
                    >
                        <input name="name" aria-invalid={!!validation.errors["name"]?.length} aria-describedby={validation.errors["name"]?.length ? "name-error" : undefined} maxLength={roleRules["name"]?.maxLength} min={roleRules["name"]?.min} max={roleRules["name"]?.max}
                            className="h-10 rounded-md border bg-background px-3 text-sm"
                            aria-label="New role name"
                            placeholder="Role name"
                            value={newName}
                            onChange={(event) => { setNewName(event.target.value); validation.clear("name"); }}
                            required
                        /><FieldError id="name-error" errors={validation.errors["name"]} />
                        <input name="description" aria-invalid={!!validation.errors["description"]?.length} aria-describedby={validation.errors["description"]?.length ? "description-error" : undefined} maxLength={roleRules["description"]?.maxLength} min={roleRules["description"]?.min} max={roleRules["description"]?.max}
                            className="h-10 rounded-md border bg-background px-3 text-sm"
                            aria-label="New role description"
                            placeholder="Description"
                            value={newDescription}
                            onChange={(event) => { setNewDescription(event.target.value); validation.clear("description"); }}
                        /><FieldError id="description-error" errors={validation.errors["description"]} />
                        <Button type="submit" disabled={createMutation.isPending}>
                            Create
                        </Button>
                    </form>
                ) : null}

                <section
                    className="sticky top-0 z-20 flex flex-col md:flex-row items-center justify-between gap-3 bg-background/95 backdrop-blur py-2.5 w-full">
                    <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                        <SearchInput
                            search={searchQuery}
                            onSearchChange={setSearchQuery}
                            placeholder="Search..."
                        />
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 w-full md:w-auto">
                        <span className="text-xs text-muted-foreground mr-1">{totalSelected} selected</span>
                        {dirtyRoleIds.length > 0 && (
                            <>
                                <span
                                    className="text-xs bg-amber-500/15 text-amber-500 border border-amber-500/30 px-2.5 py-1 rounded-full font-medium whitespace-nowrap">
                                    {dirtyRoleIds.length} role(s) modified
                                </span>
                                <ActionButton
                                    onClick={handleDiscard}
                                    variant="ghost"
                                    title="Discard"
                                    tooltip="Discard unsaved changes"
                                    icon={<RotateCcw size={16} />}
                                />
                                <ActionButton
                                    onClick={() => saveMutation.mutate()}
                                    disabled={saveMutation.isPending}
                                    variant="default"
                                    title={saveMutation.isPending ? "Saving…" : "Save permissions"}
                                    tooltip="Save permissions"
                                    icon={<Save size={16} />}
                                />
                            </>
                        )}
                        <ActionButton
                            onClick={() => {
                                setCloning((prev) => !prev);
                                setCreating(false);
                            }}
                            variant="secondary"
                            title={cloning ? "Cancel" : "Clone role"}
                            tooltip={cloning ? "Cancel cloning" : "Clone an existing role"}
                            icon={<Copy size={16} />}
                        />
                        <ActionButton
                            onClick={() => setImportOpen(true)}
                            variant="secondary"
                            title="Import"
                            tooltip="Import data"
                            icon={<Upload size={16} />}
                        />
                        <ActionButton
                            onClick={() => setExportOpen(true)}
                            variant="secondary"
                            title="Export"
                            tooltip="Export data"
                            icon={<Download size={16} />}
                        />
                        <ActionButton
                            onClick={() => {
                                setCreating((value) => !value);
                                setCloning(false);
                            }}
                            variant={creating ? "ghost" : "default"}
                            title={creating ? "Cancel" : "Create"}
                            tooltip={creating ? "Cancel creation" : "Create a new role"}
                            icon={<Plus size={16} />}
                        />
                    </div>
                </section>

                {loading ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">Loading role catalog…</p>
                ) : null}
                {error ? (
                    <p role="alert" className="rounded-lg border border-destructive/40 p-4 text-sm">
                        Could not load roles or permissions.
                    </p>
                ) : null}
                {!loading && !error ? (
                    totalModules === 0 ? (
                        <div className="rounded-xl border bg-card p-12 text-center shadow-sm">
                            <p className="text-sm font-medium text-muted-foreground">
                                No modules or permissions found{debouncedSearch ? ` matching "${debouncedSearch}"` : ""}.
                            </p>
                            {debouncedSearch && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="mt-3"
                                    onClick={() => setSearchQuery("")}
                                >
                                    Clear search
                                </Button>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <PermissionMatrix
                                permissions={paginatedPermissions}
                                roles={displayRoles}
                                draftsByRole={draftsByRole}
                                onToggle={togglePermission}
                            />

                            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl border bg-card p-4 shadow-sm text-sm">
                                <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                                    <span>
                                        Showing <strong className="text-foreground">{totalModules === 0 ? 0 : page * pageSize + 1}</strong>–<strong className="text-foreground">{Math.min((page + 1) * pageSize, totalModules)}</strong> of <strong className="text-foreground">{totalModules}</strong> modules
                                        <span className="text-xs text-muted-foreground font-normal ml-1">({totalPermissions} permissions total)</span>
                                    </span>
                                    <div className="flex items-center gap-1.5 ml-2">
                                        <span>Per page:</span>
                                        <select
                                            className="h-8 rounded-md border bg-background px-2 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                                            value={pageSize}
                                            onChange={(e) => {
                                                setPageSize(Number(e.target.value));
                                                setPage(0);
                                            }}
                                        >
                                            <option value={5}>5 modules</option>
                                            <option value={10}>10 modules</option>
                                            <option value={15}>15 modules</option>
                                            <option value={20}>20 modules</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="flex items-center gap-1">
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-8 w-8"
                                        onClick={() => setPage(0)}
                                        disabled={page === 0 || permissionsQuery.isFetching}
                                        title="First page"
                                    >
                                        <ChevronsLeft className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-8 w-8"
                                        onClick={() => setPage((p) => Math.max(0, p - 1))}
                                        disabled={page === 0 || permissionsQuery.isFetching}
                                        title="Previous page"
                                    >
                                        <ChevronLeft className="h-4 w-4" />
                                    </Button>

                                    {paginationItems.map((pIndex) => (
                                        <Button
                                            key={pIndex}
                                            variant={pIndex === page ? "default" : "outline"}
                                            size="sm"
                                            className="h-8 w-8 p-0"
                                            onClick={() => setPage(pIndex)}
                                            disabled={permissionsQuery.isFetching}
                                        >
                                            {pIndex + 1}
                                        </Button>
                                    ))}

                                    <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-8 w-8"
                                        onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                                        disabled={page >= totalPages - 1 || permissionsQuery.isFetching}
                                        title="Next page"
                                    >
                                        <ChevronRight className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-8 w-8"
                                        onClick={() => setPage(totalPages - 1)}
                                        disabled={page >= totalPages - 1 || permissionsQuery.isFetching}
                                        title="Last page"
                                    >
                                        <ChevronsRight className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )
                ) : null}

            <ImportModal
                open={importOpen}
                onOpenChange={setImportOpen}
                table={tableAdapter}
                canImport={true}
                onImportSuccess={handleImportSuccess}
            />
            <ExportModal
                open={exportOpen}
                onOpenChange={setExportOpen}
                table={tableAdapter}
                canExport={true}
            />
            <ImportResultModal
                open={resultOpen}
                onOpenChange={setResultOpen}
                result={importResult}
                onBackToImport={() => {
                    setResultOpen(false);
                    setImportOpen(true);
                }}
            />
        </PageScaffold>
    );
}
