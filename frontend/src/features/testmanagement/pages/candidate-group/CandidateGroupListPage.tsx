import { candidateGroupApi } from "@/features/testmanagement/api/candidateGroup.api";
import { AddCandidatesDialog } from "@/features/testmanagement/components/AddCandidatesDialog";
import { CreateCandidateGroupDialog } from "@/features/testmanagement/components/CreateCandidateGroupDialog";
import type {
  CandidateGroupDTO,
  GroupPhase,
} from "@/features/testmanagement/types/candidateGroup";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import {
  filterGroups,
  formatSlot,
  PHASE_LABEL,
} from "@/features/testmanagement/utils/candidateGroup.utils";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { cn } from "@/shared/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Plus, Search, UserPlus, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const PHASES: GroupPhase[] = ["ONGOING", "UPCOMING", "ENDED"];

const PHASE_DOT: Record<GroupPhase, string> = {
  ONGOING: "bg-emerald-500",
  UPCOMING: "bg-amber-500",
  ENDED: "bg-slate-400",
};

function plural(count: number, unit: string): string {
  return count + " " + unit + (count === 1 ? "" : "s");
}

function span(milliseconds: number): string {
  const minutes = Math.max(1, Math.round(milliseconds / 60000));
  if (minutes < 60) return minutes + " min";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + " h " + (minutes % 60) + " min";
  return plural(Math.floor(hours / 24), "day");
}

function describeTiming(group: CandidateGroupDTO, now: number): string {
  const starts = Date.parse(group.startsAt);
  const ends = Date.parse(group.endsAt);
  if (Number.isNaN(starts) || Number.isNaN(ends)) return "";
  if (group.phase === "UPCOMING") return "Starts in " + span(starts - now);
  if (group.phase === "ONGOING") return "Ends in " + span(ends - now);
  return "Ended " + span(now - ends) + " ago";
}

function summarize(groups: CandidateGroupDTO[]) {
  return PHASES.map((phase) => {
    const inPhase = groups.filter((group) => group.phase === phase);
    return {
      phase,
      groups: inPhase.length,
      candidates: inPhase.reduce((sum, group) => sum + group.candidateCount, 0),
    };
  });
}

function PhaseLabel({ phase }: { phase: GroupPhase }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <span
        aria-hidden="true"
        className={cn("size-2 rounded-full", PHASE_DOT[phase])}
      />
      {PHASE_LABEL[phase]}
    </span>
  );
}

function PhaseCard({
  phase,
  groups,
  candidates,
  active,
  onToggle,
}: {
  phase: GroupPhase;
  groups: number;
  candidates: number;
  active: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onToggle}
      className={cn(
        "rounded-xl border bg-card p-3 text-left shadow-xs transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:p-4",
        active && "border-primary ring-1 ring-primary",
      )}
    >
      <PhaseLabel phase={phase} />{" "}
      <span className="mt-2 flex items-baseline gap-1.5 sm:mt-3 sm:gap-2">
        <span className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {groups}
        </span>{" "}
        <span className="text-xs text-muted-foreground sm:text-sm">
          {groups === 1 ? "group" : "groups"}
        </span>
      </span>{" "}
      <span className="mt-1 block text-xs text-muted-foreground sm:text-sm">
        {plural(candidates, "candidate")}
      </span>
    </button>
  );
}

export default function CandidateGroupListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const [search, setSearch] = useState("");
  const [phase, setPhase] = useState<GroupPhase | "ALL">("ALL");
  const [creating, setCreating] = useState(false);
  const [adding, setAdding] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const groupsQuery = useQuery({
    queryKey: ["candidate-groups"],
    queryFn: candidateGroupApi.getAll,
  });
  const groups = useMemo(() => groupsQuery.data ?? [], [groupsQuery.data]);
  const rows = useMemo(
    () => filterGroups(groups, search, phase),
    [groups, search, phase],
  );
  const summary = useMemo(() => summarize(groups), [groups]);
  const canCreate = hasPermission("ASSESSMENT_CREATE");
  const filtering = phase !== "ALL" || search.trim() !== "";

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const open = (id: string) => navigate("/candidate-groups/" + id);
  const clearFilters = () => {
    setSearch("");
    setPhase("ALL");
  };

  return (
    <MainLayout pathName={{ "candidate-groups": "Candidate groups" }}>
      <div className="space-y-6 pb-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Candidate groups
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Each group is one exam session: one assessment and one fixed time
              slot.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {hasPermission("ASSESSMENT_UPDATE") && (
              <Button variant="outline" onClick={() => setAdding(true)}>
                <UserPlus className="h-4 w-4" /> Add candidates
              </Button>
            )}
            {canCreate && (
              <Button onClick={() => setCreating(true)}>
                <Plus className="h-4 w-4" /> Create group
              </Button>
            )}
          </div>
        </div>

        <section
          aria-label="Groups by status"
          className="grid grid-cols-3 gap-2 sm:gap-3"
        >
          {groupsQuery.isLoading
            ? PHASES.map((item) => (
                <Skeleton
                  key={item}
                  className="h-[92px] rounded-xl sm:h-[104px]"
                />
              ))
            : groupsQuery.isError
              ? null
              : summary.map((item) => (
                  <PhaseCard
                    key={item.phase}
                    {...item}
                    active={phase === item.phase}
                    onToggle={() =>
                      setPhase(phase === item.phase ? "ALL" : item.phase)
                    }
                  />
                ))}
        </section>

        <Card className="gap-0 overflow-hidden py-0">
          <div className="flex flex-wrap items-center gap-3 border-b p-4">
            <div className="relative w-full min-w-56 max-w-md flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by group name or assessment..."
                aria-label="Search groups"
                className="pl-9"
              />
            </div>
            {filtering && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
            <p
              aria-live="polite"
              className="ml-auto text-sm text-muted-foreground"
            >
              {groups.length > 0
                ? "Showing " +
                  rows.length +
                  " of " +
                  plural(groups.length, "group")
                : ""}
            </p>
          </div>

          {groupsQuery.isLoading ? (
            <div
              role="status"
              aria-label="Loading groups"
              className="space-y-3 p-4"
            >
              {[0, 1, 2, 3].map((item) => (
                <Skeleton key={item} className="h-12 w-full" />
              ))}
            </div>
          ) : groupsQuery.isError ? (
            <div className="space-y-3 p-6">
              <p className="text-sm text-destructive">
                {getAssessmentErrorMessage(
                  groupsQuery.error,
                  "Could not load the groups.",
                )}
              </p>
              <Button variant="outline" onClick={() => groupsQuery.refetch()}>
                Try again
              </Button>
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Users className="size-5" />
              </span>
              {groups.length > 0 ? (
                <>
                  <p className="font-medium">No matching groups</p>
                  <p className="text-sm text-muted-foreground">
                    Try another search or status.
                  </p>
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                </>
              ) : (
                <>
                  <p className="font-medium">No groups yet</p>
                  <p className="text-sm text-muted-foreground">
                    {canCreate
                      ? "Create a group to schedule an exam session and invite candidates."
                      : "No exam sessions have been scheduled yet."}
                  </p>
                  {canCreate && (
                    <Button size="sm" onClick={() => setCreating(true)}>
                      <Plus className="h-4 w-4" /> Create group
                    </Button>
                  )}
                </>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="min-w-64 pl-5">Group</TableHead>
                  <TableHead className="min-w-56">Exam time</TableHead>
                  <TableHead className="text-center">Candidates</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-10 pr-5">
                    <span className="sr-only">Open</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((group) => (
                  <TableRow
                    key={group.id}
                    className="cursor-pointer"
                    onClick={() => open(group.id)}
                  >
                    <TableCell className="whitespace-normal py-3 pl-5">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          open(group.id);
                        }}
                        className="text-left font-medium hover:text-primary hover:underline"
                      >
                        {group.name}
                      </button>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {group.assessmentTitle}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-normal text-sm">
                      <p>{formatSlot(group.startsAt, group.endsAt)}</p>
                      <p className="mt-0.5 text-muted-foreground">
                        {describeTiming(group, now)}
                      </p>
                    </TableCell>
                    <TableCell className="text-center tabular-nums">
                      {group.candidateCount}
                    </TableCell>
                    <TableCell>
                      <PhaseLabel phase={group.phase} />
                    </TableCell>
                    <TableCell className="pr-5">
                      <ChevronRight
                        aria-hidden="true"
                        className="ml-auto size-4 text-muted-foreground"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>

      <CreateCandidateGroupDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={async (group) => {
          setCreating(false);
          toast.success("Created group " + group.name);
          await queryClient.invalidateQueries({
            queryKey: ["candidate-groups"],
          });
          navigate("/candidate-groups/" + group.id);
        }}
      />

      <AddCandidatesDialog
        open={adding}
        onOpenChange={setAdding}
        onDone={(group) => {
          setAdding(false);
          navigate("/candidate-groups/" + group.id);
        }}
      />
    </MainLayout>
  );
}
