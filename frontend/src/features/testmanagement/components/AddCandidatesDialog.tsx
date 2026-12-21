import { candidateGroupApi } from "@/features/testmanagement/api/candidateGroup.api";
import {
  GroupPicker,
  type GroupChoice,
} from "@/features/testmanagement/components/GroupPicker";
import { GroupScheduleFields } from "@/features/testmanagement/components/GroupScheduleFields";
import type {
  AddCandidatesResponse,
  CandidateGroupDTO,
} from "@/features/testmanagement/types/candidateGroup";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import {
  describeAddResult,
  MAX_CANDIDATES_PER_BATCH,
  parseCandidateLines,
} from "@/features/testmanagement/utils/candidateInput.utils";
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
import { Textarea } from "@/shared/components/ui/textarea";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

const EMPTY_SCHEDULE = { assessmentId: "", startsAt: "", endsAt: "" };

export function AddCandidatesDialog({
  open,
  onOpenChange,
  group,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group?: CandidateGroupDTO;
  onDone: (group: CandidateGroupDTO, result: AddCandidatesResponse) => void;
}) {
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const [choice, setChoice] = useState<GroupChoice | null>(null);
  const [schedule, setSchedule] = useState(EMPTY_SCHEDULE);
  const [createdGroup, setCreatedGroup] = useState<CandidateGroupDTO | null>(
    null,
  );
  const [text, setText] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const groupsQuery = useQuery({
    queryKey: ["candidate-groups"],
    queryFn: candidateGroupApi.getAll,
    enabled: open && !group,
  });

  const rows = useMemo(() => parseCandidateLines(text), [text]);
  const ready = rows.filter((row) => row.ok);
  const problems = rows.length - ready.length;
  const tooMany = ready.length > MAX_CANDIDATES_PER_BATCH;

  const shown: GroupChoice | null = group
    ? { kind: "existing", group }
    : createdGroup
      ? { kind: "existing", group: createdGroup }
      : choice;

  const pick = (next: GroupChoice | null) => {
    setChoice(next);
    setCreatedGroup(null);
    setLocalError(null);
  };

  const add = useMutation({
    mutationFn: async () => {
      let destination = shown?.kind === "existing" ? shown.group : null;
      if (!destination && shown?.kind === "new") {
        destination = await candidateGroupApi.create(
          toCreateRequest({ name: shown.name, ...schedule }),
        );
        setCreatedGroup(destination);
      }
      const result = await candidateGroupApi.addMembers(
        (destination as CandidateGroupDTO).id,
        ready.map((row) => ({ email: row.email, fullName: row.fullName })),
      );
      return { destination: destination as CandidateGroupDTO, result };
    },
    onSuccess: async ({ destination, result }) => {
      toast.success(describeAddResult(destination.name, result));
      await queryClient.invalidateQueries({ queryKey: ["candidate-groups"] });
      setChoice(null);
      setCreatedGroup(null);
      setSchedule(EMPTY_SCHEDULE);
      setText("");
      setLocalError(null);
      onDone(destination, result);
    },
  });

  const submit = () => {
    if (shown?.kind === "new") {
      const problem = checkNewGroup({ name: shown.name, ...schedule });
      setLocalError(problem);
      if (problem) return;
    }
    add.mutate();
  };

  const error =
    localError ??
    (add.isError
      ? getAssessmentErrorMessage(add.error, "Could not add the candidates.")
      : null);
  const canSubmit = Boolean(shown) && ready.length > 0 && !tooMany;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Add candidates</DialogTitle>
          <DialogDescription>
            {group
              ? "Candidates are added to “" + group.name + "”."
              : "Choose a group or create a new one, then paste your candidate list."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!group && (
            <div className="space-y-1">
              <p className="text-sm font-medium">Group</p>
              <GroupPicker
                groups={groupsQuery.data ?? []}
                loading={groupsQuery.isLoading}
                canCreate={hasPermission("ASSESSMENT_CREATE")}
                value={shown}
                onChange={pick}
              />
            </div>
          )}
          {shown?.kind === "new" && (
            <GroupScheduleFields
              value={schedule}
              onChange={setSchedule}
              enabled={open}
            />
          )}

          <label className="block space-y-1 text-sm font-medium">
            Candidates
            <Textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={5}
              placeholder={
                "an.nguyen@example.com, Nguyen Van An\nbinh.tran@example.com, Tran Thi Binh"
              }
            />
            <span className="block text-xs font-normal text-muted-foreground">
              One candidate per line: email, full name. You can paste two
              columns copied from Excel. Up to {MAX_CANDIDATES_PER_BATCH} per
              batch.
            </span>
          </label>

          {rows.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {ready.length} ready
                {problems > 0 && " · " + problems + " with problems (skipped)"}
              </p>
              <ul
                aria-label="Preview"
                className="max-h-48 divide-y overflow-y-auto rounded-md border text-sm"
              >
                {rows.map((row) =>
                  row.ok ? (
                    <li
                      key={row.line}
                      className="flex items-center gap-2 px-3 py-1.5"
                    >
                      <Check
                        className="h-4 w-4 shrink-0 text-green-600"
                        aria-label="Ready"
                      />
                      <span className="font-medium">{row.fullName}</span>
                      <span className="text-muted-foreground">{row.email}</span>
                    </li>
                  ) : (
                    <li
                      key={row.line}
                      className="flex items-center gap-2 px-3 py-1.5 text-destructive"
                    >
                      <X className="h-4 w-4 shrink-0" aria-label="Problem" />
                      <span className="truncate">
                        Line {row.line}: {row.raw}
                      </span>
                      <span className="shrink-0">— {row.reason}</span>
                    </li>
                  ),
                )}
              </ul>
            </div>
          )}
          {tooMany && (
            <p role="alert" className="text-sm text-destructive">
              You can add at most {MAX_CANDIDATES_PER_BATCH} candidates at a
              time (you have {ready.length}).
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
            disabled={add.isPending}
          >
            Cancel
          </Button>
          <Button onClick={submit} disabled={!canSubmit || add.isPending}>
            {add.isPending
              ? "Adding..."
              : ready.length > 0
                ? "Add " +
                  ready.length +
                  (ready.length === 1 ? " candidate" : " candidates")
                : "Add candidates"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
