import { assessmentApi } from "@/features/testmanagement/api/assessment.api";
import type { GroupSchedule } from "@/features/testmanagement/types/candidateGroup";
import { Input } from "@/shared/components/ui/input";
import { useQuery } from "@tanstack/react-query";

export function GroupScheduleFields({
  value,
  onChange,
  enabled,
}: {
  value: GroupSchedule;
  onChange: (next: GroupSchedule) => void;
  enabled: boolean;
}) {
  const assessmentsQuery = useQuery({
    queryKey: ["assessments", "published-options"],
    queryFn: () => assessmentApi.getAll({ page: 0, size: 100 }),
    enabled,
    select: (page) =>
      page.content.filter((assessment) => assessment.status === "PUBLISHED"),
  });

  return (
    <>
      <label className="block space-y-1 text-sm font-medium">
        Assessment
        <select
          value={value.assessmentId}
          onChange={(event) =>
            onChange({ ...value, assessmentId: event.target.value })
          }
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">
            {assessmentsQuery.isLoading
              ? "Loading..."
              : "Choose a published assessment"}
          </option>
          {(assessmentsQuery.data ?? []).map((assessment) => (
            <option key={assessment.id} value={assessment.id}>
              {assessment.title}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1 text-sm font-medium">
          Starts
          <Input
            type="datetime-local"
            value={value.startsAt}
            onChange={(event) =>
              onChange({ ...value, startsAt: event.target.value })
            }
          />
        </label>
        <label className="block space-y-1 text-sm font-medium">
          Ends
          <Input
            type="datetime-local"
            value={value.endsAt}
            onChange={(event) =>
              onChange({ ...value, endsAt: event.target.value })
            }
          />
        </label>
      </div>
    </>
  );
}
