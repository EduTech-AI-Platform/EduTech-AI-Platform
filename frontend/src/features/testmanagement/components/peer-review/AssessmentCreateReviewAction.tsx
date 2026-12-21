import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ClipboardCheck, ListChecks, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { assessmentApi } from "../../api/assessment.api";
import { createReviewAssignmentHttpGateway, loadCandidateReviewAssignments } from "../../api/peer_review_http.api";
import type { AssessmentDTO } from "../../types/assessment";
import type { ReviewAllocationInput, ReviewAssignmentOptions, ReviewRequestType } from "../../types/peer_review";
import { CreateReviewRequestDialog } from "./CreateReviewRequestDialog";
import { getAssessmentErrorMessage } from "../../utils/assessment.utils";

export function AssessmentCreateReviewAction({ assessment, candidateGroupId, sessionName }: { assessment: Pick<AssessmentDTO, "id" | "title" | "departmentId" | "isActive" | "type" | "contentTypes" | "banks">; candidateGroupId: string; sessionName: string }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const trigger = useRef<HTMLButtonElement>(null);
  const client = useQueryClient();
  const gateway = useMemo(() => createReviewAssignmentHttpGateway(), []);
  const hasReviewableContent = (assessment.contentTypes?.length ? assessment.contentTypes : [assessment.type])
    .some(type => type === "ESSAY" || type === "CODING")
    || (assessment.banks ?? []).some(bank => bank.questions?.some(question => question.type === "ESSAY" || question.type === "CODING"));
  const availability = useQuery({
    queryKey: ["assessment-review-availability", assessment.id, assessment.departmentId, candidateGroupId],
    queryFn: () => assessmentApi.getReviewAvailability(assessment.id, assessment.departmentId!, candidateGroupId),
    enabled: hasReviewableContent && !!assessment.departmentId && assessment.isActive !== false,
    retry: false,
  });
  const reviews = useQuery({
    queryKey: ["candidate-review-assignments", assessment.id],
    queryFn: () => loadCandidateReviewAssignments(assessment.id),
    enabled: !!assessment.departmentId && assessment.isActive !== false,
    retry: false,
  });
  const sessionReviews = (reviews.data ?? []).filter(row => row.candidateGroupId === candidateGroupId);
  const existingTypes = [...new Set(sessionReviews.filter(row => row.progress.status !== "CANCELLED").map(row => row.type))];
  const peerCount = availability.data?.eligibleSubmissionCount;
  const peerUnavailable = peerCount == null || !Number.isFinite(peerCount) || peerCount < 2;
  const disabledTypes = [...new Set<ReviewRequestType>([...existingTypes, ...(peerUnavailable ? ["PEER" as const] : [])])];
  const disabledTypeReasons: Partial<Record<ReviewRequestType, string>> = peerUnavailable && !existingTypes.includes("PEER")
    ? { PEER: peerCount == null ? "Peer review eligibility could not be verified. Reload review availability."
      : "Peer review requires at least two students with eligible submitted work in this session." } : {};
  const availableTypes = (["PEER", "SELF", "INSTRUCTOR"] as ReviewRequestType[]).filter(type => !disabledTypes.includes(type));
  const managementParams = new URLSearchParams({ assessmentId: assessment.id, candidateGroupId });
  const latest = [...sessionReviews].sort((a,b) => (b.roundNumber ?? 1) - (a.roundNumber ?? 1))[0];
  if (latest) managementParams.set("type", latest.type);
  const options: ReviewAssignmentOptions = { assessments: [{ id: assessment.id, title: assessment.title, learners: [],
    rubricId: null, rubricVersionNumber: null }], rubrics: [], assignments: {} };
  const configurationSource = { loadCatalog: async () => options, loadAssessment: async (id: string) => {
    if (id !== assessment.id || !gateway.configuration) throw new Error("The selected assessment cannot be changed.");
    return gateway.configuration.loadAssessment(id);
  } };
  const create = useMutation({
    mutationFn: (input: ReviewAllocationInput) => {
      if (input.assessmentId !== assessment.id) throw new Error("The selected assessment cannot be changed.");
      if (disabledTypes.includes(input.type ?? "PEER")) throw new Error(disabledTypeReasons[input.type ?? "PEER"] ?? "This review type already exists for this session. Open Manage reviews instead.");
      return gateway.allocate({ ...input, candidateGroupId });
    },
    onSuccess: async (result, input) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["peer-review-assignment-preview"] }),
        client.invalidateQueries({ queryKey: ["candidate-review-assignments", assessment.id] }),
        client.invalidateQueries({ queryKey: ["instructor-grading-assignment", assessment.id] }),
      ]);
      setOpen(false);
      toast.success("Review created successfully.", { position: "top-right", duration: 4000 });
      const rounds = result.assignments.filter(row => row.type === input.type && row.candidateGroupId === candidateGroupId).map(row => row.roundNumber ?? 1);
      const params = new URLSearchParams({ assessmentId: assessment.id, candidateGroupId, type: input.type ?? "PEER", round: String(Math.max(1, ...rounds)) });
      navigate(`/peer-reviews/assignments?${params}`);
    },
  });
  const canCheckAvailability = !!assessment.departmentId && assessment.isActive !== false;
  const unavailableReason = !canCheckAvailability
    ? "Review availability cannot be checked because this assessment is inactive or its tenant information is missing."
    : !hasReviewableContent
      ? "Reviews require essay or coding questions. Multiple-choice questions are graded automatically."
    : availability.isError
      ? getAssessmentErrorMessage(availability.error, "Could not check review availability.")
      : availability.isSuccess && !availability.data.hasSubmittedAttempts
        ? "No submitted work is available for review in this session."
        : undefined;
  return <>
    <Button ref={trigger} type="button" aria-busy={canCheckAvailability && availability.isFetching} disabled={!hasReviewableContent || !availability.data?.hasSubmittedAttempts || availability.isError || !canCheckAvailability || !reviews.isSuccess || availableTypes.length === 0} title={unavailableReason ?? (availableTypes.length === 0 && reviews.isSuccess ? "No additional review type is available for this session." : undefined)} className="bg-[#1e40af] text-white hover:bg-blue-900" onClick={() => { create.reset(); setOpen(true); }}>
      {canCheckAvailability && availability.isFetching ? <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" /> : <ClipboardCheck className="size-4" />}Create review
    </Button>
    <Button variant="outline" disabled={!reviews.isSuccess || sessionReviews.length === 0}
      title={!reviews.isSuccess ? "Review assignments have not been loaded." : sessionReviews.length === 0 ? "No reviews have been created for this session." : undefined}
      onClick={() => navigate(`/peer-reviews/assignments?${managementParams}`)}><ListChecks className="size-4" />Manage reviews</Button>
    {unavailableReason && <span role={availability.isError ? "alert" : "status"} className="order-last w-0 min-w-full text-sm text-muted-foreground">{unavailableReason}</span>}
    {hasReviewableContent && canCheckAvailability && (availability.isError || (availability.isSuccess && !availability.data.hasSubmittedAttempts)) && <Button variant="outline" disabled={availability.isFetching} onClick={() => availability.refetch()}>Retry review availability</Button>}
    {reviews.isError && <Button variant="outline" onClick={() => reviews.refetch()}>Retry review types</Button>}
    {open && <CreateReviewRequestDialog options={options} configurationSource={configurationSource} initialAssessmentId={assessment.id}
      initialType={availableTypes[0] ?? "PEER"} disabledTypes={disabledTypes} disabledTypeReasons={disabledTypeReasons} sessionName={sessionName} lockedAssessment pending={create.isPending} error={create.error?.message} onClearError={() => create.reset()}
      onClose={() => setOpen(false)} onAfterClose={() => trigger.current?.focus()} onSubmit={async input => { await create.mutateAsync(input); }} />}
  </>;
}
