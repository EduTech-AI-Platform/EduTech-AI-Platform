import { candidateGroupApi } from "@/features/testmanagement/api/candidateGroup.api";
import { GroupScheduleFields } from "@/features/testmanagement/components/GroupScheduleFields";
import type { CandidateGroupDTO } from "@/features/testmanagement/types/candidateGroup";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import {
  checkNewGroup,
  toCreateRequest,
} from "@/features/testmanagement/utils/candidateGroup.utils";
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

const EMPTY_SCHEDULE = { assessmentId: "", startsAt: "", endsAt: "" };

export function CreateCandidateGroupDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (group: CandidateGroupDTO) => void;
}) {
  const [name, setName] = useState("");
  const [schedule, setSchedule] = useState(EMPTY_SCHEDULE);
  const [localError, setLocalError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () =>
      candidateGroupApi.create(toCreateRequest({ name, ...schedule })),
    onSuccess: (group) => {
      setName("");
      setSchedule(EMPTY_SCHEDULE);
      onCreated(group);
    },
  });

  const submit = () => {
    const problem = checkNewGroup({ name, ...schedule });
    setLocalError(problem);
    if (!problem) create.mutate();
  };

  const error =
    localError ??
    (create.isError
      ? getAssessmentErrorMessage(create.error, "Could not create the group.")
      : null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create candidate group</DialogTitle>
          <DialogDescription>
            A group is one exam session: one assessment and one fixed time slot.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <label className="block space-y-1 text-sm font-medium">
            Group name
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Fresher_Java_1_Test_Entrance"
              maxLength={100}
            />
          </label>
          <GroupScheduleFields
            value={schedule}
            onChange={setSchedule}
            enabled={open}
          />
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
            {create.isPending ? "Creating..." : "Create group"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
