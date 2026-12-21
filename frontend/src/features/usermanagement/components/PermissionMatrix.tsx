import { useMemo, useState } from "react";
import type { PermissionDTO, RoleDTO } from "@/features/usermanagement/types";
import { groupPermissionCatalog } from "@/features/usermanagement/utils/permission-matrix.utils";
import { Badge } from "@/shared/components/ui/badge";

interface PermissionMatrixProps {
  permissions: PermissionDTO[];
  roles?: RoleDTO[];
  draftsByRole?: Record<string, string[]>;
  selectedPermissionIds?: Set<string>;
  onToggle: (roleId: string, permissionId?: string) => void;
}

function humanizeCode(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function PermissionMatrix({
  permissions,
  roles = [],
  draftsByRole = {},
  selectedPermissionIds,
  onToggle,
}: PermissionMatrixProps) {
  const groups = useMemo(() => groupPermissionCatalog(permissions), [permissions]);
  const [resourceSearch, setResourceSearch] = useState("");
  const [selectedResourceKey, setSelectedResourceKey] = useState("");
  const [openModules, setOpenModules] = useState<Record<string, boolean>>({});
  const [view, setView] = useState<"resource" | "role">("resource");
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const isMatrixMode = roles.length > 0;

  const visibleGroups = useMemo(() => {
    const query = resourceSearch.trim().toLowerCase();
    if (!query) return groups;

    return groups
      .map((group) => ({
        ...group,
        resources: group.resources.filter((resource) => {
          const searchableText = [
            group.moduleCode,
            resource.resource,
            ...resource.permissions.flatMap((permission) => [
              permission.code,
              permission.action,
              permission.name,
            ]),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          return searchableText.includes(query);
        }),
      }))
      .filter((group) => group.resources.length > 0);
  }, [groups, resourceSearch]);

  const resources = useMemo(
    () => visibleGroups.flatMap((group) =>
      group.resources.map((resource) => ({
        key: `${group.moduleCode}::${resource.resource}`,
        moduleCode: group.moduleCode,
        resource,
      })),
    ),
    [visibleGroups],
  );
  const activeResource =
    resources.find((item) => item.key === selectedResourceKey) ?? resources[0];

  const handleToggle = (roleId: string, permissionId: string) => {
    if (isMatrixMode) {
      onToggle(roleId, permissionId);
    } else {
      onToggle(permissionId);
    }
  };

  if (groups.length === 0) {
    return <p className="text-sm text-muted-foreground">No active permissions found.</p>;
  }

  if (isMatrixMode && view === "role") {
    const activeRole = roles.find((role) => String(role.id) === selectedRoleId) ?? roles[0];
    const roleId = String(activeRole.id);
    const selected = new Set(draftsByRole[roleId] ?? (activeRole.permissionIds ?? []).map(String));
    return (
      <div className="space-y-4">
        <label className="block text-sm font-medium">
          View by
          <select aria-label="View permissions by" value={view} onChange={(event) => setView(event.target.value as "resource" | "role")} className="ml-2 h-10 rounded-md border bg-background px-3">
            <option value="resource">Resource</option><option value="role">Role</option>
          </select>
        </label>
        <label className="block text-sm font-medium">
          Role
          <select aria-label="Select role" value={roleId} onChange={(event) => setSelectedRoleId(event.target.value)} className="ml-2 h-10 rounded-md border bg-background px-3">
            {roles.map((role) => <option key={role.id} value={String(role.id)}>{role.name}</option>)}
          </select>
        </label>
        <p className="text-sm text-muted-foreground">Permissions shown reflect the current page and search filters.</p>
        <PermissionMatrix permissions={permissions} selectedPermissionIds={selected} onToggle={(id) => onToggle(roleId, id)} />
      </div>
    );
  }

  if (isMatrixMode) {
    return (
      <div className="space-y-3">
      <label className="block text-sm font-medium">View by
        <select aria-label="View permissions by" value={view} onChange={(event) => setView(event.target.value as "resource" | "role")} className="ml-2 h-10 rounded-md border bg-background px-3">
          <option value="resource">Resource</option><option value="role">Role</option>
        </select>
      </label>
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(220px,260px)_minmax(0,1fr)]">
        <aside className="flex min-w-0 flex-col rounded-lg border bg-card p-3 lg:max-h-[520px]" aria-label="Permission resources">
          <div className="mb-2.5 shrink-0">
            <label htmlFor="permission-resource-search" className="mb-1 block text-sm font-medium">
              Find a resource
            </label>
            <input
              id="permission-resource-search"
              type="search"
              value={resourceSearch}
              onChange={(event) => setResourceSearch(event.target.value)}
              placeholder="Resource or permission code"
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <nav aria-label="Resources by module" className="max-h-56 flex-1 space-y-3 overflow-y-auto pr-1 lg:max-h-none">
            {visibleGroups.map((group) => (
              <section key={group.moduleCode} aria-label={`${humanizeCode(group.moduleCode)} module`}>
                <h3 className="mb-1 px-2 text-xs font-semibold text-muted-foreground">
                  {humanizeCode(group.moduleCode)}
                </h3>
                <ul className="space-y-0.5">
                  {group.resources.map((resource) => {
                    const key = `${group.moduleCode}::${resource.resource}`;
                    const selected = activeResource?.key === key;
                    return (
                      <li key={resource.resource}>
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setSelectedResourceKey(key)}
                          className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                            selected ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{humanizeCode(resource.resource)}</span>
                            <span className="block truncate text-xs font-normal text-muted-foreground">
                              {resource.resource}
                            </span>
                          </span>
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                            {resource.permissions.length}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            {visibleGroups.length === 0 && (
              <p className="px-2 py-4 text-sm text-muted-foreground">
                No resources match “{resourceSearch}”. Try a permission code or action name.
              </p>
            )}
          </nav>
        </aside>

        <section className="flex min-w-0 flex-col overflow-hidden rounded-lg border bg-card lg:max-h-[520px]" aria-label="Role permissions for selected resource">
          {activeResource ? (
            <>
              <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">
                    {humanizeCode(activeResource.moduleCode)} / {activeResource.moduleCode}
                  </p>
                  <div className="flex items-baseline gap-2">
                    <h2 className="text-base font-semibold">{humanizeCode(activeResource.resource.resource)}</h2>
                    <span className="truncate text-xs text-muted-foreground">{activeResource.resource.resource}</span>
                  </div>
                </div>
                <Badge variant="outline" className="text-xs font-normal">
                  {activeResource.resource.permissions.length} permissions
                </Badge>
              </header>

              <div
                tabIndex={0}
                aria-label="Role permissions matrix scroll container"
                className="max-h-[420px] flex-1 overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-ring lg:max-h-none"
              >
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="sticky top-0 z-20 bg-card shadow-[inset_0_-1px_0_var(--border)]">
                    <tr className="text-xs text-muted-foreground">
                      <th scope="col" className="sticky left-0 top-0 z-30 min-w-52 max-w-64 border-r bg-card px-3.5 py-2.5 font-medium">
                        Permission
                      </th>
                      {roles.map((role) => {
                        const roleId = String(role.id);
                        const grantedIds = new Set(
                          draftsByRole[roleId] ?? (role.permissionIds ?? []).map(String),
                        );
                        const grantedCount = activeResource.resource.permissions.filter((permission) =>
                          grantedIds.has(String(permission.id)),
                        ).length;
                        return (
                          <th key={roleId} scope="col" className="min-w-28 max-w-36 px-2.5 py-2.5 text-center font-medium">
                            <span className="block truncate text-xs font-semibold text-foreground" title={role.name}>
                              {role.name}
                            </span>
                            <span className="mt-0.5 block text-xs font-normal tabular-nums">
                              {grantedCount}/{activeResource.resource.permissions.length}
                            </span>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {activeResource.resource.permissions.map((permission) => {
                      const permissionId = String(permission.id);
                      const code = permission.code || permission.name || permissionId;
                      return (
                        <tr key={permissionId} className="border-b last:border-b-0 hover:bg-muted/30">
                          <th scope="row" className="sticky left-0 z-10 min-w-52 max-w-64 border-r bg-card px-3.5 py-2 text-left font-normal">
                            <span className="block text-sm font-medium text-foreground">
                              {humanizeCode(permission.action || code)}
                            </span>
                            <code className="block truncate text-xs text-muted-foreground" title={code}>{code}</code>
                          </th>
                          {roles.map((role) => {
                            const roleId = String(role.id);
                            const rolePermissionIds = new Set(
                              draftsByRole[roleId] ?? (role.permissionIds ?? []).map(String),
                            );
                            return (
                              <td key={roleId} className="px-2.5 py-1.5 text-center">
                                <label className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-md outline-none hover:bg-muted focus-within:ring-2 focus-within:ring-ring">
                                  <input
                                    type="checkbox"
                                    checked={rolePermissionIds.has(permissionId)}
                                    onChange={() => handleToggle(roleId, permissionId)}
                                    className="h-4 w-4 accent-primary"
                                    aria-label={`${role.name}: ${code}`}
                                  />
                                </label>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="p-6 text-sm text-muted-foreground">
              Select a resource to review its permissions by role.
            </p>
          )}
        </section>
      </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {groups.map((module) => {
        const isOpen = openModules[module.moduleCode] ?? true;
        const modulePermissions = module.resources.flatMap((resource) => resource.permissions);
        return (
          <section key={module.moduleCode} className="overflow-hidden rounded-lg border bg-card">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenModules((previous) => ({
                ...previous,
                [module.moduleCode]: !isOpen,
              }))}
              className="flex min-h-12 w-full items-center justify-between gap-3 border-b px-4 py-3 text-left outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>
                <span className="block font-semibold">{humanizeCode(module.moduleCode)}</span>
                <span className="text-xs text-muted-foreground">
                  {module.resources.length} resources · {modulePermissions.length} permissions
                </span>
              </span>
              <span className="text-xs text-muted-foreground">{isOpen ? "Collapse" : "Expand"}</span>
            </button>

            {isOpen && (
              <div className="divide-y p-4">
                {module.resources.map((resource) => (
                  <section key={resource.resource} className="py-4 first:pt-0 last:pb-0">
                    <h3 className="mb-2 text-sm font-semibold">{humanizeCode(resource.resource)}</h3>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {resource.permissions.map((permission) => {
                        const id = String(permission.id);
                        const code = permission.code || permission.name || id;
                        return (
                          <label
                            key={id}
                            className="flex min-h-11 cursor-pointer items-start gap-2 rounded-md border p-3 text-sm outline-none hover:bg-muted/50 focus-within:ring-2 focus-within:ring-ring"
                          >
                            <input
                              type="checkbox"
                              checked={selectedPermissionIds?.has(id)}
                              onChange={() => handleToggle("", id)}
                              aria-label={code}
                              className="mt-0.5 accent-primary"
                            />
                            <span className="min-w-0">
                              <span className="block font-medium">{humanizeCode(permission.action || code)}</span>
                              <code className="block break-all text-xs text-muted-foreground">{code}</code>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
