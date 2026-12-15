import { SessionReviewActions } from "../../components/peer-review/SessionReviewActions";
import { candidateGroupApi } from "@/features/testmanagement/api/candidateGroup.api";
import { AddCandidatesDialog } from "@/features/testmanagement/components/AddCandidatesDialog";
import { CandidateMembersCard } from "@/features/testmanagement/components/CandidateMembersCard";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import {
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
import { usePermissions } from "@/shared/hooks/usePermissions";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

const SOON = "Not available yet";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-medium">{children}</dd>
    </div>
  );
}

export default function CandidateGroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const [adding, setAdding] = useState(false);

  const groupQuery = useQuery({
    queryKey: ["candidate-groups", id],
    queryFn: () => candidateGroupApi.getById(id as string),
    enabled: Boolean(id),
    retry: false,
  });
  const group = groupQuery.data;

  const ended = group?.phase === "ENDED";

  return (
    <MainLayout
      pathName={{
        "candidate-groups": "Candidate groups",
        detail: group?.name ?? "Details",
      }}
    >
      <div className="space-y-5 pb-6">
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate("/candidate-groups")}
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>

        {groupQuery.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading group...</p>
        ) : groupQuery.isError || !group ? (
          <Card>
            <CardContent className="space-y-3 pt-6">
              <p className="text-sm text-destructive">
                {getAssessmentErrorMessage(
                  groupQuery.error,
                  "This group could not be found.",
                )}
              </p>
              <Button variant="outline" onClick={() => groupQuery.refetch()}>
                Try again
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-2xl">{group.name}</CardTitle>
                    <Badge variant="secondary">
                      {PHASE_LABEL[group.phase]}
                    </Badge>
                  </div>
                  <CardDescription>Exam session details</CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  {hasPermission("ASSESSMENT_UPDATE") && (
                    <Button
                      disabled={ended}
                      title={ended ? "This group has ended" : undefined}
                      onClick={() => setAdding(true)}
                    >
                      + Add candidates
                    </Button>
                  )}
                  <Button variant="outline" disabled title={SOON}>
                    Export
                  </Button>
                  <SessionReviewActions assessmentId={group.assessmentId} groupId={group.id} name={group.name} phase={group.phase} />
                </div>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-4 sm:grid-cols-3">
                  <Field label="Assessment">
                    <button
                      type="button"
                      className="hover:text-primary hover:underline"
                      onClick={() =>
                        navigate("/assessments/" + group.assessmentId)
                      }
                    >
                      {group.assessmentTitle}
                    </button>
                  </Field>
                  <Field label="Exam time">
                    {formatSlot(group.startsAt, group.endsAt)}
                  </Field>
                  <Field label="Owner">
                    {group.ownerUserId ? "User #" + group.ownerUserId : "—"}
                  </Field>
                </dl>
              </CardContent>
            </Card>

            <CandidateMembersCard group={group} />
          </>
        )}
      </div>

      {group && (
        <AddCandidatesDialog
          open={adding}
          onOpenChange={setAdding}
          group={group}
          onDone={() => setAdding(false)}
        />
      )}
    </MainLayout>
  );
}
