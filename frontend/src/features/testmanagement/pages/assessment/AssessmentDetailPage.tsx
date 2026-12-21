import { AssessmentBankQuestionsPanel } from "@/features/testmanagement/components/AssessmentBankQuestionsPanel";
import { AssessmentCourseTopicFields } from "@/features/testmanagement/components/AssessmentCourseTopicFields";
import { assessmentApi } from "@/features/testmanagement/api/assessment.api";
import { inviteLinkApi } from "@/features/testmanagement/api/inviteLink.api";
import type { AssessmentContentType } from "@/features/testmanagement/types/assessment";
import { AssessmentPolicyPanel } from "@/features/testmanagement/components/AssessmentPolicyPanel";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/shared/components/ui/tabs";
import { AssessmentStatusBadge } from "@/features/testmanagement/components/AssessmentStatusBadge";
import { AssessmentPublishDialog } from "@/features/testmanagement/components/AssessmentPublishDialog";
import { DeliveryCard } from "@/features/testmanagement/components/DeliveryCard";
import { formatAssessmentDate, getAssessmentErrorMessage, getAssessmentTypeLabel } from "@/features/testmanagement/utils/assessment.utils";
import { ConfirmDeleteModal } from "@/shared/components/datatable/modal/ConfirmDeleteModal";
import Loading from "@/shared/components/datatable/common/Loading";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { useDepartmentNames } from "../../hooks/useDepartmentNames";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ArrowLeft, Copy, Eye, MoreVertical, Pencil, Send } from "lucide-react";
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
  const { departmentName } = useDepartmentNames(assessment?.departmentId != null);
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
  const requestedTab = searchParams.get("tab");
  const activeTab = requestedTab === "overview" || requestedTab === "policy"
    ? "settings"
    : ["content", "links", "versions", "settings"].includes(requestedTab ?? "")
      ? requestedTab as string
      : "content";
  const contentTypes = assessment?.contentTypes?.length
    ? assessment.contentTypes
    : assessment ? [assessment.type as AssessmentContentType] : [];
  const deleteMutation = useMutation({
    mutationFn: () => assessmentApi.delete(id as string),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Draft assessment archived.");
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
    <MainLayout pathName={{ assessments: "Assessments", detail: "Details" }}>
      <div className="space-y-5 pb-6">
        <Button variant="outline" size="sm" onClick={() => navigate("/assessments")}><ArrowLeft className="h-4 w-4" /> Back</Button>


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
            <Card className="gap-0 py-3">
              <CardHeader className="gap-2 px-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-xl">{assessment.title}</CardTitle>
                    <AssessmentStatusBadge status={assessment.status} />
                    {!assessment.isActive && <Badge variant="outline">Inactive</Badge>}
                  </div>
                  <CardDescription className="line-clamp-1" title={assessment.description || undefined}>{assessment.description || "No description provided."}</CardDescription>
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
                  <CardAction className="flex flex-wrap items-center gap-2">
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
                          <Archive className="h-4 w-4 text-destructive" /> Archive draft
                        </DropdownMenuItem>
                      )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </CardAction>
                )}
              </CardHeader>
            </Card>

            <Tabs value={activeTab} onValueChange={(tab) => setSearchParams({ tab })}>
              <TabsList aria-label="Assessment workspace" className="h-auto w-full gap-0 overflow-x-auto overflow-y-hidden rounded-none border bg-muted/20 p-0">
                {[
                  { value: "content", label: "Content" },
                  { value: "links", label: "Delivery" },
                  { value: "versions", label: "History" },
                  { value: "settings", label: "Settings" },
                ].map(({ value, label }) => (
                  <TabsTrigger key={value} value={value} className="h-auto min-w-max rounded-none border border-transparent px-4 py-3 text-xs font-semibold uppercase tracking-wide data-[state=active]:border-blue-500 data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700 data-[state=active]:shadow-none dark:data-[state=active]:border-blue-400 dark:data-[state=active]:bg-blue-950 dark:data-[state=active]:text-blue-300">
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>

              <TabsContent value="settings" className="space-y-4 pt-4">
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
                      <DetailField label="Total questions" value={assessment.questionCount} />
                      <DetailField label="Easy / Medium / Hard" value={(assessment.easyCount ?? 0) + " / " + (assessment.mediumCount ?? 0) + " / " + (assessment.hardCount ?? 0)} />
                      <DetailField label="Department" value={departmentName(assessment.departmentId)} />
                      <DetailField label="Created by" value={assessment.createdBy} />
                      <DetailField label="Updated" value={formatAssessmentDate(assessment.updatedAt)} />
                      <DetailField label="Invite links" value={linksQuery.data?.length} />
                    </dl>
                  </CardContent>
                </Card>
                <AssessmentCourseTopicFields readOnly value={assessment.topicId != null || assessment.courseAssessmentTypeId != null
                  ? { topicId: assessment.topicId ?? null, courseAssessmentTypeId: assessment.courseAssessmentTypeId ?? null } : null} />
                <AssessmentPolicyPanel key={assessment.id} assessment={assessment} />
              </TabsContent>

              <TabsContent value="content" className="pt-4">
                <div className="space-y-4">
                  <dl className="space-y-2 rounded-lg border bg-muted/10 px-4 py-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <dt className="w-28 shrink-0 font-medium">Content types</dt>
                      <dd className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                        {contentTypes.map((type) => <Badge key={type} variant="secondary" className="font-normal">{getAssessmentTypeLabel(type)}</Badge>)}
                      </dd>
                    </div>
                    <div className="flex flex-wrap items-start gap-2">
                      <dt className="w-28 shrink-0 font-medium">Question banks</dt>
                      <dd className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                        {assessment.banks.length === 0
                          ? <span className="text-muted-foreground">No question banks</span>
                          : assessment.banks.map((bank) => (
                            <Badge key={bank.bankId} variant="outline" className="max-w-full whitespace-normal break-words font-normal">
                              {bank.bankName || "Question bank"} · {bank.questionCount} questions
                            </Badge>
                          ))}
                      </dd>
                    </div>
                  </dl>

                  <AssessmentBankQuestionsPanel
                    banks={assessment.banks.map((bank) => ({ id: bank.bankId, name: bank.bankName || "Question bank" }))}
                  />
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

              <TabsContent value="links" className="pt-4">
                <DeliveryCard assessmentId={assessment.id} status={assessment.status} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>

      <ConfirmDeleteModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Archive draft assessment"
        description={assessment ? "Archive the draft “" + assessment.title + "”?" : undefined}
        loading={deleteMutation.isPending}
        confirmLabel="Archive"
        loadingLabel="Archiving..."
        actionIcon={Archive}
        destructive
        onConfirm={() => deleteMutation.mutate()}
      />
      <AssessmentPublishDialog
        assessment={publishOpen && assessment?.status === "DRAFT" ? assessment : null}
        onOpenChange={setPublishOpen}
      />
    </MainLayout>
  );
}
