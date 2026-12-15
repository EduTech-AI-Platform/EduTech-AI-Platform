import { candidateGroupApi } from "@/features/testmanagement/api/candidateGroup.api";
import { CreateCandidateGroupDialog } from "@/features/testmanagement/components/CreateCandidateGroupDialog";
import type { GroupPhase } from "@/features/testmanagement/types/candidateGroup";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import {
  filterGroups,
  formatSlot,
  PHASE_LABEL,
} from "@/features/testmanagement/utils/candidateGroup.utils";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const PHASE_VARIANT = {
  UPCOMING: "secondary",
  ONGOING: "default",
  ENDED: "outline",
} as const;

export default function CandidateGroupListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const [search, setSearch] = useState("");
  const [phase, setPhase] = useState<GroupPhase | "ALL">("ALL");
  const [creating, setCreating] = useState(false);

  const groupsQuery = useQuery({
    queryKey: ["candidate-groups"],
    queryFn: candidateGroupApi.getAll,
  });
  const rows = useMemo(
    () => filterGroups(groupsQuery.data ?? [], search, phase),
    [groupsQuery.data, search, phase],
  );

  return (
    <MainLayout pathName={{ "candidate-groups": "Candidate groups" }}>
      <div className="flex min-h-0 flex-1 flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Candidate groups
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Each group is an exam session with one assessment and a fixed time slot.
            </p>
          </div>
          {hasPermission("ASSESSMENT_CREATE") && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> Create group
            </Button>
          )}
        </div>

        <Card className="flex min-h-0 flex-1 flex-col">
          <CardHeader className="gap-4 border-b">
            <div>
              <CardTitle>Groups</CardTitle>
              <CardDescription>
                {groupsQuery.data
                  ? groupsQuery.data.length + " groups"
                  : "Loading..."}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-3">
              <div className="relative w-full max-w-md flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by group or assessment..."
                  aria-label="Search groups"
                  className="pl-9"
                />
              </div>
              <select
                value={phase}
                onChange={(event) =>
                  setPhase(event.target.value as GroupPhase | "ALL")
                }
                aria-label="Filter by status"
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="ALL">All statuses</option>
                <option value="UPCOMING">{PHASE_LABEL.UPCOMING}</option>
                <option value="ONGOING">{PHASE_LABEL.ONGOING}</option>
                <option value="ENDED">{PHASE_LABEL.ENDED}</option>
              </select>
            </div>
          </CardHeader>

          <CardContent className="flex min-h-0 flex-1 flex-col p-0">
            {groupsQuery.isLoading ? (
              <p className="p-6 text-sm text-muted-foreground">
                Loading groups...
              </p>
            ) : groupsQuery.isError ? (
              <div className="space-y-3 p-6">
                <p className="text-sm text-destructive">
                  {getAssessmentErrorMessage(
                    groupsQuery.error,
                    "Unable to load groups.",
                  )}
                </p>
                <Button variant="outline" onClick={() => groupsQuery.refetch()}>
                  Retry
                </Button>
              </div>
            ) : rows.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                {groupsQuery.data?.length
                  ? "No matching groups."
                  : 'No groups yet. Select "Create group" to get started.'}
              </p>
            ) : (
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead className="min-w-64 pl-5">Group name</TableHead>
                    <TableHead>Assessment</TableHead>
                    <TableHead>Exam time</TableHead>
                    <TableHead className="text-center">Candidates</TableHead>
                    <TableHead className="text-center">Submitted</TableHead>
                    <TableHead className="text-center">Average score</TableHead>
                    <TableHead className="pr-5">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((group) => (
                    <TableRow key={group.id}>
                      <TableCell className="pl-5">
                        <button
                          type="button"
                          onClick={() =>
                            navigate("/candidate-groups/" + group.id)
                          }
                          className="text-left font-medium hover:text-primary hover:underline"
                        >
                          {group.name}
                        </button>
                      </TableCell>
                      <TableCell>{group.assessmentTitle}</TableCell>
                      <TableCell className="text-sm">
                        {formatSlot(group.startsAt, group.endsAt)}
                      </TableCell>
                      <TableCell className="text-center text-muted-foreground">
                        —
                      </TableCell>
                      <TableCell className="text-center text-muted-foreground">
                        —
                      </TableCell>
                      <TableCell className="text-center text-muted-foreground">
                        —
                      </TableCell>
                      <TableCell className="pr-5">
                        <Badge variant={PHASE_VARIANT[group.phase]}>
                          {PHASE_LABEL[group.phase]}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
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
    </MainLayout>
  );
}
