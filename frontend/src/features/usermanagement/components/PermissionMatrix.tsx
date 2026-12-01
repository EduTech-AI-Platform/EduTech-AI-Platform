import { useMemo, useState } from "react";
import type { PermissionDTO, RoleDTO } from "@/features/usermanagement/types";
import { groupPermissionCatalog } from "@/features/usermanagement/utils/permission-matrix.utils";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";

interface PermissionMatrixProps {
  permissions: PermissionDTO[];
  roles?: RoleDTO[];
  draftsByRole?: Record<string, string[]>;
  selectedPermissionIds?: Set<string>;
  onToggle: (roleId: string, permissionId?: string) => void;
}

export function PermissionMatrix({
  permissions,
  roles = [],
  draftsByRole = {},
  selectedPermissionIds,
  onToggle,
}: PermissionMatrixProps) {
  const groups = useMemo(() => groupPermissionCatalog(permissions), [permissions]);

  const [openModules, setOpenModules] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    groups.forEach((g) => {
      initial[g.moduleCode] = true;
    });
    return initial;
  });

  const toggleModule = (moduleCode: string) => {
    setOpenModules((prev) => ({
      ...prev,
      [moduleCode]: !prev[moduleCode],
    }));
  };

  const handleToggle = (roleId: string, permissionId: string) => {
    if (roles.length > 0) {
      onToggle(roleId, permissionId);
    } else {
      onToggle(permissionId);
    }
  };

  if (groups.length === 0) {
    return <p className="text-sm text-muted-foreground">No permissions found.</p>;
  }

  const isMatrixMode = roles.length > 0;

  return (
    <div className="space-y-4">
      {groups.map((module) => {
        const isOpen = !!openModules[module.moduleCode];
        const modulePermissions = module.functions.flatMap((f) => f.permissions);
        const modulePermIds = modulePermissions.map((p) => String(p.id));

        return (
          <section
            key={module.moduleCode}
            className="rounded-xl border bg-card overflow-hidden shadow-sm transition-all"
          >
            <header
              onClick={() => toggleModule(module.moduleCode)}
              className="flex cursor-pointer items-center justify-between border-b px-5 py-3.5 hover:bg-muted/40 select-none transition-colors"
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground transition-transform"
                  aria-label={isOpen ? "Collapse section" : "Expand section"}
                >
                  {isOpen ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </button>
                <div>
                  <h2 className="font-semibold text-base text-foreground tracking-wide">
                    {module.moduleCode}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {modulePermissions.length} permission(s)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs font-normal">
                  {isOpen ? "Collapse" : "Expand"}
                </Badge>
              </div>
            </header>

            {isOpen && (
              <div className="overflow-x-auto">
                {isMatrixMode ? (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b bg-muted/30">
                        <th className="p-3.5 font-semibold text-muted-foreground w-64 min-w-[16rem] sticky left-0 bg-card z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                          Role (Y)
                        </th>
                        {modulePermissions.map((permission) => {
                          const id = String(permission.id);
                          const code = permission.code || permission.name || id;
                          const action = permission.action || code;
                          return (
                            <th key={id} className="p-3.5 text-center min-w-[7.5rem]">
                              <span className="block font-semibold text-foreground uppercase text-xs">
                                {action}
                              </span>
                              <span
                                className="block text-[11px] text-muted-foreground font-mono truncate max-w-[130px] mx-auto mt-0.5"
                                title={code}
                              >
                                {code}
                              </span>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {roles.map((role) => {
                        const roleId = String(role.id);
                        const rolePermSet = new Set(
                          draftsByRole[roleId] ?? (role.permissionIds ?? []).map(String)
                        );
                        const grantedInModuleCount = modulePermIds.filter((id) =>
                          rolePermSet.has(id)
                        ).length;

                        return (
                          <tr key={role.id} className="hover:bg-muted/30 transition-colors">
                            <td className="p-3.5 font-medium sticky left-0 bg-card z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <span className="text-foreground font-semibold">{role.name}</span>
                                  {role.description && (
                                    <span className="block text-xs text-muted-foreground line-clamp-1">
                                      {role.description}
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] text-muted-foreground font-mono bg-muted px-1.5 py-0.5 rounded">
                                  {grantedInModuleCount}/{modulePermIds.length}
                                </span>
                              </div>
                            </td>
                            {modulePermissions.map((permission) => {
                              const permId = String(permission.id);
                              const isChecked = rolePermSet.has(permId);
                              const permCode = permission.code || permission.name || permId;
                              return (
                                <td key={permission.id} className="p-3.5 text-center">
                                  <label className="inline-flex items-center justify-center p-1.5 rounded hover:bg-muted cursor-pointer transition-colors">
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => handleToggle(roleId, permId)}
                                      className="h-4 w-4 rounded border-border text-primary accent-primary cursor-pointer transition-transform hover:scale-110"
                                      aria-label={permCode}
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
                ) : (
                  <div className="divide-y p-4">
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {modulePermissions.map((permission) => {
                        const id = String(permission.id);
                        const code = permission.code || permission.name || id;
                        return (
                          <label
                            key={id}
                            className="flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm hover:bg-muted/50"
                          >
                            <input
                              type="checkbox"
                              checked={selectedPermissionIds?.has(id)}
                              onChange={() => onToggle(id)}
                              aria-label={code}
                              className="mt-0.5 accent-primary"
                            />
                            <span>
                              <span className="block font-medium">{permission.action || code}</span>
                              <span className="block text-xs text-muted-foreground">{code}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
