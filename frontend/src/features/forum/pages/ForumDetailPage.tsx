import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Flag,
  Flame,
  Lock,
  LockOpen,
  Pencil,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { forumApi } from "../api/forum.api";
import { useForumActor } from "../hooks/useForumActor";
import {
  HOTSPOT_THRESHOLD,
  formatRelativeTime,
} from "../components/ForumWorkspaceShell";
import { QuestionFormModal } from "../components/QuestionFormModal";
import { InstructorReviewDialog } from "../components/InstructorReviewDialog";
import { LockQuestionDialog } from "../components/LockQuestionDialog";
import { ReportDialog } from "../components/ReportDialog";
import {
  ForumRichTextContent,
  ForumRichTextEditor,
  hasRichTextContent,
} from "../components/ForumRichTextEditor";
import type {
  AnswerResponse,
  CreateQuestionRequest,
  InstructorReviewAction,
  QuestionDetailResponse,
  ReportTargetType,
} from "../types/forum.types";

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Không thể sao chép đoạn code.");
    }
  };

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-slate-800 bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3.5 py-2 text-xs text-slate-400">
        <span className="font-mono">Code Snippet</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Đã copy" : "Copy code"}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function ForumDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { userId, isAdmin, isInstructorOrAdmin } = useForumActor();
  const canInstructorReview = isInstructorOrAdmin;

  const questionId = Number(id);

  const [editQuestionOpen, setEditQuestionOpen] = useState(false);
  const [newAnswerContent, setNewAnswerContent] = useState("");
  const [isUploadingNewAnswer, setIsUploadingNewAnswer] = useState(false);
  const [newAnswerError, setNewAnswerError] = useState<string | null>(null);

  const [editingAnswerId, setEditingAnswerId] = useState<number | null>(null);
  const [editAnswerContent, setEditAnswerContent] = useState("");
  const [editAnswerCode, setEditAnswerCode] = useState<string | null>(null);
  const [isUploadingEditAnswer, setIsUploadingEditAnswer] = useState(false);
  const [editAnswerError, setEditAnswerError] = useState<string | null>(null);

  const tagsQuery = useQuery({
    queryKey: ["forum", "tags"],
    queryFn: forumApi.getTags,
    enabled: editQuestionOpen,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const tags = tagsQuery.data ?? [];

  const [warningTarget, setWarningTarget] = useState<AnswerResponse | null>(null);
  const [votingAnswerId, setVotingAnswerId] = useState<number | null>(null);
  const [lockDialogOpen, setLockDialogOpen] = useState(false);
  const [visibleAnswersCount, setVisibleAnswersCount] = useState(5);
  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: number;
  } | null>(null);

  useEffect(() => {
    setVisibleAnswersCount(5);
  }, [questionId]);

  const detailQuery = useQuery({
    queryKey: ["forum", "question", questionId],
    queryFn: () => forumApi.getQuestionDetail(questionId),
    enabled: Number.isFinite(questionId) && questionId > 0,
  });

  const invalidateQuestion = () => {
    queryClient.invalidateQueries({ queryKey: ["forum", "question", questionId] });
    queryClient.invalidateQueries({ queryKey: ["forum", "questions"] });
    queryClient.invalidateQueries({ queryKey: ["forum", "stats"] });
  };

  const updateQuestionMutation = useMutation({
    mutationFn: (payload: CreateQuestionRequest) => forumApi.updateQuestion(questionId, payload),
    onSuccess: (updated) => {
      toast.success("Đã cập nhật câu hỏi.");
      setEditQuestionOpen(false);
      queryClient.setQueryData(["forum", "question", questionId], updated);
      queryClient.invalidateQueries({ queryKey: ["forum", "questions"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "tags"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể cập nhật câu hỏi."));
    },
  });

  const deleteQuestionMutation = useMutation({
    mutationFn: () => forumApi.deleteQuestion(questionId),
    onSuccess: () => {
      toast.success("Đã xóa câu hỏi.");
      queryClient.invalidateQueries({ queryKey: ["forum", "questions"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "stats"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "tags"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "moderation"] });
      navigate("/forum");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể xóa câu hỏi."));
    },
  });

  const createAnswerMutation = useMutation({
    mutationFn: () =>
      forumApi.createAnswer(questionId, {
        content: newAnswerContent.trim(),
        codeSnippet: null,
      }),
    onSuccess: () => {
      toast.success("Đã gửi câu trả lời.");
      setNewAnswerContent("");
      setNewAnswerError(null);
      setVisibleAnswersCount((prev) => prev + 1);
      invalidateQuestion();
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể gửi câu trả lời."));
    },
  });

  const updateAnswerMutation = useMutation({
    mutationFn: (answerId: number) =>
      forumApi.updateAnswer(answerId, {
        content: editAnswerContent.trim(),
        codeSnippet: editAnswerCode,
      }),
    onSuccess: () => {
      toast.success("Đã cập nhật câu trả lời.");
      setEditingAnswerId(null);
      setEditAnswerError(null);
      invalidateQuestion();
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể cập nhật câu trả lời."));
    },
  });

  const deleteAnswerMutation = useMutation({
    mutationFn: (answerId: number) => forumApi.deleteAnswer(answerId),
    onSuccess: () => {
      toast.success("Đã xóa câu trả lời.");
      queryClient.invalidateQueries({ queryKey: ["forum", "moderation"] });
      invalidateQuestion();
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể xóa câu trả lời."));
    },
  });

  const toggleAcceptMutation = useMutation({
    mutationFn: (answerId: number) => forumApi.toggleAcceptAnswer(answerId),
    onSuccess: (updated) => {
      toast.success(
        updated.isAccepted
          ? "Đã đánh dấu câu trả lời giúp sửa được lỗi."
          : "Đã bỏ đánh dấu câu trả lời.",
      );
      invalidateQuestion();
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể cập nhật trạng thái chấp nhận."));
    },
  });

  const instructorReviewMutation = useMutation({
    mutationFn: ({
      answerId,
      action,
      instructorWarning,
    }: {
      answerId: number;
      action: InstructorReviewAction;
      instructorWarning?: string | null;
    }) => forumApi.instructorReviewAnswer(answerId, { action, instructorWarning }),
    onSuccess: (_, variables) => {
      const msg =
        variables.action === "VERIFY"
          ? "Đã xác nhận câu trả lời chuẩn kỹ thuật."
          : variables.action === "WARN"
            ? "Đã gắn cảnh báo rủi ro cho câu trả lời."
            : "Đã gỡ trạng thái thẩm định.";
      toast.success(msg);
      setWarningTarget(null);
      invalidateQuestion();
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể cập nhật thẩm định."));
    },
  });

  const toggleQuestionVoteMutation = useMutation({
    mutationFn: () => forumApi.toggleQuestionVote(questionId),
    onSuccess: (res) => {
      queryClient.setQueryData<QuestionDetailResponse | undefined>(
        ["forum", "question", questionId],
        (prev) =>
          prev
            ? { ...prev, voteCount: res.count, votedByCurrentUser: res.active }
            : prev,
      );
      queryClient.invalidateQueries({ queryKey: ["forum", "questions"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể cập nhật bình chọn hữu ích."));
    },
  });

  const toggleQuestionStuckMutation = useMutation({
    mutationFn: () => forumApi.toggleQuestionStuck(questionId),
    onSuccess: (res) => {
      queryClient.setQueryData<QuestionDetailResponse | undefined>(
        ["forum", "question", questionId],
        (prev) =>
          prev
            ? { ...prev, stuckCount: res.count, stuckByCurrentUser: res.active }
            : prev,
      );
      queryClient.invalidateQueries({ queryKey: ["forum", "questions"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "stats"] });
      if (res.hotspotTriggered) {
        toast.info(
          `Câu hỏi đã đạt ngưỡng Điểm nóng (≥${HOTSPOT_THRESHOLD} học viên cùng kẹt) — Giảng viên sẽ ưu tiên hỗ trợ!`,
        );
      }
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể cập nhật trạng thái kẹt lỗi."));
    },
  });

  const toggleAnswerVoteMutation = useMutation({
    mutationFn: (answerId: number) => forumApi.toggleAnswerVote(answerId),
    onMutate: (answerId) => {
      setVotingAnswerId(answerId);
    },
    onSuccess: (res, answerId) => {
      queryClient.setQueryData<QuestionDetailResponse | undefined>(
        ["forum", "question", questionId],
        (prev) =>
          prev
            ? {
                ...prev,
                answers: prev.answers.map((ans) =>
                  ans.id === answerId
                    ? { ...ans, voteCount: res.count, votedByCurrentUser: res.active }
                    : ans,
                ),
              }
            : prev,
      );
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể bình chọn câu trả lời."));
    },
    onSettled: () => {
      setVotingAnswerId(null);
    },
  });

  const lockMutation = useMutation({
    mutationFn: ({ locked, lockedReason }: { locked: boolean; lockedReason?: string | null }) =>
      forumApi.lockOrUnlockQuestion(questionId, { locked, lockedReason }),
    onSuccess: (updated, vars) => {
      toast.success(vars.locked ? "Đã khóa câu hỏi." : "Đã mở khóa câu hỏi.");
      setLockDialogOpen(false);
      queryClient.setQueryData(["forum", "question", questionId], updated);
      queryClient.invalidateQueries({ queryKey: ["forum", "questions"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể cập nhật trạng thái khóa."));
    },
  });

  const reportMutation = useMutation({
    mutationFn: ({
      targetType,
      targetId,
      reason,
    }: {
      targetType: ReportTargetType;
      targetId: number;
      reason: string;
    }) => forumApi.createReport({ targetType, targetId, reason }),
    onSuccess: (_, vars) => {
      toast.success("Đã gửi báo cáo vi phạm tới Quản trị viên.");
      setReportTarget(null);
      queryClient.setQueryData<QuestionDetailResponse | undefined>(
        ["forum", "question", questionId],
        (prev) => {
          if (!prev) return prev;
          if (vars.targetType === "QUESTION") {
            return { ...prev, reportedByCurrentUser: true };
          }
          return {
            ...prev,
            answers: prev.answers.map((ans) =>
              ans.id === vars.targetId ? { ...ans, reportedByCurrentUser: true } : ans,
            ),
          };
        },
      );
      queryClient.invalidateQueries({ queryKey: ["forum", "moderation"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể gửi báo cáo vi phạm."));
    },
  });

  const handleInstructorQuickAction = (answer: AnswerResponse, action: "VERIFY" | "CLEAR") => {
    const overwritingOther =
      answer.verifiedById != null &&
      userId != null &&
      answer.verifiedById !== userId &&
      (answer.isInstructorVerified || Boolean(answer.instructorWarning));

    if (
      overwritingOther &&
      !window.confirm(
        "Câu trả lời này đã được một Giảng viên khác thẩm định trước đó. Bạn có chắc muốn ghi đè không?",
      )
    ) {
      return;
    }

    instructorReviewMutation.mutate({ answerId: answer.id, action });
  };

  const handlePostAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasRichTextContent(newAnswerContent)) {
      setNewAnswerError("Vui lòng nhập nội dung câu trả lời.");
      return;
    }
    setNewAnswerError(null);
    createAnswerMutation.mutate();
  };

  const startEditAnswer = (answer: AnswerResponse) => {
    setEditingAnswerId(answer.id);
    setEditAnswerContent(answer.content);
    setEditAnswerCode(answer.codeSnippet ?? null);
    setEditAnswerError(null);
  };

  const question = detailQuery.data;
  const isQuestionAuthor = Boolean(question && userId != null && question.authorId === userId);
  const canEditQuestion = Boolean(
    question && isQuestionAuthor && question.status === "OPEN" && !question.isLocked,
  );
  const canDeleteQuestion = Boolean(
    question && (isAdmin || (isQuestionAuthor && !question.isLocked)),
  );

  const breadcrumbPath: Record<string, string> = { forum: "Diễn đàn Hỏi & Đáp" };
  if (id) {
    breadcrumbPath[id] = question?.title ? question.title.slice(0, 48) : "Chi tiết câu hỏi";
  }

  return (
    <MainLayout pathName={breadcrumbPath}>
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 pb-12">
          {/* Back button + View count */}
          <div className="flex items-center justify-between gap-3">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full bg-card px-3.5 text-xs shadow-xs"
              onClick={() => navigate("/forum")}
            >
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Quay lại danh sách
            </Button>

            {question && (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                <Eye className="h-3.5 w-3.5" />
                {question.viewCount} lượt xem
              </span>
            )}
          </div>

          {detailQuery.isLoading ? (
            <div className="space-y-4">
              <div className="rounded-2xl border bg-card p-6">
                <Skeleton className="mb-3 h-5 w-1/3" />
                <Skeleton className="mb-3 h-7 w-4/5" />
                <Skeleton className="mb-2 h-4 w-full" />
                <Skeleton className="h-28 w-full rounded-xl" />
              </div>
              <Skeleton className="h-36 w-full rounded-2xl" />
            </div>
          ) : detailQuery.isError || !question ? (
            <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-8 text-center">
              <p className="text-base font-medium text-destructive">
                Không tìm thấy câu hỏi hoặc bạn không có quyền xem.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {detailQuery.error
                  ? getApiErrorMessage(detailQuery.error, "Câu hỏi có thể đã bị xóa.")
                  : "ID câu hỏi không hợp lệ."}
              </p>
              <Button className="mt-4" variant="outline" onClick={() => navigate("/forum")}>
                Quay lại diễn đàn
              </Button>
            </div>
          ) : (
            <>
              {/* Question Detail Card */}
              <article className="rounded-2xl border bg-card p-6 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {question.status === "RESOLVED" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        RESOLVED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-900">
                        <Clock className="h-3.5 w-3.5" />
                        OPEN
                      </span>
                    )}

                    {question.status === "OPEN" && question.stuckCount >= HOTSPOT_THRESHOLD && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-900">
                        <Flame className="h-3.5 w-3.5" />
                        Điểm nóng ({question.stuckCount} mắc kẹt)
                      </span>
                    )}

                    {question.isLocked && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-900">
                        <Lock className="h-3.5 w-3.5" />
                        Đã khóa
                      </span>
                    )}
                  </div>

                  {(isAdmin || canEditQuestion || canDeleteQuestion || !isQuestionAuthor) && (
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {isAdmin && (
                        question.isLocked ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-lg border-amber-300 px-2.5 text-xs text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
                            disabled={lockMutation.isPending}
                            onClick={() => lockMutation.mutate({ locked: false, lockedReason: null })}
                          >
                            <LockOpen className="mr-1 h-3.5 w-3.5" />
                            Mở khóa
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-lg border-amber-300 px-2.5 text-xs text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
                            disabled={lockMutation.isPending}
                            onClick={() => setLockDialogOpen(true)}
                          >
                            <Lock className="mr-1 h-3.5 w-3.5" />
                            Khóa bài
                          </Button>
                        )
                      )}
                      {!isAdmin && !isQuestionAuthor && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={question.reportedByCurrentUser}
                          title={
                            question.reportedByCurrentUser
                              ? "Bạn đã báo cáo câu hỏi này và đang chờ Quản trị viên xử lý"
                              : "Báo cáo câu hỏi vi phạm"
                          }
                          className={`h-8 rounded-lg px-2 text-xs ${
                            question.reportedByCurrentUser
                              ? "text-rose-600 opacity-75"
                              : "text-muted-foreground hover:text-rose-600"
                          }`}
                          onClick={() =>
                            setReportTarget({ targetType: "QUESTION", targetId: question.id })
                          }
                        >
                          <Flag className="mr-1 h-3.5 w-3.5" />
                          {question.reportedByCurrentUser ? "Đã báo cáo" : "Báo cáo"}
                        </Button>
                      )}
                      {canEditQuestion && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-lg px-2.5 text-xs"
                          onClick={() => setEditQuestionOpen(true)}
                        >
                          <Pencil className="mr-1 h-3.5 w-3.5" />
                          Sửa
                        </Button>
                      )}
                      {canDeleteQuestion && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-lg px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                          disabled={deleteQuestionMutation.isPending}
                          onClick={() => {
                            if (window.confirm("Bạn có chắc muốn xóa mềm câu hỏi này không?")) {
                              deleteQuestionMutation.mutate();
                            }
                          }}
                        >
                          <Trash2 className="mr-1 h-3.5 w-3.5" />
                          Xóa
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                {question.isLocked && (
                  <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div>
                      <p className="font-semibold">Câu hỏi đã bị khóa bởi Quản trị viên</p>
                      {question.lockedReason && (
                        <p className="mt-0.5 whitespace-pre-wrap">Lý do: {question.lockedReason}</p>
                      )}
                    </div>
                  </div>
                )}

                <h1 className="mt-3 text-xl font-bold leading-snug text-foreground">
                  {question.title}
                </h1>

                <div className="mt-2 flex flex-wrap items-center gap-1.5 border-b pb-4 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{question.authorName}</span>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase">
                    {question.authorRole}
                  </span>
                  <span>•</span>
                  <span>Đăng {formatRelativeTime(question.createdAt)}</span>
                  {question.editedAt && (
                    <>
                      <span>•</span>
                      <span className="font-medium text-amber-600 dark:text-amber-400">
                        Đã chỉnh sửa {formatRelativeTime(question.editedAt)}
                      </span>
                    </>
                  )}
                </div>

                <div className="mt-4">
                  <ForumRichTextContent content={question.content} />
                </div>

                {question.codeSnippet && <CodeBlock code={question.codeSnippet} />}

                {question.tags.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {question.tags.map((tag) => (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => navigate(`/forum?tagId=${tag.id}`)}
                        className="rounded-md bg-muted/70 px-2.5 py-1 font-mono text-xs text-muted-foreground transition hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950/60 dark:hover:text-blue-300"
                      >
                        #{tag.slug}
                      </button>
                    ))}
                  </div>
                )}

                {/* Vote & Stuck interactive buttons */}
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t pt-4">
                  {isQuestionAuthor ? (
                    <>
                      <span
                        title="Số lượt bình chọn hữu ích cho câu hỏi của bạn"
                        className="inline-flex cursor-default items-center gap-1.5 rounded-xl border bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground select-none"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                        Hữu ích ({question.voteCount})
                      </span>
                      <span
                        title="Số học viên cùng gặp lỗi này"
                        className="inline-flex cursor-default items-center gap-1.5 rounded-xl border bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground select-none"
                      >
                        <Flame className="h-3.5 w-3.5 text-rose-500" />
                        Tôi cũng bị kẹt lỗi này ({question.stuckCount})
                      </span>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={question.isLocked || toggleQuestionVoteMutation.isPending}
                        title={
                          question.isLocked
                            ? "Câu hỏi đã bị khóa"
                            : question.votedByCurrentUser
                              ? "Bấm để bỏ bình chọn hữu ích"
                              : "Đánh dấu câu hỏi này hữu ích"
                        }
                        onClick={() => toggleQuestionVoteMutation.mutate()}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition disabled:cursor-default disabled:opacity-60 ${
                          question.votedByCurrentUser
                            ? "border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                            : "bg-background text-foreground hover:bg-muted/60"
                        }`}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                        Hữu ích ({question.voteCount})
                      </button>

                      <button
                        type="button"
                        disabled={question.isLocked || toggleQuestionStuckMutation.isPending}
                        title={
                          question.isLocked
                            ? "Câu hỏi đã bị khóa"
                            : question.stuckByCurrentUser
                              ? "Bấm để bỏ đánh dấu kẹt lỗi"
                              : "Đánh dấu bạn cũng đang gặp lỗi tương tự"
                        }
                        onClick={() => toggleQuestionStuckMutation.mutate()}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition disabled:cursor-default disabled:opacity-60 ${
                          question.stuckByCurrentUser
                            ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                            : "bg-background text-foreground hover:bg-muted/60"
                        }`}
                      >
                        <Flame
                          className={`h-3.5 w-3.5 ${
                            question.stuckByCurrentUser ? "text-rose-600" : "text-rose-500"
                          }`}
                        />
                        Tôi cũng bị kẹt lỗi này ({question.stuckCount})
                      </button>
                    </>
                  )}
                </div>
              </article>

              {/* Answers Section */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <h2 className="text-base font-bold text-foreground">
                    {question.answers.length} Câu trả lời
                  </h2>
                  <span className="text-xs text-muted-foreground">
                    Ưu tiên: Đáp án được chọn → Giảng viên xác nhận → Nhiều lượt hữu ích nhất
                  </span>
                </div>

                {question.answers.length === 0 ? (
                  <div className="rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
                    Chưa có câu trả lời nào. Hãy chia sẻ cách xử lý của bạn bên dưới!
                  </div>
                ) : (
                  question.answers.slice(0, visibleAnswersCount).map((answer) => {
                    const isAnswerAuthor = userId != null && answer.authorId === userId;
                    const isReviewedOrAccepted =
                      answer.isAccepted ||
                      answer.isInstructorVerified ||
                      Boolean(answer.instructorWarning);
                    const canEditAnswer =
                      isAnswerAuthor && !question.isLocked && !isReviewedOrAccepted;
                    const canDeleteAnswer = isAdmin || (isAnswerAuthor && !question.isLocked);
                    const answerAuthorRole = answer.authorRole?.trim().toUpperCase() ?? "";
                    const isAnswerByStaff =
                      answerAuthorRole === "INSTRUCTOR" || answerAuthorRole === "ADMIN";
                    const canReviewThisAnswer =
                      canInstructorReview && !question.isLocked && !isAnswerByStaff;
                    const isEditing = editingAnswerId === answer.id;
                    const isHighlighted = answer.isInstructorVerified || answer.isAccepted;

                    return (
                      <div
                        key={answer.id}
                        className={`rounded-2xl border bg-card p-5 shadow-xs transition ${
                          isHighlighted
                            ? "border-emerald-300 bg-emerald-50/20 dark:border-emerald-800 dark:bg-emerald-950/15"
                            : answer.instructorWarning
                              ? "border-amber-300 bg-amber-50/20 dark:border-amber-800 dark:bg-amber-950/15"
                              : ""
                        }`}
                      >
                        {/* Top status badges */}
                        {(answer.isInstructorVerified || answer.isAccepted) && (
                          <div className="mb-3 flex flex-wrap items-center gap-2">
                            {answer.isInstructorVerified && (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white shadow-xs">
                                <ShieldCheck className="h-3.5 w-3.5" />
                                Giảng viên xác nhận (Instructor Verified)
                              </span>
                            )}
                            {answer.isAccepted && (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800">
                                <Check className="h-3.5 w-3.5" />
                                Đáp án được chọn (Accepted)
                              </span>
                            )}
                          </div>
                        )}

                        {/* Instructor Warning Box */}
                        {answer.instructorWarning && (
                          <div className="mb-3 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                            <div>
                              <p className="font-semibold">Cảnh báo từ Giảng viên:</p>
                              <p className="mt-0.5 whitespace-pre-wrap">{answer.instructorWarning}</p>
                            </div>
                          </div>
                        )}

                        {/* Answer Content or Inline Edit Form */}
                        {isEditing ? (
                          <div className="space-y-3">
                            <ForumRichTextEditor
                              value={editAnswerContent}
                              onChange={(html) => {
                                setEditAnswerContent(html);
                                if (editAnswerError) setEditAnswerError(null);
                              }}
                              onUploadingChange={setIsUploadingEditAnswer}
                              placeholder="Nội dung câu trả lời..."
                              disabled={updateAnswerMutation.isPending}
                              minHeightClass="min-h-[130px]"
                            />
                            {editAnswerError && (
                              <p className="text-xs font-medium text-destructive">
                                {editAnswerError}
                              </p>
                            )}
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setEditingAnswerId(null)}
                              >
                                Hủy
                              </Button>
                              <Button
                                size="sm"
                                className="bg-blue-600 text-white hover:bg-blue-700"
                                disabled={updateAnswerMutation.isPending || isUploadingEditAnswer}
                                onClick={() => {
                                  if (!hasRichTextContent(editAnswerContent)) {
                                    setEditAnswerError("Nội dung câu trả lời không được để trống.");
                                    return;
                                  }
                                  updateAnswerMutation.mutate(answer.id);
                                }}
                              >
                                {isUploadingEditAnswer
                                  ? "Đang tải ảnh..."
                                  : updateAnswerMutation.isPending
                                    ? "Đang lưu..."
                                    : "Lưu thay đổi"}
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <ForumRichTextContent content={answer.content} />
                            {answer.codeSnippet && <CodeBlock code={answer.codeSnippet} />}
                          </>
                        )}

                        {/* Answer Footer: Author + Actions */}
                        {!isEditing && (
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                              <span className="font-semibold text-foreground">
                                {answer.authorName}
                              </span>
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase">
                                {answer.authorRole}
                              </span>
                              {answer.authorId === question.authorId && (
                                <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                                  Tác giả
                                </span>
                              )}
                              <span>•</span>
                              <span>{formatRelativeTime(answer.createdAt)}</span>
                              {answer.editedAt && <span className="italic">(đã chỉnh sửa)</span>}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {isAnswerAuthor ? (
                                <span
                                  title="Số lượt bình chọn hữu ích cho câu trả lời của bạn"
                                  className="inline-flex h-8 cursor-default items-center gap-1 rounded-lg border bg-muted/40 px-2.5 text-xs font-medium text-muted-foreground select-none"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                  Hữu ích ({answer.voteCount})
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={question.isLocked || votingAnswerId === answer.id}
                                  title={
                                    question.isLocked
                                      ? "Câu hỏi đã bị khóa"
                                      : answer.votedByCurrentUser
                                        ? "Bấm để bỏ bình chọn hữu ích"
                                        : "Đánh dấu câu trả lời này hữu ích"
                                  }
                                  onClick={() => toggleAnswerVoteMutation.mutate(answer.id)}
                                  className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition disabled:cursor-default disabled:opacity-60 ${
                                    answer.votedByCurrentUser
                                      ? "border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                                      : "bg-background text-foreground hover:bg-muted/60"
                                  }`}
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                  Hữu ích ({answer.voteCount})
                                </button>
                              )}

                              {isQuestionAuthor && (
                                <Button
                                  size="sm"
                                  variant={answer.isAccepted ? "secondary" : "outline"}
                                  className={`h-8 rounded-lg px-2.5 text-xs ${
                                    answer.isAccepted
                                      ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950 dark:text-emerald-200"
                                      : "border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
                                  }`}
                                  disabled={toggleAcceptMutation.isPending}
                                  onClick={() => toggleAcceptMutation.mutate(answer.id)}
                                >
                                  <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                                  {answer.isAccepted ? "Bỏ chọn đáp án" : "Xác nhận đáp án"}
                                </Button>
                              )}

                              {canReviewThisAnswer && (
                                <>
                                  {answer.isInstructorVerified ? (
                                    <Button
                                      size="sm"
                                      className="h-8 rounded-lg bg-emerald-600 px-2.5 text-xs text-white hover:bg-emerald-700"
                                      disabled={instructorReviewMutation.isPending}
                                      onClick={() => handleInstructorQuickAction(answer, "CLEAR")}
                                    >
                                      <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                                      Gỡ xác nhận GV
                                    </Button>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-8 rounded-lg border-emerald-300 px-2.5 text-xs text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
                                      disabled={instructorReviewMutation.isPending}
                                      onClick={() => handleInstructorQuickAction(answer, "VERIFY")}
                                    >
                                      <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                                      Xác nhận GV
                                    </Button>
                                  )}

                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 rounded-lg border-amber-300 px-2.5 text-xs text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
                                    disabled={instructorReviewMutation.isPending}
                                    onClick={() => setWarningTarget(answer)}
                                  >
                                    <ShieldAlert className="mr-1 h-3.5 w-3.5" />
                                    Cảnh báo rủi ro
                                  </Button>

                                  {answer.instructorWarning && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-8 rounded-lg px-2 text-xs text-muted-foreground"
                                      disabled={instructorReviewMutation.isPending}
                                      onClick={() => handleInstructorQuickAction(answer, "CLEAR")}
                                    >
                                      <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                      Gỡ cảnh báo
                                    </Button>
                                  )}
                                </>
                              )}

                              {!isAdmin && !isAnswerAuthor && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={answer.reportedByCurrentUser}
                                  title={
                                    answer.reportedByCurrentUser
                                      ? "Bạn đã báo cáo câu trả lời này và đang chờ Quản trị viên xử lý"
                                      : "Báo cáo câu trả lời vi phạm"
                                  }
                                  className={`h-8 rounded-lg px-2 text-xs ${
                                    answer.reportedByCurrentUser
                                      ? "text-rose-600 opacity-75"
                                      : "text-muted-foreground hover:text-rose-600"
                                  }`}
                                  onClick={() =>
                                    setReportTarget({ targetType: "ANSWER", targetId: answer.id })
                                  }
                                >
                                  <Flag className="mr-1 h-3.5 w-3.5" />
                                  {answer.reportedByCurrentUser ? "Đã báo cáo" : "Báo cáo"}
                                </Button>
                              )}

                              {canEditAnswer && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 rounded-lg px-2 text-xs"
                                  onClick={() => startEditAnswer(answer)}
                                >
                                  <Pencil className="mr-1 h-3.5 w-3.5" />
                                  Sửa
                                </Button>
                              )}

                              {canDeleteAnswer && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 rounded-lg px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                                  disabled={deleteAnswerMutation.isPending}
                                  onClick={() => {
                                    if (window.confirm("Bạn có chắc muốn xóa câu trả lời này?")) {
                                      deleteAnswerMutation.mutate(answer.id);
                                    }
                                  }}
                                >
                                  <Trash2 className="mr-1 h-3.5 w-3.5" />
                                  Xóa
                                </Button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                {question.answers.length > visibleAnswersCount && (
                  <div className="flex justify-center pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-full px-5 text-xs"
                      onClick={() => setVisibleAnswersCount((c) => c + 5)}
                    >
                      Xem thêm câu trả lời (còn {question.answers.length - visibleAnswersCount})
                    </Button>
                  </div>
                )}

                {question.answers.length > 5 && visibleAnswersCount >= question.answers.length && (
                  <div className="flex justify-center pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="rounded-full px-4 text-xs text-muted-foreground"
                      onClick={() => setVisibleAnswersCount(5)}
                    >
                      Thu gọn bớt câu trả lời
                    </Button>
                  </div>
                )}
              </div>

              {/* Write New Answer Form */}
              <div className="rounded-2xl border bg-card p-5 shadow-xs">
                <h3 className="text-sm font-bold text-foreground">Viết câu trả lời của bạn</h3>
                {question.isLocked ? (
                  <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    <Lock className="h-4 w-4 shrink-0" />
                    Câu hỏi này đã bị khóa, hiện không thể gửi thêm câu trả lời mới.
                  </div>
                ) : (
                  <form onSubmit={handlePostAnswer} className="mt-3 space-y-3">
                    <div className="space-y-1.5">
                      <ForumRichTextEditor
                        id="new-answer-content"
                        value={newAnswerContent}
                        onChange={(html) => {
                          setNewAnswerContent(html);
                          if (newAnswerError) setNewAnswerError(null);
                        }}
                        onUploadingChange={setIsUploadingNewAnswer}
                        placeholder="Chia sẻ hướng giải quyết hoặc đính kèm ảnh chụp màn hình..."
                        disabled={createAnswerMutation.isPending}
                        minHeightClass="min-h-[140px]"
                      />
                      {newAnswerError && (
                        <p className="text-xs font-medium text-destructive">{newAnswerError}</p>
                      )}
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        className="rounded-xl bg-blue-600 px-5 text-white hover:bg-blue-700"
                        disabled={createAnswerMutation.isPending || isUploadingNewAnswer}
                      >
                        <Send className="mr-1.5 h-4 w-4" />
                        {isUploadingNewAnswer
                          ? "Đang tải ảnh..."
                          : createAnswerMutation.isPending
                            ? "Đang gửi..."
                            : "Gửi câu trả lời"}
                      </Button>
                    </div>
                  </form>
                )}
              </div>

              {/* Edit Question Modal */}
              <QuestionFormModal
                open={editQuestionOpen}
                onOpenChange={setEditQuestionOpen}
                mode="edit"
                tags={tags}
                initialValues={{
                  title: question.title,
                  content: question.content,
                  codeSnippet: question.codeSnippet,
                  tagIds: question.tags.map((t) => t.id),
                }}
                isSubmitting={updateQuestionMutation.isPending}
                onSubmit={async (payload) => {
                  await updateQuestionMutation.mutateAsync(payload);
                }}
              />

              {/* Instructor WARN Reason Dialog */}
              <InstructorReviewDialog
                open={Boolean(warningTarget)}
                onOpenChange={(open) => {
                  if (!open) setWarningTarget(null);
                }}
                answer={warningTarget}
                currentUserId={userId}
                isSubmitting={instructorReviewMutation.isPending}
                onSubmitWarning={async (answerId, reason) => {
                  try {
                    await instructorReviewMutation.mutateAsync({ answerId, action: "WARN", instructorWarning: reason });
                  } catch {
                    // onError shows the failure. Leave the dialog open so the reason can be retried.
                  }
                }}
              />

              {/* Admin Lock Question Dialog */}
              <LockQuestionDialog
                open={lockDialogOpen}
                onOpenChange={setLockDialogOpen}
                isSubmitting={lockMutation.isPending}
                onConfirm={async (reason) => {
                  await lockMutation.mutateAsync({ locked: true, lockedReason: reason });
                }}
              />

              {/* Report Violation Dialog */}
              <ReportDialog
                open={Boolean(reportTarget)}
                onOpenChange={(open) => {
                  if (!open) setReportTarget(null);
                }}
                targetType={reportTarget?.targetType ?? null}
                isSubmitting={reportMutation.isPending}
                onConfirm={async (reason) => {
                  if (!reportTarget) return;
                  await reportMutation.mutateAsync({
                    targetType: reportTarget.targetType,
                    targetId: reportTarget.targetId,
                    reason,
                  });
                }}
              />
            </>
          )}
      </div>
    </MainLayout>
  );
}
