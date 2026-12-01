import { assessmentApi } from "@/features/testmanagement/api/assessment.api";
import { inviteLinkApi } from "@/features/testmanagement/api/inviteLink.api";
import type { AssessmentContentType } from "@/features/testmanagement/types/assessment";
import { AssessmentPolicyPanel } from "@/features/testmanagement/components/AssessmentPolicyPanel";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/shared/components/ui/tabs";
import { AssessmentStatusBadge } from "@/features/testmanagement/components/AssessmentStatusBadge";
import { AssessmentPublishDialog } from "@/features/testmanagement/components/AssessmentPublishDialog";
import { InviteLinksCard } from "@/features/testmanagement/components/InviteLinksCard";
import { formatAssessmentDate, getAssessmentDifficultyLabel, getAssessmentErrorMessage, getAssessmentTypeLabel } from "@/features/testmanagement/utils/assessment.utils";
import { ConfirmDeleteModal } from "@/shared/components/datatable/modal/ConfirmDeleteModal";
import Loading from "@/shared/components/datatable/common/Loading";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Copy, Eye, MoreVertical, Pencil, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

function DetailField({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium">{value ?? "—"}</dd>
    </div>
  );
}

export default function AssessmentDetailPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const queryClient = useQueryClient();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);

  const detailQuery = useQuery({
    queryKey: ["assessments", "detail", id],
    queryFn: () => assessmentApi.getById(id as string),
    enabled: Boolean(id),
  });
  const assessment = detailQuery.data;
  const versionsQuery = useQuery({
    queryKey: ["assessments", "versions", id],
    queryFn: () => assessmentApi.getVersions(id as string),
    enabled: Boolean(id) && Boolean(assessment),
  });
  const linksQuery = useQuery({
    queryKey: ["invite-links", id],
    queryFn: () => inviteLinkApi.list(id as string),
    enabled: Boolean(id) && Boolean(assessment),
  });
  const versions = [...(versionsQuery.data ?? [])].sort(
    (left, right) => (right.versionNumber ?? 0) - (left.versionNumber ?? 0),
  );
  const activeTab = ["overview", "content", "versions", "policy", "links"].includes(searchParams.get("tab") ?? "")
    ? searchParams.get("tab") as string
    : "overview";
  const selectedQuestionsQuery = useQuery({
    queryKey: ["assessments", "selected-questions", id],
    queryFn: () => assessmentApi.getSelectedQuestions(id as string),
    enabled: Boolean(id) && Boolean(assessment) && activeTab === "content",
  });
  const contentTypes = assessment?.contentTypes?.length
    ? assessment.contentTypes
    : assessment ? [assessment.type as AssessmentContentType] : [];
  const selectedQuestions = (selectedQuestionsQuery.data ?? []).map((candidate) => ({
    ...candidate.question,
    id: candidate.questionId,
    orderIndex: candidate.orderIndex ?? 0,
    bankName: assessment?.banks.find((bank) => bank.bankId === candidate.question.bankId)?.bankName ?? "Question bank",
  }));
  const deleteMutation = useMutation({
    mutationFn: () => assessmentApi.delete(id as string),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Draft assessment deleted.");
      navigate("/assessments");
    },
    onError: (error: unknown) => toast.error(getAssessmentErrorMessage(error, "Unable to delete the assessment.")),
  });

  const duplicateMutation = useMutation({
    mutationFn: (sourceId: string) => assessmentApi.duplicate(sourceId),
    onSuccess: async (duplicate) => {
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment duplicated as a new draft.");
      navigate("/assessments/" + duplicate.id + (hasPermission("ASSESSMENT_UPDATE") ? "/edit" : ""));
    },
    onError: (error: unknown) => toast.error(getAssessmentErrorMessage(error, "Unable to duplicate the assessment.")),
  });

  return (
    <MainLayout pathName={{ assessments: "Assessments", detail: "Details" }} footer={<Button variant="outline" size="sm" onClick={() => navigate("/assessments")}>
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>}>
      <div className="space-y-5 pb-6">


        {!id ? (
          <Card><CardContent className="p-6 text-sm text-destructive">Assessment ID is missing.</CardContent></Card>
        ) : detailQuery.isLoading ? (
          <Card><CardContent><Loading /></CardContent></Card>
        ) : detailQuery.isError || !assessment ? (
          <Card><CardContent className="space-y-3 p-6">
            <p className="text-sm text-destructive">
              {getAssessmentErrorMessage(detailQuery.error, "Unable to load assessment details.")}
            </p>
            <Button variant="outline" onClick={() => detailQuery.refetch()}>Retry</Button>
          </CardContent></Card>
        ) : (
          <>
            <Card>
              <CardHeader className="gap-5">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-2xl">{assessment.title}</CardTitle>
                    <AssessmentStatusBadge status={assessment.status} />
                    {!assessment.isActive && <Badge variant="outline">Inactive</Badge>}
                  </div>
                  <CardDescription>{assessment.description || "No description provided."}</CardDescription>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>{assessment.categoryName || "Uncategorized"}</span>
                    <span>Version {assessment.versionNumber ?? "—"}</span>
                    <span>Updated {formatAssessmentDate(assessment.updatedAt)}</span>
                  </div>
                </div>
                {(assessment.status === "PUBLISHED"
                  || hasPermission("ASSESSMENT_CREATE")
                  || (hasPermission("ASSESSMENT_UPDATE") && assessment.status !== "ARCHIVED")
                  || (hasPermission("ASSESSMENT_UPDATE") && assessment.status === "DRAFT")
                  || (hasPermission("ASSESSMENT_DELETE") && assessment.status === "DRAFT")) && (
                  <CardAction>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" variant="outline" size="icon" aria-label="Assessment actions" title="Assessment actions" className="shrink-0">
                          <MoreVertical className="h-5 w-5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="min-w-48">
                      {assessment.status === "PUBLISHED" && (
                        <DropdownMenuItem onSelect={() => navigate("/assessment/" + assessment.id)}>
                          <Eye className="h-4 w-4" /> Preview
                        </DropdownMenuItem>
                      )}
                      {hasPermission("ASSESSMENT_CREATE") && (
                        <DropdownMenuItem disabled={duplicateMutation.isPending} onSelect={() => duplicateMutation.mutate(assessment.id)}>
                          <Copy className="h-4 w-4" /> {duplicateMutation.isPending ? "Duplicating..." : "Duplicate"}
                        </DropdownMenuItem>
                      )}
                      {hasPermission("ASSESSMENT_UPDATE") && assessment.status !== "ARCHIVED" && (
                        <DropdownMenuItem onSelect={() => navigate("/assessments/" + assessment.id + "/edit")}>
                          <Pencil className="h-4 w-4" /> Edit
                        </DropdownMenuItem>
                      )}
                      {hasPermission("ASSESSMENT_UPDATE") && assessment.status === "DRAFT" && (
                        <DropdownMenuItem onSelect={() => setPublishOpen(true)}>
                          <Send className="h-4 w-4" /> Publish
                        </DropdownMenuItem>
                      )}
                      {hasPermission("ASSESSMENT_DELETE") && assessment.status === "DRAFT" && (
                        <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
                          <Trash2 className="h-4 w-4" /> Delete draft
                        </DropdownMenuItem>
                      )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </CardAction>
                )}
              </CardHeader>
            </Card>

            <Tabs value={activeTab} onValueChange={(tab) => setSearchParams({ tab })}>
              <TabsList aria-label="Assessment workspace" className="h-auto w-full justify-between gap-0 overflow-x-auto rounded-none border-b border-border bg-muted/20 px-2 py-0">
                <TabsTrigger value="overview" className="relative min-w-max rounded-none border-0 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-primary after:opacity-0 after:transition-opacity data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none data-[state=active]:after:opacity-100">Overview</TabsTrigger>
                <TabsTrigger value="content" className="relative min-w-max rounded-none border-0 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-primary after:opacity-0 after:transition-opacity data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none data-[state=active]:after:opacity-100">Content</TabsTrigger>
                <TabsTrigger value="versions" className="relative min-w-max rounded-none border-0 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-primary after:opacity-0 after:transition-opacity data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none data-[state=active]:after:opacity-100">Version history</TabsTrigger>
                <TabsTrigger value="policy" className="relative min-w-max rounded-none border-0 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-primary after:opacity-0 after:transition-opacity data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none data-[state=active]:after:opacity-100">Policy</TabsTrigger>
                <TabsTrigger value="links" className="relative min-w-max rounded-none border-0 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-primary after:opacity-0 after:transition-opacity data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none data-[state=active]:after:opacity-100">Invite links</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="pt-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Assessment settings</CardTitle>
                    <CardDescription>Review the configuration for this assessment version.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
                      <DetailField label="Category" value={assessment.categoryName || assessment.categoryId} />
                      <div>
                        <dt className="text-xs font-medium text-muted-foreground">Content types</dt>
                        <dd className="mt-1 flex flex-wrap gap-1">
                          {contentTypes.map((type) => <Badge key={type} variant="outline">{getAssessmentTypeLabel(type)}</Badge>)}
                        </dd>
                      </div>
                      <DetailField label="Duration" value={assessment.durationMinutes + " min"} />
                      <DetailField label="Maximum attempts" value={assessment.maxAttempts} />
                      <DetailField label="Total questions" value={assessment.questionCount} />
                      <DetailField label="Easy / Medium / Hard" value={(assessment.easyCount ?? 0) + " / " + (assessment.mediumCount ?? 0) + " / " + (assessment.hardCount ?? 0)} />
                      <DetailField label="Series ID" value={assessment.seriesId} />
                      <DetailField label="Tenant ID" value={assessment.tenantId} />
                      <DetailField label="Created by" value={assessment.createdBy} />
                      <DetailField label="Updated" value={formatAssessmentDate(assessment.updatedAt)} />
                      <DetailField label="Invite links" value={linksQuery.data?.length} />
                    </dl>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="content" className="pt-4">
                <div className="space-y-4">
                  <div className="grid items-start gap-4 lg:grid-cols-2">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Assessment sections</CardTitle>
                        <CardDescription>Content types configured for this assessment.</CardDescription>
                      </CardHeader>
                      <CardContent className="flex flex-wrap gap-2">
                        {contentTypes.map((type, index) => (
                          <div key={type} className="flex min-w-36 flex-1 items-center gap-3 rounded-md border bg-muted/20 px-3 py-3">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold text-primary">{index + 1}</span>
                            <span className="text-sm font-medium">{getAssessmentTypeLabel(type)}</span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Question banks</CardTitle>
                        <CardDescription>{assessment.banks.length} banks configured for this assessment.</CardDescription>
                      </CardHeader>
                      <CardContent className="grid gap-3 sm:grid-cols-2">
                        {assessment.banks.length === 0 ? (
                          <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground sm:col-span-2">This assessment has no question banks.</p>
                        ) : assessment.banks.map((bank) => (
                          <div key={bank.bankId} className="flex min-w-0 items-center justify-between gap-3 rounded-lg border p-4">
                            <h3 className="min-w-0 truncate font-semibold">{bank.bankName || "Question bank"}</h3>
                            <Badge className="shrink-0" variant="secondary">{bank.questionCount} questions</Badge>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  </div>

                  <Card className="mx-auto w-full">
                    <CardHeader>
                      <CardTitle className="text-base">Selected questions</CardTitle>
                      <CardDescription>
                        {assessment.status === "DRAFT"
                          ? "Questions are finalized when the assessment is published."
                          : `${selectedQuestions.length} questions finalized for this version.`}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      {selectedQuestionsQuery.isLoading ? (
                        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Loading selected questions…</p>
                      ) : selectedQuestionsQuery.isError ? (
                        <p className="rounded-md border border-dashed p-6 text-center text-sm text-destructive">Unable to load selected questions.</p>
                      ) : selectedQuestions.length === 0 ? (
                        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                          {assessment.status === "DRAFT" ? "No question snapshot yet." : "No questions were selected."}
                        </p>
                      ) : (
                        <ol className="space-y-3">
                          {selectedQuestions.map((question, index) => (
                            <li key={`${question.id}-${question.revisionNumber}`} className="rounded-lg border bg-muted/10 p-4">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                  <span className="text-xs text-muted-foreground">Question {index + 1} · {question.bankName || "Question bank"} · Revision {question.revisionNumber}</span>
                                  <p className="mt-2 whitespace-pre-wrap text-sm font-medium">{question.content}</p>
                                </div>
                                <Badge variant="outline">{getAssessmentDifficultyLabel(question.difficulty)}</Badge>
                              </div>
                              {!!question.options?.length && (
                                <div className="mt-4 border-t pt-3">
                                  <p className="text-xs font-medium text-muted-foreground">Answer choices</p>
                                  <ol className="mt-2 grid gap-2 sm:grid-cols-2">
                                    {[...question.options]
                                      .sort((left, right) => (left.orderIndex ?? 0) - (right.orderIndex ?? 0))
                                      .map((option, optionIndex) => (
                                        <li
                                          key={option.id}
                                          className={`flex items-start justify-between gap-3 rounded-md border px-3 py-2.5 text-sm ${option.isCorrect ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30" : "bg-background"}`}
                                        >
                                          <div className="flex min-w-0 items-start gap-3">
                                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{optionIndex + 1}</span>
                                            <span className="whitespace-pre-wrap">{option.content}</span>
                                          </div>
                                          {option.isCorrect && <Badge className="shrink-0 border-emerald-300 text-emerald-800 dark:border-emerald-700 dark:text-emerald-300" variant="outline">Correct answer</Badge>}
                                        </li>
                                      ))}
                                  </ol>
                                </div>
                              )}
                            </li>
                          ))}
                        </ol>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="versions" className="pt-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Version history</CardTitle>
                    <CardDescription>Assessment versions are retained in the same series.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {versionsQuery.isLoading ? (
                      <Loading />
                    ) : versionsQuery.isError ? (
                      <div className="space-y-3" role="alert">
                        <p className="text-sm text-destructive">{getAssessmentErrorMessage(versionsQuery.error, "Unable to load version history.")}</p>
                        <Button type="button" variant="outline" onClick={() => versionsQuery.refetch()}>Retry</Button>
                      </div>
                    ) : versions.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No version history available.</p>
                    ) : (
                      <ol className="space-y-3">
                        {versions.map((version) => {
                          const isCurrent = version.id === assessment.id;
                          return (
                            <li key={version.id} aria-current={isCurrent ? "page" : undefined} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-semibold">Version {version.versionNumber ?? "—"}</span>
                                  <AssessmentStatusBadge status={version.status} />
                                  {isCurrent && <Badge variant="secondary">Current</Badge>}
                                </div>
                                <p className="break-words text-sm">{version.title}</p>
                                <p className="text-xs text-muted-foreground">Updated: {formatAssessmentDate(version.updatedAt)}</p>
                              </div>
                              {!isCurrent && <Button type="button" variant="outline" size="sm" onClick={() => navigate("/assessments/" + version.id)}>View details</Button>}
                            </li>
                          );
                        })}
                      </ol>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="policy" className="pt-4">
                <AssessmentPolicyPanel key={assessment.id} assessment={assessment} />
              </TabsContent>

              <TabsContent value="links" className="pt-4">
                <InviteLinksCard assessmentId={assessment.id} published={assessment.status === "PUBLISHED"} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>

      <ConfirmDeleteModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete draft assessment"
        description={assessment ? "Are you sure you want to delete the draft “" + assessment.title + "”?" : undefined}
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />
      <AssessmentPublishDialog
        assessment={publishOpen && assessment?.status === "DRAFT" ? assessment : null}
        onOpenChange={setPublishOpen}
      />
    </MainLayout>
  );
}
