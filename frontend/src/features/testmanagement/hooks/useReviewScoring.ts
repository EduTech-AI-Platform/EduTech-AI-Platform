import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getAssignedReviewsPreviewSession } from "../api/assigned_reviews_preview.api";
import { answerProgress, buildScoreBatch, rubricError } from "../utils/review_scoring.utils";
import type { ReviewDraft, ReviewScoreBatch, ReviewScoringPreviewGateway } from "../types/review_scoring";

export function useReviewScoring(assignmentId: string, providedGateway?: ReviewScoringPreviewGateway, approvalReason?: string) {
  const [gateway] = useState(() => providedGateway ?? getAssignedReviewsPreviewSession());
  const [instanceId] = useState(() => crypto.randomUUID());
  const [draft, setDraft] = useState<ReviewDraft>({});
  const [activeId, setActiveId] = useState<string>();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [aiDraftId, setAiDraftId] = useState<string>();
  const [aiEdited, setAiEdited] = useState(false);
  const aiRequest = useRef<string | undefined>(undefined);
  const [pendingBatch, setPendingBatch] = useState<ReviewScoreBatch>();
  const [now, setNow] = useState(() => Date.now());
  const submitting = useRef(false);
  const client = useQueryClient();
  const queryKey = ["review-scoring-preview", instanceId, assignmentId];
  const query = useQuery({ queryKey, queryFn: () => gateway.getForm(assignmentId), enabled: !!assignmentId, retry: false, staleTime: Infinity, refetchOnWindowFocus: false });
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const mutation = useMutation({
    mutationFn: (batch: ReviewScoreBatch) => gateway.submit(assignmentId, batch),
    retry: false,
    onSuccess: result => {
      client.setQueryData(queryKey, result);
      setDraft({});
      void client.invalidateQueries({ queryKey: ["assigned-reviews-preview"] });
      setConfirmOpen(false);
    },
    onError: () => setConfirmOpen(false),
  });
  const form = query.data;
  const assignment = form?.assignment;
  const currentAnswer = assignment?.answers.find(answer => answer.id === activeId) ?? assignment?.answers[0];
  const configurationError = assignment ? rubricError(assignment) : undefined;
  const expired = !form?.moderation && !!assignment?.dueAt && Date.parse(assignment.dueAt) <= now;
  const submitted = assignment?.status === "SUBMITTED" && !form?.editableResults;
  const cancelled = assignment?.status === "CANCELLED";
  const readOnly = cancelled || submitted || expired || form?.canSubmit === false || !!configurationError;
  const progress = assignment?.answers.map(answer => ({ answer, ...answerProgress(answer, draft, form?.results ?? []) })) ?? [];
  const canSend = !readOnly && !mutation.isPending && progress.length > 0 && progress.every(item => item.complete);
  const ai = useMutation({
    mutationFn: async () => {
      if (readOnly || mutation.isPending) throw new Error("This review is currently read-only.");
      if (!gateway.proposeAi) throw new Error("AI assistance is unavailable in this preview.");
      aiRequest.current ??= crypto.randomUUID();
      return gateway.proposeAi(assignmentId, aiRequest.current);
    },
    retry: false,
    onSuccess: proposal => {
      const next: ReviewDraft = {};
      for (const answer of proposal.review.answers) {
        next[answer.answerId] = Object.fromEntries(answer.criteria.map(item => [item.criterionId, { score: String(item.score), comment: item.comment ?? "" }]));
      }
      setDraft(next); setAiDraftId(proposal.draftId); setAiEdited(false); setPendingBatch(undefined); aiRequest.current = undefined;
    },
  });
  const change = (answerId: string, criterionId: string, score: string, comment: string) => {
    if (readOnly || mutation.isPending || ai.isPending || (!form?.editableResults && form?.results.some(result => result.answerId === answerId))) return;
    setDraft(current => ({ ...current, [answerId]: { ...current[answerId], [criterionId]: { score, comment } } }));
    if (ai.isSuccess) setAiEdited(true);
    setPendingBatch(undefined);
    mutation.reset();
  };
  const openConfirmation = () => {
    if (!canSend || ai.isPending || !assignment || !form) return;
    setPendingBatch(current => current ?? ({ ...buildScoreBatch(assignment, draft, form.results), aiDraftId }));
    setConfirmOpen(true);
  };
  const confirm = async () => {
    if (!pendingBatch || !canSend || ai.isPending || submitting.current) return;
    submitting.current = true;
    try { await mutation.mutateAsync({ ...pendingBatch, approvalReason }); } catch { /* Keep input and request IDs for retry. */ }
    finally { submitting.current = false; }
  };
  const hasDraft = Object.values(draft).some(criteria => Object.values(criteria).some(value => value.score !== "" || value.comment !== "")) || !!form?.results.length;
  return { ai, aiAvailable: !!gateway.proposeAi, hasDraft, hasAiProposal: ai.isSuccess, aiEdited, query, form, draft, currentAnswer, setActiveId, progress, configurationError, expired, submitted, cancelled, readOnly, canSend, mutation, change, confirmOpen, setConfirmOpen, openConfirmation, confirm };
}
