import { memo, useState } from "react";
import {
  AlertTriangle,
  ArrowUp,
  Check,
  CheckCircle2,
  Flag,
  Pencil,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { formatRelativeTime } from "./ForumWorkspaceShell";
import {
  ForumRichTextContent,
  ForumRichTextEditor,
  hasRichTextContent,
} from "./ForumRichTextEditor";
import type { AnswerResponse } from "../types/forum.types";

interface ForumAnswerItemProps {
  answer: AnswerResponse;
  questionAuthorId: number;
  isQuestionLocked: boolean;
  isQuestionAuthor: boolean;
  currentUserId: number | null;
  isAdmin: boolean;
  canInstructorReview: boolean;
  isVoting: boolean;
  isAcceptPending: boolean;
  isReviewPending: boolean;
  isUpdatePending: boolean;
  isDeletePending: boolean;
  onToggleVote: (answerId: number) => void;
  onToggleAccept: (answerId: number) => void;
  onInstructorQuickAction: (answer: AnswerResponse, action: "VERIFY" | "CLEAR") => void;
  onOpenWarningDialog: (answer: AnswerResponse) => void;
  onOpenReportDialog: (answerId: number) => void;
  onSaveEdit: (answerId: number, content: string, codeSnippet: string | null) => Promise<void>;
  onDelete: (answerId: number) => void;
}

function ForumAnswerItemInner({
  answer,
  questionAuthorId,
  isQuestionLocked,
  isQuestionAuthor,
  currentUserId,
  isAdmin,
  canInstructorReview,
  isVoting,
  isAcceptPending,
  isReviewPending,
  isUpdatePending,
  isDeletePending,
  onToggleVote,
  onToggleAccept,
  onInstructorQuickAction,
  onOpenWarningDialog,
  onOpenReportDialog,
  onSaveEdit,
  onDelete,
}: ForumAnswerItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(answer.content);
  const [isUploadingEdit, setIsUploadingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const isAnswerAuthor = currentUserId != null && answer.authorId === currentUserId;
  const isReviewedOrAccepted =
    answer.isAccepted || answer.isInstructorVerified || Boolean(answer.instructorWarning);
  const canEditAnswer = isAnswerAuthor && !isQuestionLocked && !isReviewedOrAccepted;
  const canDeleteAnswer = isAdmin || (isAnswerAuthor && !isQuestionLocked);
  const answerAuthorRole = answer.authorRole?.trim().toUpperCase() ?? "";
  const isAnswerByStaff = answerAuthorRole === "INSTRUCTOR" || answerAuthorRole === "ADMIN";
  const canReviewThisAnswer = canInstructorReview && !isQuestionLocked && !isAnswerByStaff;
  const isHighlighted = answer.isInstructorVerified || answer.isAccepted;

  return (
    <div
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
            value={editContent}
            onChange={(html) => {
              setEditContent(html);
              if (editError) setEditError(null);
            }}
            onUploadingChange={setIsUploadingEdit}
            placeholder="Nội dung câu trả lời..."
            disabled={isUpdatePending}
            minHeightClass="min-h-[130px]"
          />
          {editError && <p className="text-xs font-medium text-destructive">{editError}</p>}
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsEditing(false)}
              disabled={isUpdatePending}
            >
              Hủy
            </Button>
            <Button
              size="sm"
              className="bg-blue-600 text-white hover:bg-blue-700"
              disabled={isUpdatePending || isUploadingEdit}
              onClick={async () => {
                if (!hasRichTextContent(editContent)) {
                  setEditError("Nội dung câu trả lời không được để trống.");
                  return;
                }
                await onSaveEdit(answer.id, editContent.trim(), answer.codeSnippet ?? null);
                setIsEditing(false);
              }}
            >
              {isUploadingEdit
                ? "Đang tải ảnh..."
                : isUpdatePending
                  ? "Đang lưu..."
                  : "Lưu thay đổi"}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <ForumRichTextContent content={answer.content} />
          {answer.codeSnippet && (
            <div className="mt-3 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
              <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-slate-100">
                <code>{answer.codeSnippet}</code>
              </pre>
            </div>
          )}
        </>
      )}

      {/* Answer Footer: Author + Actions */}
      {!isEditing && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">{answer.authorName}</span>
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase">
              {answer.authorRole}
            </span>
            {answer.authorId === questionAuthorId && (
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                Tác giả
              </span>
            )}
            <span>•</span>
            <span>{formatRelativeTime(answer.createdAt)}</span>
            {answer.editedAt && <span className="italic">(đã chỉnh sửa)</span>}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isAnswerAuthor || isAdmin ? (
              <span
                title={
                  isAdmin
                    ? "Số lượt bình chọn hữu ích (chế độ Quản trị chỉ xem)"
                    : "Số lượt bình chọn hữu ích cho câu trả lời của bạn"
                }
                className="inline-flex h-8 cursor-default items-center gap-1 rounded-lg border bg-muted/40 px-2.5 text-xs font-medium text-muted-foreground select-none"
              >
                <ArrowUp className="h-3.5 w-3.5" />
                Hữu ích ({answer.voteCount})
              </span>
            ) : (
              <button
                type="button"
                disabled={isQuestionLocked || isVoting}
                title={
                  isQuestionLocked
                    ? "Câu hỏi đã bị khóa"
                    : answer.votedByCurrentUser
                      ? "Bấm để bỏ bình chọn hữu ích"
                      : "Đánh dấu câu trả lời này hữu ích"
                }
                onClick={() => onToggleVote(answer.id)}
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
                disabled={isAcceptPending}
                onClick={() => onToggleAccept(answer.id)}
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
                    disabled={isReviewPending}
                    onClick={() => onInstructorQuickAction(answer, "CLEAR")}
                  >
                    <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                    Gỡ xác nhận GV
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-lg border-emerald-300 px-2.5 text-xs text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
                    disabled={isReviewPending}
                    onClick={() => onInstructorQuickAction(answer, "VERIFY")}
                  >
                    <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                    Xác nhận GV
                  </Button>
                )}

                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-lg border-amber-300 px-2.5 text-xs text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
                  disabled={isReviewPending}
                  onClick={() => onOpenWarningDialog(answer)}
                >
                  <ShieldAlert className="mr-1 h-3.5 w-3.5" />
                  Cảnh báo rủi ro
                </Button>

                {answer.instructorWarning && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 rounded-lg px-2 text-xs text-muted-foreground"
                    disabled={isReviewPending}
                    onClick={() => onInstructorQuickAction(answer, "CLEAR")}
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
                onClick={() => onOpenReportDialog(answer.id)}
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
                onClick={() => {
                  setEditContent(answer.content);
                  setEditError(null);
                  setIsEditing(true);
                }}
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
                disabled={isDeletePending}
                onClick={() => {
                  if (window.confirm("Bạn có chắc muốn xóa câu trả lời này?")) {
                    onDelete(answer.id);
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
}

export const ForumAnswerItem = memo(ForumAnswerItemInner);

