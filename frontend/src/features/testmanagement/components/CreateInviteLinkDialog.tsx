import { inviteLinkApi } from "@/features/testmanagement/api/inviteLink.api";
import type { InviteLinkDTO } from "@/features/testmanagement/types/inviteLink";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import {
  checkNewLink,
  EMPTY_LINK_FORM,
  MAX_PARTICIPANTS_LIMIT,
  toCreateLinkRequest,
  type NewLinkForm,
} from "@/features/testmanagement/utils/inviteLink.utils";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

export function CreateInviteLinkDialog({
  assessmentId,
  open,
  onOpenChange,
  onCreated,
}: {
  assessmentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (link: InviteLinkDTO) => void;
}) {
  const [form, setForm] = useState<NewLinkForm>(EMPTY_LINK_FORM);
  const [localError, setLocalError] = useState<string | null>(null);

  const change = (patch: Partial<NewLinkForm>) =>
    setForm((current) => ({ ...current, ...patch }));

  const create = useMutation({
    mutationFn: () =>
      inviteLinkApi.create(assessmentId, toCreateLinkRequest(form)),
    onSuccess: (link) => {
      setForm(EMPTY_LINK_FORM);
      onCreated(link);
    },
  });

  const submit = () => {
    const problem = checkNewLink(form);
    setLocalError(problem);
    if (!problem) create.mutate();
  };

  const error =
    localError ??
    (create.isError
      ? getAssessmentErrorMessage(create.error, "Could not create the link.")
      : null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create invite link</DialogTitle>
          <DialogDescription>
            One link for everyone you invite. Candidates open it and type their
            own name and email.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <label className="block space-y-1 text-sm font-medium">
            Link name
            <Input
              value={form.name}
              onChange={(event) => change({ name: event.target.value })}
              placeholder="test hibernate v1"
              maxLength={100}
            />
          </label>

          <label className="block space-y-1 text-sm font-medium">
            Max participants
            <Input
              type="number"
              min={1}
              max={MAX_PARTICIPANTS_LIMIT}
              value={form.maxParticipants}
              onChange={(event) =>
                change({ maxParticipants: event.target.value })
              }
            />
          </label>

          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={form.limitTime}
              onChange={(event) => change({ limitTime: event.target.checked })}
              className="size-4"
            />
            Limit the time this link works
          </label>

          {form.limitTime ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 text-sm font-medium">
                Opens
                <Input
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={(event) => change({ startsAt: event.target.value })}
                />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Closes
                <Input
                  type="datetime-local"
                  value={form.endsAt}
                  onChange={(event) => change({ endsAt: event.target.value })}
                />
              </label>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              The link works until you revoke it.
            </p>
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={create.isPending}
          >
            Cancel
          </Button>
          <Button onClick={submit} disabled={create.isPending}>
            {create.isPending ? "Creating..." : "Create link"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
