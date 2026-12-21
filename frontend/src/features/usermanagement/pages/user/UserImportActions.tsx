import { userApi } from "@/features/usermanagement/api";
import { TraineeCourseEnrollmentSection } from "@/features/usermanagement/components/trainee/TraineeCourseEnrollmentSection";
import type { UserDTO } from "@/features/usermanagement/types";
import { Button } from "@/shared/components/ui/button";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, LockKeyholeOpen, RotateCw, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { activeLockoutLabel, isUserLocked } from "./user-lock.utils";

export function UserInvitationAction({ user, showLabel = false }: { user: UserDTO; showLabel?: boolean }) {
  const { hasPermission } = usePermissions();
  const canResendInvitation = hasPermission("USER_UPDATE");
  const queryClient = useQueryClient();
  const resend = useMutation({
    mutationFn: () => userApi.resendInvitation(Number(user.id)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["user"] });
      toast.success("Invitation email queued.");
    },
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Could not queue the invitation.")),
  });

  if (!canResendInvitation || user.status !== "INVITED" || user.isActive || user.invitationEmailStatus === "QUEUED") {
    return null;
  }

  return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        title="Resend invitation email"
        aria-label={`Resend invitation for ${user.email ?? "user"}`}
        disabled={resend.isPending}
        onClick={(event) => {
          event.stopPropagation();
          resend.mutate();
        }}
      >
        <RotateCw className="h-3.5 w-3.5" />
        {showLabel && "Resend invitation"}
      </Button>
  );
}

export function UserUnlockAction({ user, showLabel = false }: { user: UserDTO; showLabel?: boolean }) {
  const { hasPermission } = usePermissions();
  const canUnlock = hasPermission("USER_UPDATE");
  const queryClient = useQueryClient();
  const unlock = useMutation({
    mutationFn: () => userApi.unlock(Number(user.id)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["user"] });
      toast.success(`User ${user.email ?? ""} has been unlocked.`);
    },
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Could not unlock user account.")),
  });

  if (!canUnlock || !isUserLocked(user)) {
    return null;
  }

  return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        title="Unlock account (failed login attempts exceeded)"
        aria-label={`Unlock account for ${user.email ?? "user"}`}
        className="text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40"
        disabled={unlock.isPending}
        onClick={(event) => {
          event.stopPropagation();
          unlock.mutate();
        }}
      >
        {unlock.isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <LockKeyholeOpen className="h-3.5 w-3.5" />
        )}
        {showLabel && "Unlock account"}
      </Button>
  );
}

export function UserDetailLockBanner({
  user,
  onClose,
}: {
  user: UserDTO;
  onClose?: () => void;
}) {
  const { hasGlobalPermission } = usePermissions();
  const canUnlock = hasGlobalPermission("USER_UPDATE");
  const queryClient = useQueryClient();
  const [now] = useState(() => Date.now());
  const isLocked = isUserLocked(user, now);
  const hasFailedAttempts = (user.failedAttempts ?? 0) > 0;

  const unlock = useMutation({
    mutationFn: () => userApi.unlock(Number(user.id)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["user"] });
      toast.success(`User ${user.email ?? ""} has been unlocked successfully.`);
      onClose?.();
    },
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Could not unlock user account.")),
  });

  if ((user.status !== "ACTIVE" && user.status !== "LOCKED") || (!isLocked && !hasFailedAttempts)) {
    return null;
  }

  return (
    <div
      className={`mb-4 rounded-xl border p-4 text-xs transition-all ${
        isLocked
          ? "border-red-300 bg-red-50/90 text-red-950 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
          : "border-amber-300 bg-amber-50/90 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
      }`}
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldAlert
            className={`h-5 w-5 shrink-0 mt-0.5 ${
              isLocked ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"
            }`}
          />
          <div>
            <h4 className="font-semibold text-sm">
              {isLocked
                ? "Account Locked (Security Protection)"
                : "Security Notice: Failed Login Attempts"}
            </h4>
            <p className="mt-1 leading-relaxed opacity-90">
              {isLocked
                ? `This account has been temporarily locked due to entering incorrect passwords too many times (${user.failedAttempts || 5} attempts).`
                : `This account currently has ${user.failedAttempts} failed login attempt(s).`}
              {activeLockoutLabel(user.lockoutUntil, now)}
            </p>
          </div>
        </div>

        {canUnlock && (
          <Button
            type="button"
            size="sm"
            variant={isLocked ? "destructive" : "outline"}
            className="shrink-0 gap-1.5 self-end sm:self-auto font-medium"
            disabled={unlock.isPending}
            onClick={() => unlock.mutate()}
          >
            {unlock.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LockKeyholeOpen className="h-3.5 w-3.5" />
            )}
            <span>{isLocked ? "Unlock Account" : "Reset Attempts"}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
export function UserDetailExtraContent({
  user,
  onClose,
}: {
  user: UserDTO;
  onClose?: () => void;
}) {
  const isTrainee = user?.userType === "TRAINEE";

  return (
    <div className="space-y-4 mb-4">
      <UserDetailLockBanner user={user} onClose={onClose} />
      {isTrainee && user?.id && (
        <TraineeCourseEnrollmentSection
          userId={user.id}
          defaultExpanded={false}
        />
      )}
    </div>
  );
}
