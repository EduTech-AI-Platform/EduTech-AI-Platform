import { FieldError } from "@/shared/components/datatable/modal/form/FieldError";
import { useFormValidation } from "@/shared/validation/useFormValidation";
import { FormValidationSummary } from "@/shared/validation/FormValidationSummary";
import { focusFirstError } from "@/shared/validation/form-validation";
import { validateAssignments } from "../../validation/rbac.validation";
import { FormBody, FormActions } from "@/shared/components/form/FormLayout";
import { departmentApi, userRoleAssignmentApi } from "@/features/usermanagement/api";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Button } from "@/shared/components/ui/button";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import type { DepartmentTreeDTO, RoleAssignmentOptionDTO, RoleAssignmentRequest, UserDTO, } from "@/features/usermanagement/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { UserSearchField } from "../../components/UserSearchField";

const pageSize = 25;
const EMPTY_USERS: UserDTO[] = [];
const EMPTY_ROLES: RoleAssignmentOptionDTO[] = [];
const EMPTY_DEPARTMENT_TREE: DepartmentTreeDTO[] = [];

const flattenDepartments = (
  nodes: DepartmentTreeDTO[],
  depth = 0,
): Array<{ id: number; label: string }> =>
  nodes.flatMap((node) => [
    { id: node.id, label: `${"— ".repeat(depth)}${node.name}` },
    ...flattenDepartments(node.children ?? [], depth + 1),
  ]);

export default function RoleAssignmentsPage() {
  const validation = useFormValidation();
  const queryClient = useQueryClient();
  const accessQuery = useCurrentAccess();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  const [page, setPage] = useState(0);
  const pagination = useMemo(() => ({ page, size: pageSize, sort: "email,asc" }), [page]);
  const usersQuery = useQuery({
    queryKey: ["user-assignment-options", pagination, debouncedSearch],
    queryFn: () => userRoleAssignmentApi.getUsers(pagination, debouncedSearch),
  });
  const rolesQuery = useQuery({
    queryKey: ["role-assignment-options"],
    queryFn: userRoleAssignmentApi.getRoleOptions,
  });
  const departmentsQuery = useQuery({
    queryKey: ["department-options"],
    queryFn: () => departmentApi.getTree(),
  });

  const users = usersQuery.data?.content ?? usersQuery.data?.items ?? EMPTY_USERS;
  const roles = rolesQuery.data ?? EMPTY_ROLES;
  const departmentTree = departmentsQuery.data ?? EMPTY_DEPARTMENT_TREE;
  const departments = useMemo(
    () => flattenDepartments(departmentTree),
    [departmentTree],
  );
  const canGrantGlobally = accessQuery.data?.globalPermissionCodes.includes("USER_ASSIGN_ROLE") ?? false;

  const [selectedUserId, setSelectedUserId] = useState("");
  const [draftRowsByUser, setDraftRowsByUser] = useState<Record<string, RoleAssignmentRequest[]>>({});
  const activeUserId = selectedUserId || String(users[0]?.id ?? "");

  const assignmentsQuery = useQuery({
    queryKey: ["user-role-assignments", activeUserId],
    queryFn: () => userRoleAssignmentApi.get(activeUserId),
    enabled: !!activeUserId,
  });

  const serverRows = useMemo(() => (assignmentsQuery.data ?? []).map((assignment) => ({
      roleId: assignment.roleId,
      scopeType: canGrantGlobally ? assignment.scopeType : "GLOBAL" as const,
      departmentId: canGrantGlobally ? assignment.departmentId ?? null : null,
    })), [assignmentsQuery.data, canGrantGlobally]);
  const rows = draftRowsByUser[activeUserId] ?? serverRows;

  const updateRows = (update: (current: RoleAssignmentRequest[]) => RoleAssignmentRequest[]) => {
    validation.setErrors({});
    setDraftRowsByUser((current) => ({
      ...current,
      [activeUserId]: update(current[activeUserId] ?? serverRows),
    }));
  };

  const saveMutation = useMutation({
    mutationFn: ({ userId, assignments }: { userId: string; assignments: RoleAssignmentRequest[] }) =>
      userRoleAssignmentApi.replace(userId, assignments),
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["user-role-assignments", variables.userId] }),
        queryClient.invalidateQueries({ queryKey: ["current-access"] }),
      ]);
      setDraftRowsByUser((current) => {
        const next = { ...current };
        delete next[variables.userId];
        return next;
      });
      toast.success("Role assignments saved.");
    },
    onError: (error: unknown) => { validation.capture(error); toast.error("Could not save role assignments."); },
  });

  const addAssignment = () => {
    if (!roles.length) return;
    updateRows((current) => [
      ...current,
      {
        roleId: roles[0].id,
        scopeType: "GLOBAL",
        departmentId: null,
      },
    ]);
  };

  const updateAssignment = (
    index: number,
    patch: Partial<RoleAssignmentRequest>,
  ) => {
    updateRows((current) => current.map((row, rowIndex) =>
      rowIndex === index ? { ...row, ...patch } : row,
    ));
  };

  const loading = usersQuery.isLoading
    || usersQuery.isFetching
    || search.trim() !== debouncedSearch
    || rolesQuery.isLoading
    || departmentsQuery.isLoading
    || accessQuery.isLoading
    || assignmentsQuery.isLoading;

  return (
    <PageScaffold fill className="app-form-page um-assignment-page um-form"
      title="Role assignments"
      description="Assign each role globally or within a department and its child departments."
      width="reading" pathName={{ "user-role-assignments": "Role Assignments" }}>

        <section className="rounded-xl border bg-card p-4">
          <label htmlFor="assignment-search" className="mb-2 block text-sm font-medium">Search users</label>
          <UserSearchField id="assignment-search" value={search} placeholder="Name or email" className="mb-3 h-10 w-full max-w-xl rounded-md border bg-background px-3 text-sm"
            onValueChange={value => { setSearch(value); setPage(0); setSelectedUserId(""); }} />
          {usersQuery.isError ? <div role="alert" className="mb-3 flex flex-wrap items-center gap-2 text-sm text-destructive">
            <span>Could not load users.</span>
            <Button type="button" variant="outline" size="sm" onClick={() => usersQuery.refetch()}>Retry</Button>
          </div> : null}
          {!usersQuery.isError && !usersQuery.isFetching && users.length === 0 ? <p role="status" className="mb-3 text-sm text-muted-foreground">
            {debouncedSearch ? `No users match “${debouncedSearch}”.` : "No users are available for assignment."}
          </p> : null}
          <label htmlFor="assignment-user" className="mb-2 block text-sm font-medium">User</label>
          <select
            id="assignment-user"
            value={activeUserId}
            onChange={(event) => { setSelectedUserId(event.target.value); validation.setErrors({}); }}
            disabled={users.length === 0 || usersQuery.isFetching}
            className="h-10 w-full max-w-xl rounded-md border bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
          >
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {`${user.firstName ?? ""} ${user.lastName ?? ""} — ${user.email}`.trim()}
              </option>
            ))}
          </select>
          <div className="mt-2 flex items-center gap-2">
            <Button type="button" variant="outline" disabled={page === 0} onClick={() => { setPage(page - 1); setSelectedUserId(""); }}>Previous</Button>
            <span aria-live="polite">Page {page + 1} of {Math.max(1, usersQuery.data?.totalPages ?? 1)}</span>
            <Button type="button" variant="outline" disabled={usersQuery.isFetching || page + 1 >= (usersQuery.data?.totalPages ?? 1)} onClick={() => { setPage(page + 1); setSelectedUserId(""); }}>Next</Button>
          </div>
        </section>

        {loading ? <p className="py-8 text-center text-sm text-muted-foreground">Loading assignments…</p> : null}
        {!loading && !usersQuery.isError && activeUserId ? (
          <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card p-4"><FormBody><FormValidationSummary errors={validation.errors} />
            {rows.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                No roles assigned yet.
              </div>
            ) : (
              <div className="space-y-3">
                {rows.map((row, index) => (
                  <div key={index} className="grid gap-3 rounded-lg border p-3 md:grid-cols-[1.2fr_1fr_1.5fr_auto]">
                    <label className="space-y-1 text-xs text-muted-foreground">
                      Role
                      <select aria-describedby={validation.errors[`role-${index}`] ? `role-${index}-error` : undefined}
                        name={`role-${index}`} aria-invalid={!!validation.errors[`role-${index}`]} aria-label={`Role ${index + 1}`}
                        value={row.roleId}
                        onChange={(event) => updateAssignment(index, { roleId: Number(event.target.value) })}
                        className="aria-invalid:border-destructive h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground"
                      >
                        {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
                      </select><FieldError id={`role-${index}-error`} errors={validation.errors[`role-${index}`]} />
                    </label>
                    {canGrantGlobally ? (
                      <label className="space-y-1 text-xs text-muted-foreground">
                        Scope
                        <select aria-describedby={validation.errors[`scope-${index}`] ? `scope-${index}-error` : undefined}
                          name={`scope-${index}`} aria-invalid={!!validation.errors[`scope-${index}`]} aria-label={`Scope ${index + 1}`}
                          value={row.scopeType}
                          onChange={(event) => {
                            const scopeType = event.target.value as RoleAssignmentRequest["scopeType"];
                            updateAssignment(index, {
                              scopeType,
                              departmentId: scopeType === "GLOBAL" ? null : departments[0]?.id ?? null,
                            });
                          }}
                          className="aria-invalid:border-destructive h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground"
                        >
                          <option value="GLOBAL">Global</option>
                          <option value="DEPARTMENT">Department</option>
                        </select><FieldError id={`scope-${index}-error`} errors={validation.errors[`scope-${index}`]} />
                      </label>
                    ) : (
                      <div className="md:col-span-2 rounded-md bg-muted/50 px-3 py-2 text-sm">
                        <div className="font-medium text-foreground">Standard role — Global</div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Trainee and Instructor portal access requires a global role assignment.
                        </p>
                      </div>
                    )}
                    {row.scopeType === "DEPARTMENT" ? (
                      <label className="space-y-1 text-xs text-muted-foreground">
                        Department
                        <select aria-describedby={validation.errors[`department-${index}`] ? `department-${index}-error` : undefined}
                          name={`department-${index}`} aria-invalid={!!validation.errors[`department-${index}`]} aria-label={`Department ${index + 1}`}
                          value={row.departmentId ?? ""}
                          onChange={(event) => updateAssignment(index, {
                            departmentId: event.target.value ? Number(event.target.value) : null,
                          })}
                          className="aria-invalid:border-destructive h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground"
                        >
                          {departments.map((department) => (
                            <option key={department.id} value={department.id}>{department.label}</option>
                          ))}
                        </select><FieldError id={`department-${index}-error`} errors={validation.errors[`department-${index}`]} />
                      </label>
                    ) : canGrantGlobally ? <div className="flex items-end text-sm text-muted-foreground">All departments</div> : null}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => updateRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            )}
            </FormBody><FormActions className="justify-between">
              <Button type="button" variant="outline" onClick={addAssignment} disabled={!roles.length}>
                Add role
              </Button>
              <Button
                onClick={event => {
                  if (saveMutation.isPending) return;
                  const errors = validateAssignments(rows, roles.map(role => role.id), departments.map(department => department.id), canGrantGlobally);
                  validation.setErrors(errors);
                  const root = event.currentTarget.closest("section");
                  if (Object.keys(errors).length) { requestAnimationFrame(() => focusFirstError(root, errors)); return; }
                  saveMutation.mutate({ userId: activeUserId, assignments: rows });
                }}
                disabled={saveMutation.isPending || assignmentsQuery.isLoading}
              >
                {saveMutation.isPending ? "Saving…" : "Save assignments"}
              </Button>
            </FormActions></section>
        ) : null}

    </PageScaffold>
  );
}
