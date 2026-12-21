import { candidateHubApi } from "@/features/testmanagement/api/candidateHub.api";
import { CandidateLinksTable } from "@/features/testmanagement/components/CandidateLinksTable";
import { CandidatePeoplePanel } from "@/features/testmanagement/components/CandidatePeoplePanel";
import { CandidateStatsStrip } from "@/features/testmanagement/components/CandidateStatsStrip";
import { CreateInviteLinkDialog } from "@/features/testmanagement/components/CreateInviteLinkDialog";
import { useCandidatePeople } from "@/features/testmanagement/hooks/useCandidatePeople";
import type { CandidateLinkOverviewDTO } from "@/features/testmanagement/types/candidateHub";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import { candidatePaths } from "@/features/testmanagement/utils/candidatePaths";
import {
  type HubTab,
  tabOf,
} from "@/features/testmanagement/utils/candidateHub.utils";
import { copyText } from "@/features/testmanagement/utils/invitation.utils";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

const DETAIL_POLL_MS = 30000;
const HIGHLIGHT_MS = 5000;

export default function CandidateAssessmentHubPage() {
  const { assessmentId = "" } = useParams<{ assessmentId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);

  const tab = tabOf(params.get("tab"));
  const highlightId = params.get("new");

  const detailQuery = useQuery({
    queryKey: ["candidate-hub", assessmentId, "detail"],
    queryFn: () => candidateHubApi.detail(assessmentId),
    enabled: Boolean(assessmentId),
    refetchInterval: DETAIL_POLL_MS,
    retry: false,
  });
  const linksQuery = useQuery({
    queryKey: ["candidate-hub", assessmentId, "links"],
    queryFn: () => candidateHubApi.links(assessmentId),
    enabled: Boolean(assessmentId) && detailQuery.isSuccess,
    refetchInterval: DETAIL_POLL_MS,
  });
  const { query, peopleQuery, changeQuery } = useCandidatePeople(assessmentId, {
    enabled: detailQuery.isSuccess && tab === "candidates",
  });

  const detail = detailQuery.data;
  const assessment = detail?.assessment;
  const links = linksQuery.data ?? [];

  useEffect(() => {
    if (!highlightId) return;
    const timer = window.setTimeout(() => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.delete("new");
          return next;
        },
        { replace: true },
      );
    }, HIGHLIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [highlightId, setParams]);

  const setTab = (value: string) => {
    const next = new URLSearchParams(params);
    if (value === "links") next.delete("tab");
    else next.set("tab", value);
    setParams(next, { replace: true });
  };

  const copy = async (row: CandidateLinkOverviewDTO) => {
    if (await copyText(row.link.link)) {
      toast.success("Link copied");
    } else {
      toast.error("Could not copy. Open the link and copy it by hand.");
    }
  };

  const openLink = (linkId: string) =>
    navigate(candidatePaths.link(assessmentId, linkId));

  const canCreate =
    hasPermission("ASSESSMENT_UPDATE") && assessment?.status === "PUBLISHED";
  const returnTo = (location.state as { returnTo?: string } | null)?.returnTo ?? candidatePaths.list();

  return (
    <MainLayout
      pathName={{
        candidates: "Candidates",
        ...(assessment ? { [assessmentId]: assessment.title } : {}),
      }}
    >
      <div className="space-y-5 pb-6">
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(returnTo)}
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>

        {detailQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-8 w-72" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : detailQuery.isError || !detail || !assessment ? (
          <Card className="space-y-3 p-6">
            <p className="text-sm text-destructive">
              {getAssessmentErrorMessage(
                detailQuery.error,
                "Could not load this assessment.",
              )}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => detailQuery.refetch()}>
                Try again
              </Button>
              <Button
                variant="ghost"
                onClick={() => navigate(candidatePaths.list())}
              >
                Back
              </Button>
            </div>
          </Card>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-semibold tracking-tight">
                    {assessment.title}
                  </h1>
                  {assessment.versionNumber != null && (
                    <Badge variant="outline">v{assessment.versionNumber}</Badge>
                  )}
                  <Badge variant="secondary">{assessment.status}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {assessment.questionCount}{" "}
                  {assessment.questionCount === 1 ? "question" : "questions"}
                  {assessment.durationMinutes
                    ? " · " + assessment.durationMinutes + " minutes"
                    : " · No time limit"}
                  {" · "}
                  {assessment.links} {assessment.links === 1 ? "link" : "links"}{" "}
                  ({assessment.activeLinks} open)
                </p>
              </div>
              {canCreate && (
                <Button onClick={() => setCreating(true)}>
                  <Plus className="h-4 w-4" /> Create link
                </Button>
              )}
            </div>

            <CandidateStatsStrip detail={detail} />

            <Tabs value={tab} onValueChange={setTab}>
              <TabsList aria-label="Candidates sections">
                <TabsTrigger value={"links" satisfies HubTab}>
                  Links ({links.length || assessment.links})
                </TabsTrigger>
                <TabsTrigger value={"candidates" satisfies HubTab}>
                  All candidates ({assessment.joined})
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <Card className="gap-0 overflow-hidden p-0 py-0">
              {tab === "links" ? (
                linksQuery.isError ? (
                  <div className="space-y-3 p-6">
                    <p className="text-sm text-destructive">
                      {getAssessmentErrorMessage(
                        linksQuery.error,
                        "Could not load the links.",
                      )}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => linksQuery.refetch()}
                    >
                      Try again
                    </Button>
                  </div>
                ) : linksQuery.isLoading ? (
                  <p className="p-6 text-sm text-muted-foreground">
                    Loading links...
                  </p>
                ) : links.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="font-medium">No invite link yet</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Create a link and share it with your candidates.
                    </p>
                    {canCreate && (
                      <Button
                        className="mt-3"
                        onClick={() => setCreating(true)}
                      >
                        <Plus className="h-4 w-4" /> Create link
                      </Button>
                    )}
                  </div>
                ) : (
                  <CandidateLinksTable
                    rows={links}
                    highlightId={highlightId}
                    onOpen={openLink}
                    onCopy={copy}
                  />
                )
              ) : (
                <div className="pt-4">
                  <CandidatePeoplePanel
                    assessmentId={assessmentId}
                    links={links}
                    query={query}
                    data={peopleQuery.data}
                    loading={peopleQuery.isLoading}
                    error={
                      peopleQuery.isError
                        ? getAssessmentErrorMessage(
                            peopleQuery.error,
                            "Could not load the candidates.",
                          )
                        : null
                    }
                    onQuery={changeQuery}
                    onRetry={() => peopleQuery.refetch()}
                  />
                </div>
              )}
            </Card>
          </>
        )}
      </div>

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
            queryKey: ["candidate-overview"],
          });
          setParams({ new: link.id }, { replace: true });
        }}
      />
    </MainLayout>
  );
}
