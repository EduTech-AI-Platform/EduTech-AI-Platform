import type { CandidateGroupDTO } from "@/features/testmanagement/types/candidateGroup";
import { formatSlot } from "@/features/testmanagement/utils/candidateGroup.utils";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { useState } from "react";

export type GroupChoice =
  | { kind: "existing"; group: CandidateGroupDTO }
  | { kind: "new"; name: string };

export function GroupPicker({
  groups,
  loading,
  canCreate,
  value,
  onChange,
}: {
  groups: CandidateGroupDTO[];
  loading: boolean;
  canCreate: boolean;
  value: GroupChoice | null;
  onChange: (choice: GroupChoice | null) => void;
}) {
  const [text, setText] = useState("");

  if (value) {
    const title = value.kind === "existing" ? value.group.name : value.name;
    const detail =
      value.kind === "existing"
        ? value.group.assessmentTitle +
          " · " +
          formatSlot(value.group.startsAt, value.group.endsAt)
        : "New group · set its assessment and time below";
    return (
      <div className="flex items-start justify-between gap-3 rounded-md border bg-muted/40 p-3 text-sm">
        <div>
          <p className="font-medium">{title}</p>
          <p className="text-muted-foreground">{detail}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
          Change
        </Button>
      </div>
    );
  }

  const typed = text.trim();
  const needle = typed.toLowerCase();
  const options = groups.filter(
    (group) =>
      group.phase !== "ENDED" &&
      (!needle || group.name.toLowerCase().includes(needle)),
  );
  const nameTaken = groups.some((group) => group.name.toLowerCase() === needle);
  const offerCreate = canCreate && typed !== "" && !nameTaken;

  return (
    <div className="space-y-2">
      <Input
        role="combobox"
        aria-expanded="true"
        aria-controls="group-options"
        aria-label="Find or create a group"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={
          canCreate ? "Find a group or type a new name..." : "Find a group..."
        }
        maxLength={100}
      />
      <div
        id="group-options"
        role="listbox"
        aria-label="Groups"
        className="max-h-44 overflow-y-auto rounded-md border"
      >
        {loading && (
          <p className="p-3 text-sm text-muted-foreground">Loading groups...</p>
        )}
        {!loading && options.length === 0 && !offerCreate && (
          <p className="p-3 text-sm text-muted-foreground">
            {canCreate
              ? "No open group matches. Type a name to create one."
              : "No open group matches."}
          </p>
        )}
        {options.map((group) => (
          <button
            key={group.id}
            type="button"
            role="option"
            aria-selected="false"
            onClick={() => onChange({ kind: "existing", group })}
            className="block w-full px-3 py-2 text-left text-sm hover:bg-muted"
          >
            <span className="font-medium">{group.name}</span>
            <span className="block text-muted-foreground">
              {group.assessmentTitle} ·{" "}
              {formatSlot(group.startsAt, group.endsAt)}
            </span>
          </button>
        ))}
        {offerCreate && (
          <button
            type="button"
            role="option"
            aria-selected="false"
            onClick={() => onChange({ kind: "new", name: typed })}
            className="block w-full px-3 py-2 text-left text-sm font-medium text-primary hover:bg-muted"
          >
            + Create new group “{typed}”
          </button>
        )}
      </div>
    </div>
  );
}
