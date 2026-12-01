import {
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  TriangleAlert,
} from "lucide-react";
import { formatClock } from "@/features/testmanagement/utils/attempt.utils";
import type { EssayShortfall } from "@/features/testmanagement/utils/examSections";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { cn } from "@/shared/lib/utils";

export interface SubmitNotice {
  tone: "info" | "error";
  text: string;
}

export function SubmitNoticeText({ notice }: { notice: SubmitNotice }) {
  return (
    <p
      role={notice.tone === "error" ? "alert" : "status"}
      className={cn(
        "text-sm",
        notice.tone === "error" ? "text-[#BE3434]" : "text-[#B84A0A]",
      )}
    >
      {notice.text}
    </p>
  );
}

interface SubmitReviewDialogProps {
  open: boolean;
  answered: number;
  total: number;
  percent: number;
  unansweredNumbers: number[];
  shortfalls: EssayShortfall[];
  secondsLeft: number;
  pending: boolean;
  paused: boolean;
  notice: SubmitNotice | null;
  onOpenChange: (open: boolean) => void;
  onGoToUnanswered: () => void;
  onSubmit: () => void;
}

export function SubmitReviewDialog({
  open,
  answered,
  total,
  percent,
  unansweredNumbers,
  shortfalls,
  secondsLeft,
  pending,
  paused,
  notice,
  onOpenChange,
  onGoToUnanswered,
  onSubmit,
}: SubmitReviewDialogProps) {
  const locked = pending && !paused;
  return (
    <Dialog open={open} onOpenChange={(next) => !locked && onOpenChange(next)}>
      <DialogContent className="gap-0 overflow-hidden rounded-xl border-[#D8E1E2] p-0 sm:max-w-lg">
        <DialogHeader className="px-5 pb-4 pt-5 sm:px-6">
          <div className="flex items-start gap-3 pr-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0E6] text-[#D95D12]">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-[#14243B]">
                Review submission
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs leading-5">
                Check your progress and remaining time before finishing the
                assessment.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-3 px-5 pb-5 sm:px-6">
          <div className="rounded-lg border border-[#DCE8F6] bg-[#EFF5FF] p-3.5">
            <div className="mb-2 flex items-center justify-between text-[10px] text-[#536575]">
              <span>Progress</span>
              <span className="font-semibold text-[#08796F]">{percent}%</span>
            </div>
            <p className="text-sm font-bold text-[#20334D]">
              Answered {answered}/{total} questions
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#DCE7F4]">
              <div
                className="h-full rounded-full bg-[#0E817B]"
                style={{ width: percent + "%" }}
              />
            </div>
          </div>

          <div
            className={cn(
              "rounded-lg border p-3.5 text-xs leading-5",
              unansweredNumbers.length
                ? "border-[#F6D6C4] bg-[#FFF4EC] text-[#8D4A24]"
                : "border-[#BFE4D4] bg-[#EFFAF5] text-[#27674F]",
            )}
          >
            <p className="flex items-center gap-2 font-semibold">
              {unansweredNumbers.length ? (
                <TriangleAlert className="h-4 w-4 shrink-0 text-[#E8752B]" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#21855E]" />
              )}
              {unansweredNumbers.length
                ? unansweredNumbers.length + " unanswered questions:"
                : "You have answered all questions."}
            </p>
            {unansweredNumbers.length > 0 && (
              <>
                <p className="mt-1 font-mono text-[11px] font-semibold">
                  {unansweredNumbers.join(", ")}.
                </p>
                <p className="mt-1 text-[10px] leading-4">
                  You can return to these questions before submitting. Answers
                  cannot be changed after submission.
                </p>
              </>
            )}
          </div>

          {shortfalls.length > 0 && (
            <div className="rounded-lg border border-[#F6D6C4] bg-[#FFF4EC] p-3.5 text-xs leading-5 text-[#8D4A24]">
              <p className="flex items-center gap-2 font-semibold">
                <TriangleAlert className="h-4 w-4 shrink-0 text-[#E8752B]" />
                Essays shorter than the minimum:
              </p>
              <ul className="mt-1 list-disc pl-5">
                {shortfalls.map((item) => (
                  <li key={item.number}>
                    Question {item.number}: {item.words} of at least{" "}
                    {item.minWords} words
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[10px] leading-4">
                You can still submit, or go back and add more.
              </p>
            </div>
          )}

          <div className="flex items-center justify-between rounded-md bg-[#F5F7FA] px-3.5 py-2.5 text-[11px] text-[#536575]">
            <span className="flex items-center gap-2">
              <Clock3 className="h-3.5 w-3.5 text-[#D95D12]" /> Time remaining
            </span>
            <span className="font-mono font-bold tabular-nums text-[#20334D]">
              {formatClock(secondsLeft)}
            </span>
          </div>

          {notice && <SubmitNoticeText notice={notice} />}
        </div>

        <DialogFooter className="m-0 border-t border-[#E8EDF3] bg-white px-5 py-3 sm:flex-wrap sm:px-6">
          {unansweredNumbers.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              disabled={locked}
              onClick={onGoToUnanswered}
              className="text-xs text-[#34465D]"
            >
              Go to unanswered question
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={locked}
            onClick={() => onOpenChange(false)}
            className="text-xs"
          >
            Return to assessment
          </Button>
          <Button
            type="button"
            disabled={pending}
            onClick={onSubmit}
            className="bg-[#F37021] text-xs text-white hover:bg-[#D95D12]"
          >
            {pending ? "Submitting..." : "Submit"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
