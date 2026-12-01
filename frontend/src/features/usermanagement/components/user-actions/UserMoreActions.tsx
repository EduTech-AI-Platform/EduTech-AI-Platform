import type { UserDTO } from "@/features/usermanagement/types";
import { UserAccountStateAction } from "@/features/usermanagement/components/account-state/UserAccountStateAction";
import { UserSessionsAction } from "@/features/usermanagement/components/user-sessions/UserSessionsAction";
import { UserInvitationAction, UserUnlockAction } from "@/features/usermanagement/pages/user/UserImportActions";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/shared/components/ui/dialog";
import { MoreHorizontal } from "lucide-react";

/** Keep the existing permission gates and confirmation dialogs owned by each action. */
export function UserMoreActions({ user }: { user: UserDTO }) {
  return (
    <span onClick={event => event.stopPropagation()}>
      <Dialog>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" size="icon" title="More actions"
            aria-label={`More actions for ${user.email ?? "user"}`}>
            <MoreHorizontal className="size-4" />
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Manage user</DialogTitle>
            <DialogDescription className="break-all">{user.email}</DialogDescription>
          </DialogHeader>
          <div className="group grid gap-2 [&>span]:block [&_button]:min-h-11 [&_button]:w-full [&_button]:justify-start">
            <UserInvitationAction user={user} showLabel />
            <UserUnlockAction user={user} showLabel />
            <UserSessionsAction user={user} detailed />
            <UserAccountStateAction user={user} detailed />
            <p className="text-sm text-muted-foreground group-has-[button]:hidden">
              No additional actions are available for this account.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </span>
  );
}
