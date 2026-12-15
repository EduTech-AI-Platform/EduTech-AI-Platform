import { Flag } from "lucide-react";
import type { AttemptQuestionDTO } from "@/features/testmanagement/types/attempt";
import type { PickedAnswers } from "@/features/testmanagement/utils/attempt.utils";
import type { TextAnswers } from "@/features/testmanagement/utils/attemptText";
import {
  CODING_SECTION_TYPE,
  countAnswered,
  isAnswered,
  type ExamSection,
} from "@/features/testmanagement/utils/examSections";
import { cn } from "@/shared/lib/utils";

interface ExamSectionBarProps {
  sections: ExamSection[];
  questions: AttemptQuestionDTO[];
  picked: PickedAnswers;
  texts: TextAnswers;
  flagged: ReadonlySet<string>;
  currentIndex: number;
  activeSection: string | null;
  wide: boolean;
  onSection: (type: string) => void;
  onGoTo: (index: number) => void;
}

export function ExamSectionBar({
  sections,
  questions,
  picked,
  texts,
  flagged,
  currentIndex,
  activeSection,
  wide,
  onSection,
  onGoTo,
}: ExamSectionBarProps) {
  const codingActive = activeSection === CODING_SECTION_TYPE;
  const codingQuestions = questions.filter(
    (question) => question.type === CODING_SECTION_TYPE,
  );
  if (sections.length < 2 && !codingActive) return null;

  return (
    <div className="border-t border-[#E3E9F1]">
      <div
        className={cn(
          "mx-auto flex w-full flex-wrap items-center gap-x-6 gap-y-2 px-5 py-2 lg:px-7",
          !wide && "max-w-[1480px]",
        )}
      >
        {sections.length > 1 && (
          <nav
            aria-label="Exam sections"
            className="flex flex-wrap items-center gap-1.5"
          >
            {sections.map((section) => (
              <button
                key={section.type}
                type="button"
                aria-current={
                  activeSection === section.type ? "location" : undefined
                }
                onClick={() => onSection(section.type)}
                className={cn(
                  "flex h-8 items-center gap-2 rounded-md border px-3 text-xs font-semibold transition-colors",
                  activeSection === section.type
                    ? "border-[#0E817B] bg-[#E6F7F4] text-[#08796F]"
                    : "border-[#E1E8F0] bg-white text-[#52657D] hover:border-[#91ABC8]",
                )}
              >
                <span>{section.label}</span>
                <span className="text-[10px] font-medium opacity-75">
                  {countAnswered(section.questions, picked, texts)}/
                  {section.questions.length}
                </span>
              </button>
            ))}
          </nav>
        )}
        {codingActive && (
          <nav
            aria-label="Coding questions"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.1em] text-[#71808C]">
              Questions
            </span>
            {codingQuestions.map((question) => {
              const index = questions.findIndex(
                (item) => item.id === question.id,
              );
              const isCurrent = index === currentIndex;
              const done = isAnswered(question, picked, texts);
              const marked = flagged.has(question.id);
              return (
                <button
                  key={question.id}
                  type="button"
                  aria-label={
                    "Go to question " +
                    (index + 1) +
                    (done ? ", answered" : ", unanswered") +
                    (marked ? ", flagged for review" : "")
                  }
                  aria-current={isCurrent ? "step" : undefined}
                  onClick={() => onGoTo(index)}
                  className={cn(
                    "relative flex h-8 min-w-9 items-center justify-center rounded-md border px-2 text-xs font-semibold transition-colors",
                    isCurrent
                      ? "border-[#D95D12] bg-[#F37021] text-white"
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
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
}
