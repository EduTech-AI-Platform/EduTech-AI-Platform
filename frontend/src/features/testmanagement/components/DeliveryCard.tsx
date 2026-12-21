import { candidateHubApi } from "@/features/testmanagement/api/candidateHub.api";
import { CreateInviteLinkDialog } from "@/features/testmanagement/components/CreateInviteLinkDialog";
import { deliverySummary } from "@/features/testmanagement/utils/candidateHub.utils";
import { candidatePaths } from "@/features/testmanagement/utils/candidatePaths";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

export function DeliveryCard({
  assessmentId,
  status,
}: {
  assessmentId: string;
  status: string;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const [creating, setCreating] = useState(false);

  const published = status === "PUBLISHED";
  const hasHub = published || status === "CLOSED";
  const canCreate = published && hasPermission("ASSESSMENT_UPDATE");

  const detailQuery = useQuery({
    queryKey: ["candidate-hub", assessmentId, "detail"],
    queryFn: () => candidateHubApi.detail(assessmentId),
    enabled: hasHub,
    retry: false,
  });
  const summary = detailQuery.data?.assessment;

  return (
    <Card>
      <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <CardTitle>Delivery</CardTitle>
          <CardDescription>
            {!hasHub
              ? "Publish this assessment to invite candidates."
              : detailQuery.isError
                ? "The delivery summary could not be loaded."
                : summary
                  ? deliverySummary(
                      summary.links,
                      summary.joined,
                      summary.inProgress,
                    )
                  : "Loading..."}
          </CardDescription>
          <p className="text-sm text-muted-foreground">
            Links, candidates and results are managed in Candidates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasPermission("ASSESSMENT_UPDATE") && (
            <Button
              disabled={!canCreate}
              title={canCreate ? undefined : "Publish the assessment first"}
              onClick={() => setCreating(true)}
            >
              <Plus className="h-4 w-4" /> Create link
            </Button>
          )}
          <Button
            variant="outline"
            disabled={!hasHub}
            title={hasHub ? undefined : "Publish the assessment first"}
            onClick={() => navigate(candidatePaths.hub(assessmentId))}
          >
            <ExternalLink className="h-4 w-4" /> Open in Candidates
          </Button>
        </div>
      </CardHeader>

      <CreateInviteLinkDialog
        assessmentId={assessmentId}
        open={creating}
        onOpenChange={setCreating}
        onCreated={async (link) => {
          setCreating(false);
          toast.success("Created link " + link.name);
          await queryClient.invalidateQueries({
            queryKey: ["candidate-hub", assessmentId],
          });
          await queryClient.invalidateQueries({
            queryKey: ["invite-links", assessmentId],
          });
          navigate(candidatePaths.hub(assessmentId) + "?new=" + link.id);
        }}
      />
    </Card>
  );
}
