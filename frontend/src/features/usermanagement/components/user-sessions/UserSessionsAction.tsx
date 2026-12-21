import { userSessionApi } from "@/features/usermanagement/api/user-session.api";
import type { UserDTO } from "@/features/usermanagement/types";
import { FormActions, FormBody } from "@/shared/components/form/FormLayout";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/shared/components/ui/dialog";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { toast } from "sonner";
import { ChevronRight, Monitor } from "lucide-react";

export function UserSessionsAction({ user, detailed = false }: { user: UserDTO; detailed?: boolean }) {
  const formId = useId();
  const { data: access } = useCurrentAccess();
  const globalPermissions = new Set(access?.globalPermissionCodes ?? []);
  const permissions = new Set(access?.permissionCodes ?? []);
  const isInScope = (permission: string) => {
    if (globalPermissions.has(permission)) return true;
    const allowedDepartments = access?.permissionScopes?.[permission]?.departmentIds ?? [];
    const targetDepartments = user.departmentIds?.length
      ? user.departmentIds
      : user.departmentId != null ? [user.departmentId] : [];
    return targetDepartments.length > 0
      && targetDepartments.every((departmentId) => allowedDepartments.includes(Number(departmentId)));
  };
  const isAdministrativeTarget = user.roles?.some((role) =>
    ["ADMIN", "DEPARTMENT_MANAGER"].includes(role.name?.toUpperCase() ?? "")) ?? false;
  const canRead = (globalPermissions.has("USER_SESSION_READ")
    || (permissions.has("USER_SESSION_READ") && isInScope("USER_SESSION_READ")));
  const canRevoke = !isAdministrativeTarget && (globalPermissions.has("USER_SESSION_REVOKE")
    || (permissions.has("USER_SESSION_REVOKE") && isInScope("USER_SESSION_REVOKE")));
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<number | null | undefined>(undefined);
  const [reason, setReason] = useState("");
  const userId = Number(user.id);
  const cache = useQueryClient();
  const sessions = useQuery({ queryKey: ["user-sessions", userId], queryFn: () => userSessionApi.list(userId), enabled: open && canRead });
  const revoke = useMutation({
    mutationFn: (id: number | null) => userSessionApi.revoke(userId, id, reason.trim()),
    onSuccess: async () => {
      setTarget(undefined); setReason("");
      await cache.invalidateQueries({ queryKey: ["user-sessions", userId] });
      toast.success("Sessions revoked. Further requests from those sessions will be denied.");
    },
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Could not revoke the session. Please retry.")),
  });
  if (!canRead) return null;
  return <span onClick={event => event.stopPropagation()}>
    <Dialog open={open} onOpenChange={value => { if (!revoke.isPending) { setOpen(value); setTarget(undefined); setReason(""); } }}>
      <DialogTrigger asChild>
        <Button type="button" variant={detailed ? "outline" : "ghost"} size="sm"
          className={detailed ? "h-auto gap-3 whitespace-normal px-3 py-4 text-left" : undefined}
          aria-label={`Manage sessions for ${user.email}`}>
          {detailed ? <>
            <Monitor className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Login sessions</span>
              <span className="mt-1 block text-xs font-normal leading-relaxed text-muted-foreground">View signed-in devices and revoke sessions.</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </> : "Sessions"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl um-form app-form-dialog">
        <DialogHeader><DialogTitle>Login sessions</DialogTitle><DialogDescription>{user.email} — active devices and sessions. Times are shown in your local timezone.</DialogDescription></DialogHeader>
<FormBody tabIndex={-1}>
        {sessions.isLoading ? <p role="status">Loading sessions…</p> : sessions.isError ? <div role="alert"><p>Could not load sessions.</p><Button variant="outline" onClick={() => sessions.refetch()}>Retry</Button></div> : !sessions.data?.length ? <p>No active sessions.</p> : <>
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b"><th className="p-2">Device / IP</th><th className="p-2">Signed in</th><th className="p-2">Expires</th><th className="p-2">Action</th></tr></thead><tbody>
            {sessions.data.map(session => <tr key={session.id} className="border-b"><td className="p-2">{session.deviceInfo || "Unknown device"}<div className="text-muted-foreground">{session.ipAddress || "Unknown IP"}</div></td><td className="p-2">{new Date(session.createdAt.endsWith("Z") ? session.createdAt : `${session.createdAt}Z`).toLocaleString()}</td><td className="p-2">{new Date(session.expiryDate).toLocaleString()}</td><td className="p-2">{canRevoke && <Button variant="outline" size="sm" disabled={revoke.isPending} onClick={() => { setTarget(session.id); setReason(""); }}>Revoke</Button>}</td></tr>)}
          </tbody></table></div>
          {canRevoke && <Button variant="outline" disabled={revoke.isPending} onClick={() => { setTarget(null); setReason(""); }}>Revoke all sessions</Button>}
        </>}
        {canRevoke && target !== undefined && <form id={formId} className="space-y-3 border-t pt-4" onSubmit={event => { event.preventDefault(); if (reason.trim() && !revoke.isPending) revoke.mutate(target); }}>
          <p>{target === null ? "Revoke all active sessions" : "Revoke the selected session"} for {user.email}? The user must sign in again on the affected devices.</p>
          <label className="block">Reason (required)<textarea className="mt-1 block w-full rounded-md border bg-background p-2 focus-visible:outline focus-visible:outline-2" value={reason} maxLength={500} required disabled={revoke.isPending} onChange={event => setReason(event.target.value)} /></label>

        </form>}
      </FormBody>
{canRevoke && target !== undefined && <FormActions aria-label="Session actions"><Button type="submit" form={formId} variant="destructive" disabled={!reason.trim() || revoke.isPending}>{revoke.isPending ? "Revoking…" : "Confirm revocation"}</Button><Button type="button" variant="outline" disabled={revoke.isPending} onClick={() => setTarget(undefined)}>Cancel</Button></FormActions>}
</DialogContent>
    </Dialog>
  </span>;
}
