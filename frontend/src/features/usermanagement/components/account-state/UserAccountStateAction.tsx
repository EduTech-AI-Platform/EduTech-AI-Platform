import { userAccountStateApi, type AccountAction } from "@/features/usermanagement/api/user-account-state.api";
import type { UserDTO, UserStatus } from "@/features/usermanagement/types/user";
import type { RootState } from "@/shared/auth/store/store";
import { FormActions, FormBody } from "@/shared/components/form/FormLayout";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/shared/components/ui/dialog";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useSelector } from "react-redux";
import { toast } from "sonner";
import { ChevronRight, ShieldCheck, UserX } from "lucide-react";

const labels: Record<AccountAction, string> = {
  suspend: "Suspend account", deactivate: "Deactivate account", reactivate: "Reactivate account",
};

export function UserAccountStateAction({ user, detailed = false, directAction }: {
  user: UserDTO;
  detailed?: boolean;
  directAction?: AccountAction;
}) {
  const formId = useId();
  const { data: access } = useCurrentAccess();
  const email = useSelector((state: RootState) => state.auth.email);
  const cache = useQueryClient();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<{ action: AccountAction; expectedStatus: UserStatus } | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const globalPermissions = new Set(access?.globalPermissionCodes ?? []);
  const permissions = new Set(access?.permissionCodes ?? []);
  const ownAccount = !!email && email.toLowerCase() === user.email?.toLowerCase();
  const isInScope = (permission: string) => {
    if (globalPermissions.has(permission)) return true;
    const allowedDepartments = access?.permissionScopes?.[permission]?.departmentIds ?? [];
    const targetDepartments = user.departmentIds?.length
      ? user.departmentIds
      : user.departmentId != null ? [user.departmentId] : [];
    return targetDepartments.length > 0
      && targetDepartments.every((departmentId) => allowedDepartments.includes(Number(departmentId)));
  };
  const permitted = (action: AccountAction) => {
    const permission = `USER_${action.toUpperCase()}`;
    if (action === "deactivate") return globalPermissions.has(permission);
    if (!permissions.has(permission) || !isInScope(permission)) return false;
    if (action === "reactivate" && user.status === "DEACTIVATED") return globalPermissions.has(permission);
    return true;
  };
  const available: AccountAction[] = [];
  if (!ownAccount && (user.status === "ACTIVE" || user.status === "LOCKED")) {
    if (permitted("suspend")) available.push("suspend");
    if (permitted("deactivate")) available.push("deactivate");
  }
  if (!ownAccount && user.status === "SUSPENDED" && permitted("deactivate")) available.push("deactivate");
  if (!ownAccount && (user.status === "SUSPENDED" || user.status === "DEACTIVATED") && user.accountSetupCompletedAt && permitted("reactivate")) available.push("reactivate");

  const change = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error("Select an account action");
      await userAccountStateApi.transition(Number(user.id), selected.action, { expectedStatus: selected.expectedStatus, reason: reason.trim() });
    },
    onSuccess: async () => {
      setOpen(false); setSelected(null); setReason(""); setError("");
      await Promise.all(["user", "trainee", "instructor", "user-sessions"].map(key => cache.invalidateQueries({ queryKey: [key] })));
      toast.success("Account state updated. The user must sign in again.");
    },
    onError: async (failure: unknown) => {
      setError(getApiErrorMessage(failure, "Could not change the account state. Refresh the user and try again."));
      await cache.invalidateQueries({ queryKey: ["user"] });
    },
  });
  if ((!available.length || (directAction && !available.includes(directAction))) && !open) return null;
  return <span onClick={event => event.stopPropagation()}>
    <Dialog open={open} onOpenChange={value => { if (!change.isPending) {
      setOpen(value);
      setSelected(value && directAction ? { action: directAction, expectedStatus: user.status! } : null);
      setReason(""); setError("");
    } }}>
      <DialogTrigger asChild>
        <Button type="button" size={directAction ? "icon" : "sm"} variant={detailed || directAction ? "outline" : "ghost"}
          className={detailed ? "h-auto gap-3 whitespace-normal px-3 py-4 text-left" : undefined}
          title={directAction ? labels[directAction] : undefined}
          aria-label={directAction ? `${labels[directAction]} for ${user.email}` : `Manage account state for ${user.email}`}>
          {directAction ? <UserX className="size-4 text-destructive" aria-hidden="true" /> : detailed ? <>
            <ShieldCheck className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Account status</span>
              <span className="mt-1 block text-xs font-normal leading-relaxed text-muted-foreground">Suspend, deactivate or restore account access.</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </> : "Account state"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl um-form app-form-dialog">
        <DialogHeader><DialogTitle>Account state</DialogTitle><DialogDescription>{user.email} — current state: {user.status}. Changes are recorded in the audit log.</DialogDescription></DialogHeader>
      <FormBody tabIndex={-1}>
        {!selected ? <div className="flex flex-wrap gap-2">{available.map(action => <Button key={action} variant="outline" onClick={() => { setSelected({ action, expectedStatus: user.status! }); setReason(""); setError(""); }}>{labels[action]}</Button>)}</div> : <form id={formId} className="space-y-4" onSubmit={event => { event.preventDefault(); if (reason.trim() && !change.isPending) change.mutate(); }}>
          <p className="text-sm text-muted-foreground">
            {selected.action === "reactivate"
              ? user.status === "DEACTIVATED"
                ? "Reactivate account. The user will be required to change their password upon signing in, and their roles must be reassigned."
                : "Restore suspended account. The user will be allowed to sign in again with their existing credentials and roles."
              : selected.action === "suspend"
                ? "Temporarily suspend user access. Existing roles and permissions will be retained for when the account is restored."
                : "Permanently deactivate account. All active roles and permissions will be revoked, and the user must reset credentials if ever reactivated."}
          </p>
          <label className="block">Reason (required)<textarea className="mt-1 block w-full rounded-md border bg-background p-2 focus-visible:outline focus-visible:outline-2" value={reason} maxLength={500} required disabled={change.isPending} onChange={event => setReason(event.target.value)} /></label>
          {error && <p role="alert" className="text-destructive">{error}</p>}

        </form>}
      </FormBody>
      {selected && <FormActions aria-label="Account state actions"><Button type="submit" form={formId} variant={selected.action === "reactivate" ? "default" : "destructive"} disabled={!reason.trim() || change.isPending}>{change.isPending ? "Updating…" : `Confirm: ${labels[selected.action]}`}</Button><Button type="button" variant="outline" disabled={change.isPending} onClick={() => { if (directAction) { setOpen(false); setReason(""); } setSelected(null); setError(""); }}>{directAction ? "Cancel" : "Back"}</Button></FormActions>}
      </DialogContent>
    </Dialog>
  </span>;
}
