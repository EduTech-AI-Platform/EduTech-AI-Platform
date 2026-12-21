import { inviteLinkApi } from "@/features/testmanagement/api/inviteLink.api";
import { ClassPicker } from "@/features/testmanagement/components/ClassPicker";
import type { InviteLinkDTO } from "@/features/testmanagement/types/inviteLink";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import {
  checkNewLink,
  EMPTY_LINK_FORM,
  INVITE_LINK_FIELD_LABELS,
  MAX_PARTICIPANTS_LIMIT,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  toCreateLinkRequest,
  toUpdateLinkRequest,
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
  editing,
  initial,
}: {
  assessmentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (link: InviteLinkDTO) => void;
  editing?: InviteLinkDTO;
  initial?: NewLinkForm;
}) {
  const editInputClass = editing
    ? "h-11 border-blue-100 bg-[#eff4ff] focus-visible:border-blue-500 focus-visible:ring-blue-500/30 dark:border-blue-900 dark:bg-blue-950/30"
    : undefined;
  const startForm = initial ?? EMPTY_LINK_FORM;
  const [form, setForm] = useState<NewLinkForm>(startForm);
  const [localError, setLocalError] = useState<string | null>(null);

  const change = (patch: Partial<NewLinkForm>) =>
    setForm((current) => ({ ...current, ...patch }));

  const create = useMutation({
    mutationFn: () =>
      editing
        ? inviteLinkApi.update(
            assessmentId,
            editing.id,
            toUpdateLinkRequest(form),
          )
        : inviteLinkApi.create(assessmentId, toCreateLinkRequest(form)),
    onSuccess: (link) => {
      setForm(startForm);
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
      ? getAssessmentErrorMessage(
          create.error,
          editing ? "Could not save the link." : "Could not create the link.",
          INVITE_LINK_FIELD_LABELS,
        )
      : null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-2xl ${editing ? "gap-0 rounded-xl p-0" : ""}`}>

        <DialogHeader className={editing ? "border-b px-6 py-5 pr-12 text-left" : undefined}>
          <DialogTitle className={editing ? "text-2xl font-bold tracking-tight" : undefined}>
            {editing && <span aria-hidden="true" className="mr-3 inline-block size-3 rounded-full bg-[#1e40af]" />}
            {editing ? "Edit invite link" : "Create invite link"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? "The link address stays the same. A new closing time applies to people who open the link or start an attempt from now on."
              : "One link for everyone you invite. Candidates open it and type their own name and email."}
          </DialogDescription>
        </DialogHeader>

        <div className={`space-y-4 ${editing ? "p-6" : ""}`}>
          <label className="block space-y-1 text-sm font-medium">
            Link name
            <Input
              className={editInputClass}
              value={form.name}
              onChange={(event) => change({ name: event.target.value })}
              maxLength={NAME_MAX_LENGTH}
              aria-describedby="link-name-hint"
            />
            <span
              id="link-name-hint"
              className="block text-xs font-normal text-muted-foreground"
            >
              {NAME_MIN_LENGTH} to {NAME_MAX_LENGTH} characters. Candidates
              never see it.
            </span>
          </label>

          {editing ? (
            form.audience === "INTERNAL" && (
              <p className="text-sm text-muted-foreground">
                Students of{" "}
                <span className="font-medium text-foreground">
                  {form.trainingClass?.name}
                </span>
                . The class cannot be changed.
              </p>
            )
          ) : (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Who can join?</legend>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="link-audience"
                  className="mt-1"
                  checked={form.audience === "EXTERNAL"}
                  onChange={() =>
                    change({
                      audience: "EXTERNAL",
                      trainingClass: null,
                    })
                  }
                />
                <span>
                  <span className="font-medium">Anyone with the link</span>
                  <span className="block text-xs text-muted-foreground">
                    Candidates type their own name and email.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="link-audience"
                  className="mt-1"
                  checked={form.audience === "INTERNAL"}
                  onChange={() => change({ audience: "INTERNAL" })}
                />
                <span>
                  <span className="font-medium">Students of a class</span>
                  <span className="block text-xs text-muted-foreground">
                    Only students on the class list can join. Their names come
                    from the system.
                  </span>
                </span>
              </label>
              {form.audience === "INTERNAL" && (
                <ClassPicker
                  assessmentId={assessmentId}
                  value={form.trainingClass}
                  onChange={(trainingClass) => change({ trainingClass })}
                />
              )}
            </fieldset>
          )}

          <div className="space-y-2">
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block space-y-1 text-sm font-medium">
                Max candidates
                <Input
                  className={editInputClass}
                  type="number"
                  min={1}
                  max={MAX_PARTICIPANTS_LIMIT}
                  value={form.maxParticipants}
                  onChange={(event) =>
                    change({ maxParticipants: event.target.value })
                  }
                />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Pass score (%, optional)
                <Input
                  className={editInputClass}
                  type="number"
                  min={1}
                  max={100}
                  value={form.passScore}
                  onChange={(event) =>
                    change({ passScore: event.target.value })
                  }
                />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                High score (%, optional)
                <Input
                  className={editInputClass}
                  type="number"
                  min={1}
                  max={100}
                  value={form.highScore}
                  onChange={(event) =>
                    change({ highScore: event.target.value })
                  }
                />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              Scores show in red below the pass score, in yellow within 5 points
              above it, and in green from the high score up. Leave empty to show
              scores without colour.
            </p>
          </div>

          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={form.limitTime}
              onChange={(event) => change({ limitTime: event.target.checked })}
              className={editing ? "size-4 accent-blue-700" : "size-4"}
            />
            Limit the time this link works
          </label>

          {form.limitTime ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-sm font-medium">
                Opens
                <Input
                  className={editInputClass}
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={(event) => change({ startsAt: event.target.value })}
                />
              </label>
              <label className="block space-y-1 text-sm font-medium">
                Closes
                <Input
                  className={editInputClass}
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

        <DialogFooter className={editing ? "mx-0 mb-0 border-t bg-background px-6 py-5" : undefined}>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={create.isPending}
          >
            Cancel
          </Button>
          <Button className={editing ? "bg-[#1e40af] text-white hover:bg-blue-900 focus-visible:ring-blue-500/40" : undefined} onClick={submit} disabled={create.isPending}>
            {create.isPending
              ? editing
                ? "Saving..."
                : "Creating..."
              : editing
                ? "Save changes"
                : "Create link"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
