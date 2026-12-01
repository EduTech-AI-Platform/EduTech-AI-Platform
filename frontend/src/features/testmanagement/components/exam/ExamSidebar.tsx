import { ClipboardCheck, Cloud, Flag } from "lucide-react";
import type { AttemptQuestionDTO } from "@/features/testmanagement/types/attempt";
import type { PickedAnswers } from "@/features/testmanagement/utils/attempt.utils";
import type { TextAnswers } from "@/features/testmanagement/utils/attemptText";
import {
  DRAFT_STATUS_LABEL,
  type DraftStatus,
} from "@/features/testmanagement/utils/attemptDraft";
import {
  isAnswerable,
  isAnswered,
  type ExamSection,
} from "@/features/testmanagement/utils/examSections";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";

interface ExamSidebarProps {
  sections: ExamSection[];
  questions: AttemptQuestionDTO[];
  picked: PickedAnswers;
  texts: TextAnswers;
  flagged: ReadonlySet<string>;
  currentIndex: number;
  activeSection: string | null;
  answered: number;
  total: number;
  percent: number;
  draftStatus: DraftStatus;
  onGoTo: (index: number) => void;
  onSection: (type: string) => void;
  onReview: () => void;
}

export function ExamSidebar({
  sections,
  questions,
  picked,
  texts,
  flagged,
  currentIndex,
  activeSection,
  answered,
  total,
  percent,
  draftStatus,
  onGoTo,
  onSection,
  onReview,
}: ExamSidebarProps) {
  const current = questions[currentIndex];
  const others = questions.filter((question) => question.id !== current?.id);
  const answeredElsewhere = others.filter(
    (question) => isAnswerable(question) && isAnswered(question, picked, texts),
  ).length;
  const unansweredElsewhere = others.filter(
    (question) =>
      isAnswerable(question) && !isAnswered(question, picked, texts),
  ).length;

  return (
    <aside className="flex min-h-[390px] flex-col gap-4 lg:sticky lg:top-[78px]">
      <Card className="gap-0 rounded-xl border-[#E1E8F0] bg-white py-0 shadow-[0_2px_8px_rgba(20,36,59,0.04)]">
        <CardHeader className="gap-3 px-5 pb-0 pt-5">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-sm font-bold text-[#14243B]">
              Question list
            </CardTitle>
            <span className="text-[10px] font-semibold text-[#536575]">
              {answered} / {total} completed
            </span>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-[#E8EEF5]"
            role="progressbar"
            aria-label="Answered question progress"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-[#0E817B] transition-[width]"
              style={{ width: percent + "%" }}
            />
          </div>
        </CardHeader>
        <CardContent className="px-5 pb-5 pt-4">
          {sections.length > 1 && (
            <nav aria-label="Jump to section" className="mb-4 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#71808C]">
                Sections
              </p>
              {sections.map((section) => (
                <Button
                  key={section.type}
                  type="button"
                  variant="outline"
                  aria-current={
                    activeSection === section.type ? "location" : undefined
                  }
                  onClick={() => onSection(section.type)}
                  className={cn(
                    "h-8 w-full justify-between border-[#E1E8F0] px-2.5 text-left text-[11px]",
                    activeSection === section.type &&
                      "border-[#0E817B] bg-[#E6F7F4] text-[#08796F]",
                  )}
                >
                  <span className="truncate">{section.label}</span>
                  <span className="ml-2 shrink-0 text-[10px] opacity-75">
                    {section.questions.length}
                  </span>
                </Button>
              ))}
            </nav>
          )}
          <div className="mb-4 grid grid-cols-2 gap-x-3 gap-y-2 text-[10px] text-[#536575]">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#BDEFE9]" /> Answered
              ({answeredElsewhere})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#F37021]" /> Current (
              {current ? 1 : 0})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-[#D8E1E2] bg-[#F2F6FB]" />{" "}
              Unanswered ({unansweredElsewhere})
            </span>
            <span className="flex items-center gap-1.5">
              <Flag className="h-3 w-3 text-[#D95D12]" /> Flagged (
              {flagged.size})
            </span>
          </div>

          <div
            className="grid max-h-[360px] grid-cols-5 gap-2 overflow-y-auto pr-0.5 [scrollbar-width:thin]"
            role="region"
            aria-label="Question list"
          >
            {questions.map((question, index) => {
              const isCurrent = index === currentIndex;
              const answerable = isAnswerable(question);
              const done = answerable && isAnswered(question, picked, texts);
              const marked = flagged.has(question.id);
              return (
                <Button
                  type="button"
                  key={question.id}
                  variant="outline"
                  onClick={() => onGoTo(index)}
                  aria-label={
                    "Go to question " +
                    (index + 1) +
                    (!answerable
                      ? ", cannot be answered online"
                      : done
                        ? ", answered"
                        : ", unanswered") +
                    (marked ? ", flagged for review" : "")
                  }
                  aria-current={isCurrent ? "step" : undefined}
                  className={cn(
                    "relative aspect-[1.25] h-auto min-w-0 rounded-md border p-0 text-[11px] font-semibold shadow-none transition-colors",
                    isCurrent
                      ? "border-[#D95D12] bg-[#F37021] text-white hover:bg-[#D95D12]"
                      : !answerable
                        ? "border-dashed border-[#D8E1E2] bg-white text-[#6B7A88] hover:bg-[#F2F6FB]"
                        : done
                          ? "border-[#BDEFE9] bg-[#DDF8F4] text-[#08796F] hover:bg-[#C9F2EC]"
                          : "border-[#E1E8F0] bg-[#F2F6FB] text-[#52657D] hover:border-[#91ABC8] hover:bg-white",
                  )}
                >
                  {String(index + 1).padStart(2, "0")}
                  {marked && (
                    <Flag
                      className={cn(
                        "absolute -right-1 -top-1 h-3.5 w-3.5 rounded-sm bg-white p-0.5 text-[#D95D12] shadow-sm",
                        isCurrent && "text-[#F37021]",
                      )}
                    />
                  )}
                </Button>
              );
            })}
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={onReview}
            className="mt-4 h-9 w-full rounded-md border-[#CFD9E5] text-xs font-semibold text-[#34465D] hover:border-[#F37021]/50 hover:bg-[#FFF7F1]"
          >
            <ClipboardCheck className="h-4 w-4" /> Review and submit
          </Button>
        </CardContent>
      </Card>

      <Card className="gap-0 rounded-xl border-[#E1E8F0] bg-white py-0 shadow-[0_2px_8px_rgba(20,36,59,0.04)]">
        <CardContent className="flex gap-3 px-4 py-4">
          <Cloud
            className={cn(
              "mt-0.5 h-4 w-4 shrink-0",
              draftStatus === "unavailable"
                ? "text-[#BE3434]"
                : "text-[#0E817B]",
            )}
          />
          <div role="status" aria-live="polite">
            <p
              className={cn(
                "text-[11px] font-semibold",
                draftStatus === "unavailable"
                  ? "text-[#BE3434]"
                  : "text-[#20334D]",
              )}
            >
              {DRAFT_STATUS_LABEL[draftStatus]}
            </p>
            <p className="mt-1 text-[10px] leading-4 text-[#71808C]">
              Your answers are sent to the server only when you submit.
            </p>
          </div>
        </CardContent>
      </Card>
    </aside>
  );
}
