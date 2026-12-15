import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getAssignedReviewsPreviewSession } from "../api/assigned_reviews_preview.api";
import { answerProgress, buildScoreBatch, rubricError, scoreError, commentError } from "../utils/review_scoring.utils";
import type { ReviewDraft, ReviewScoreBatch, ReviewScoringPreviewGateway } from "../types/review_scoring";
import { clearReviewDraft, loadReviewDraft, saveReviewDraft } from "../utils/review_draft_storage";

export function useReviewScoring(assignmentId: string, providedGateway?: ReviewScoringPreviewGateway, approvalReason?: string) {
  const [gateway] = useState(() => providedGateway ?? getAssignedReviewsPreviewSession());
  const [instanceId] = useState(() => crypto.randomUUID());
  // Khôi phục nháp đã lưu trên trình duyệt (nếu có) để reload không làm mất phần đang chấm.
  const [draft, setDraft] = useState<ReviewDraft>(() => loadReviewDraft(assignmentId));
  const [restoredDraft] = useState(() => Object.keys(draft).length > 0);
  const [acceptedCriteria, setAcceptedCriteria] = useState<Record<string, string[]>>({});
  const [activeId, setActiveId] = useState<string>();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [aiDraftId, setAiDraftId] = useState<string>();
  const [aiEdited, setAiEdited] = useState(false);
  const aiRequest = useRef<string | undefined>(undefined);
  const aiScope = useRef<string | undefined>(undefined);
  const [pendingBatch, setPendingBatch] = useState<ReviewScoreBatch>();
  const [now, setNow] = useState(() => Date.now());
  const submitting = useRef(false);
  const client = useQueryClient();
  const queryKey = ["review-scoring-preview", instanceId, assignmentId];
  const query = useQuery({ queryKey, queryFn: () => gateway.getForm(assignmentId), enabled: !!assignmentId, retry: false, staleTime: Infinity, refetchOnWindowFocus: false });
  useEffect(() => {
    if (restoredDraft) toast.info("Unsent scores restored", { description: "Your saved draft for this review was restored from this browser.", position: "top-right" });
    // Chỉ thông báo một lần khi mở trang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const draftOwner = useRef(assignmentId);
  useEffect(() => {
    // Đổi sang phân công khác trong cùng component: nạp nháp của phân công mới, không ghi nháp cũ sang khóa mới.
    if (draftOwner.current !== assignmentId) {
      draftOwner.current = assignmentId;
      setDraft(loadReviewDraft(assignmentId));
      return;
    }
    // Tự lưu nháp mỗi khi điểm/nhận xét thay đổi; nháp rỗng sẽ bị xóa.
    saveReviewDraft(assignmentId, draft);
  }, [assignmentId, draft]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const mutation = useMutation({
    mutationFn: (batch: ReviewScoreBatch) => gateway.submit(assignmentId, batch),
    retry: false,
    onSuccess: result => {
      client.setQueryData(queryKey, result);
      clearReviewDraft(assignmentId);
      setDraft({});
      void client.invalidateQueries({ queryKey: ["assigned-reviews-preview"] });
      void client.invalidateQueries({ queryKey: ["peer-review-assignment-preview"] });
      setConfirmOpen(false);
      toast.success(result.approval?.status === "APPROVED" ? "Review approved successfully." : "Review submitted successfully.", {
        description: "All scores and comments have been saved.",
        position: "top-right",
        style: { background: "#ecfdf5", color: "#065f46", borderColor: "#a7f3d0" },
        duration: 4000,
      });
    },
    onError: () => setConfirmOpen(false),
  });
  const loadedForm = query.data;
  const approved = loadedForm?.approval?.status === "APPROVED";
  const form = loadedForm?.approval?.status === "APPROVED"
    ? { ...loadedForm, results: loadedForm.approval.effectiveResults }
    : loadedForm;
  const assignment = form?.assignment;
  const currentAnswer = assignment?.answers.find(answer => answer.id === activeId) ?? assignment?.answers[0];
  const configurationError = assignment ? rubricError(assignment) : undefined;
  const expired = !form?.moderation && !!assignment?.dueAt && Date.parse(assignment.dueAt) <= now;
  const submitted = assignment?.status === "SUBMITTED" && !form?.editableResults;
  const cancelled = assignment?.status === "CANCELLED";
  const readOnly = cancelled || submitted || expired || form?.canSubmit === false || !!configurationError;
  const effectiveDraft: ReviewDraft = approved ? {} : { ...draft };
  for (const [answerId, ids] of Object.entries(approved ? {} : acceptedCriteria)) {
    effectiveDraft[answerId] = { ...draft[answerId] };
    for (const criterionId of ids) {
      const original = form?.studentResults?.find(answer => answer.answerId === answerId)?.criteria.find(item => item.criterionId === criterionId);
      if (original) effectiveDraft[answerId][criterionId] = { score: String(original.score), comment: original.comment ?? "" };
    }
  }
  const progress = assignment?.answers.map(answer => ({ answer, ...answerProgress(answer, effectiveDraft, form?.results ?? []) })) ?? [];
  const canSend = !readOnly && !mutation.isPending && progress.length > 0 && progress.every(item => item.complete);
  const allAccepted = !!assignment?.answers.length && assignment.answers.every(answer => answer.rubric.criteria.every(criterion => acceptedCriteria[answer.id]?.includes(criterion.id)));
  const ai = useMutation({
    mutationFn: async (answerId?: string) => {
      if (readOnly || mutation.isPending) throw new Error("This review is currently read-only.");
      const targets = assignment?.answers.filter(answer => !answerId || answer.id === answerId) ?? [];
      if (!targets.length) throw new Error("Question is not assigned in this review.");
      if (targets.every(answer => answer.rubric.criteria.every(criterion => acceptedCriteria[answer.id]?.includes(criterion.id)))) throw new Error("All criteria are already accepted.");
      if (!gateway.proposeAi) throw new Error("AI assistance is unavailable in this preview.");
      if (aiScope.current !== answerId) aiRequest.current = undefined;
      aiScope.current = answerId;
      aiRequest.current ??= crypto.randomUUID();
      const excluded = assignment?.answers.filter(answer => answerId && answer.id !== answerId).map(answer => answer.id) ?? [];
      return gateway.proposeAi(assignmentId, aiRequest.current, acceptedCriteria, excluded);
    },
    retry: false,
    onSuccess: (proposal, answerId) => {
      const next: ReviewDraft = { ...draft };
      for (const answer of proposal.review.answers) {
        if (answerId && answer.answerId !== answerId) continue;
        next[answer.answerId] = { ...draft[answer.answerId] };
        for (const item of answer.criteria) {
          if (acceptedCriteria[answer.answerId]?.includes(item.criterionId)) continue;
          next[answer.answerId][item.criterionId] = { score: String(item.score), comment: item.comment ?? "" };
        }
      }
      setDraft(next); setAiDraftId(proposal.draftId); setAiEdited(Object.keys(acceptedCriteria).length > 0); setPendingBatch(undefined); aiRequest.current = undefined;
    },
  });
  const change = (answerId: string, criterionId: string, score: string, comment: string) => {
    if (acceptedCriteria[answerId]?.includes(criterionId) || readOnly || mutation.isPending || ai.isPending || (!form?.editableResults && form?.results.some(result => result.answerId === answerId))) return;
    setDraft(current => ({ ...current, [answerId]: { ...current[answerId], [criterionId]: { score, comment } } }));
    if (ai.isSuccess) setAiEdited(true);
    setPendingBatch(undefined);
    mutation.reset();
  };
  const acceptStudentCriterion = (answerId: string, criterionId: string) => {
    if (!form?.moderation || readOnly || mutation.isPending || ai.isPending || acceptedCriteria[answerId]?.includes(criterionId)) return;
    const criterion = assignment?.answers.find(item => item.id === answerId)?.rubric.criteria.find(item => item.id === criterionId);
    const original = form.studentResults?.find(item => item.answerId === answerId)?.criteria.find(item => item.criterionId === criterionId);
    if (!criterion || !original || scoreError(String(original.score), criterion.maxScore) || commentError(original.comment)) return;
    setAcceptedCriteria(current => ({ ...current, [answerId]: [...(current[answerId] ?? []), criterionId] }));
    aiRequest.current = undefined;
    setPendingBatch(undefined);
    if (ai.isSuccess) setAiEdited(true);
    mutation.reset();
  };
  const openConfirmation = () => {
    if (!canSend || ai.isPending || !assignment || !form) return;
    setPendingBatch(current => current ?? ({ ...buildScoreBatch(assignment, effectiveDraft, form.results), aiDraftId }));
    setConfirmOpen(true);
  };
  const confirm = async (sendEmail = false) => {
    if (!pendingBatch || !canSend || ai.isPending || submitting.current) return;
    submitting.current = true;
    try { await mutation.mutateAsync({ ...pendingBatch, approvalReason, ...((form?.moderation || assignment?.type === "INSTRUCTOR") ? { sendEmail } : {}) }); } catch { /* Keep input and request IDs for retry. */ }
    finally { submitting.current = false; }
  };
  const hasDraft = Object.values(draft).some(criteria => Object.values(criteria).some(value => value.score !== "" || value.comment !== "")) || !!form?.results.length;
  return { effectiveDraft, acceptedCriteria, allAccepted, acceptStudentCriterion, ai, aiAvailable: !!gateway.proposeAi, hasDraft, hasAiProposal: ai.isSuccess, aiEdited, query, form, draft, currentAnswer, setActiveId, progress, configurationError, expired, submitted, cancelled, readOnly, canSend, mutation, change, confirmOpen, setConfirmOpen, openConfirmation, confirm };
}
