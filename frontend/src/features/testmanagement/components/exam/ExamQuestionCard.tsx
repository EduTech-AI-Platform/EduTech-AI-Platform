import { renderQuestionMediaText } from "@/features/testmanagement/components/renderQuestionMedia";
import { BookmarkCheck, Check, Flag } from "lucide-react";
import { CodingTask } from "@/features/testmanagement/components/exam/CodingTask";
import type { AttemptQuestionDTO } from "@/features/testmanagement/types/attempt";
import { isChoiceQuestion } from "@/features/testmanagement/utils/attempt.utils";
import { isCodeQuestion } from "@/features/testmanagement/utils/attemptCode";
import {
  charLimit,
  isTextQuestion,
  limitAnswerText,
  wordCount,
} from "@/features/testmanagement/utils/attemptText";
import { questionKind } from "@/features/testmanagement/utils/examSections";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";

export function renderQuestionContent(content: string) {
  const lines = content.split("\n");
  return lines.map((line, lineIndex) => {
    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    const quote = line.match(/^>\s+(.*)$/);
    const unordered = line.match(/^\s*[-*+]\s+(.*)$/);
    const ordered = line.match(/^\s*\d+\.\s+(.*)$/);
    const text =
      heading?.[2] ?? quote?.[1] ?? unordered?.[1] ?? ordered?.[1] ?? line;
    const inline = text
      .split(
        /(!\[[^\]]*\]\(https?:\/\/[^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*|__[^_]+__|`[^`]+`|\[[^\]]+\]\((?:https?:\/\/|mailto:)[^)]+\))/g,
      )
      .map((part, partIndex) => {
        if (part.startsWith("**") && part.endsWith("**"))
          return <strong key={partIndex}>{part.slice(2, -2)}</strong>;
        if (part.startsWith("*") && part.endsWith("*"))
          return <em key={partIndex}>{part.slice(1, -1)}</em>;
        if (part.startsWith("__") && part.endsWith("__"))
          return <u key={partIndex}>{part.slice(2, -2)}</u>;
        if (part.startsWith("`") && part.endsWith("`"))
          return <code key={partIndex}>{part.slice(1, -1)}</code>;
        const image = part.match(/^!\[([^\]]*)\]\((https?:\/\/[^)]+)\)$/);
        if (image)
          return (
            <img
              key={partIndex}
              src={image[2]}
              alt={image[1]}
              className="my-2 max-h-72 max-w-full rounded"
            />
          );
        const link = part.match(
          /^\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^)]+)\)$/,
        );
        if (link)
          return (
            <a
              key={partIndex}
              href={link[2]}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              {link[1]}
            </a>
          );
        return <span key={partIndex}>{renderQuestionMediaText(part)}</span>;
      });
    const contentNode = heading ? (
      <strong className={heading[1].length === 1 ? "text-lg" : "font-semibold"}>
        {inline}
      </strong>
    ) : quote ? (
      <span className="border-l-2 border-current pl-3 italic">{inline}</span>
    ) : unordered || ordered ? (
      <span className="inline-flex gap-2">
        <span>{ordered ? `${line.match(/^\s*(\d+)\./)?.[1]}.` : "•"}</span>
        <span>{inline}</span>
      </span>
    ) : (
      inline
    );
    return (
      <span key={lineIndex}>
        {contentNode}
        {lineIndex < lines.length - 1 && <br />}
      </span>
    );
  });
}

function ChoiceOptions({
  question,
  picked,
  locked,
  onPick,
}: {
  question: AttemptQuestionDTO;
  picked: string[];
  locked: boolean;
  onPick: (optionId: string) => void;
}) {
  const options = question.options ?? [];
  const multiple = question.quizType === "MULTIPLE_CHOICE";
  if (!options.length) {
    return (
      <p className="rounded-lg border border-dashed border-[#CBD5D7] p-5 text-sm text-[#71808C]">
        This question has no answer options.
      </p>
    );
  }
  return (
    <div
      role={multiple ? "group" : "radiogroup"}
      aria-label={multiple ? "Select answers" : "Select an answer"}
      className="space-y-2.5"
    >
      {options.map((option, index) => {
        const letter = String.fromCharCode(65 + index);
        const selected = picked.includes(option.id);
        return (
          <label
            key={option.id}
            className={cn(
              "flex min-h-[54px] cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition-colors hover:border-[#F37021]/60 focus-within:ring-2 focus-within:ring-[#F37021]/20",
              locked && "cursor-not-allowed opacity-70",
              selected
                ? "border-[#F37021] bg-[#FFF7F1]"
                : "border-[#D8E1E2] bg-[#F5F8FC] hover:bg-white",
            )}
          >
            <input
              type={multiple ? "checkbox" : "radio"}
              name={"question-" + question.id}
              value={option.id}
              checked={selected}
              disabled={locked}
              onChange={() => onPick(option.id)}
              aria-label={"Answer " + letter + ": " + option.content}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                selected
                  ? "border-[#F37021] bg-[#F37021] text-white"
                  : "border-[#D8E1E2] bg-white text-[#536575]",
              )}
            >
              {letter}
            </span>
            <span className="min-w-0 flex-1 text-sm leading-6 text-[#14243B]">
              {renderQuestionMediaText(option.content)}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border",
                selected
                  ? "border-[#F37021] bg-[#F37021] text-white"
                  : "border-[#BBC8C9] bg-white",
              )}
            >
              {selected && <Check className="h-3 w-3" strokeWidth={3} />}
            </span>
          </label>
        );
      })}
    </div>
  );
}

function TextAnswer({
  question,
  text,
  locked,
  onChange,
}: {
  question: AttemptQuestionDTO;
  text: string;
  locked: boolean;
  onChange: (value: string) => void;
}) {
  const limit = charLimit(question);
  if (question.type === "ESSAY") {
    const words = wordCount(text);
    const overMaximum =
      Boolean(question.maxWords) && words > (question.maxWords ?? 0);
    return (
      <div>
        <textarea
          value={text}
          maxLength={limit}
          readOnly={locked}
          onChange={(event) =>
            onChange(limitAnswerText(question, event.target.value))
          }
          placeholder="Enter your answer..."
          aria-label="Essay answer"
          className="min-h-64 w-full resize-y rounded-lg border border-[#D8E1E2] bg-white p-5 text-[15px] leading-7 text-[#14243B] outline-none transition-colors placeholder:text-[#89959F] focus:border-[#0E817B] focus:ring-2 focus:ring-[#0E817B]/15"
        />
        <div className="mt-3 flex justify-between gap-4 text-xs text-[#71808C]">
          <span>
            {question.minWords
              ? "Minimum " + question.minWords + " words"
              : "Essay response"}
            {question.maxWords
              ? " · Maximum " + question.maxWords + " words"
              : ""}
          </span>
          <span className={cn(overMaximum && "font-semibold text-[#BE3434]")}>
            {question.maxWords
              ? words + " / " + question.maxWords + " words"
              : words + " words"}
          </span>
        </div>
      </div>
    );
  }
  return (
    <div>
      <input
        type="text"
        value={text}
        maxLength={limit}
        readOnly={locked}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Type your answer..."
        aria-label="Short answer"
        className="h-12 w-full rounded-lg border border-[#D8E1E2] bg-white px-4 text-[15px] text-[#14243B] outline-none transition-colors placeholder:text-[#89959F] focus:border-[#0E817B] focus:ring-2 focus:ring-[#0E817B]/15"
      />
      <div className="mt-2 text-right text-xs text-[#71808C]">
        {text.length} / {limit}
      </div>
    </div>
  );
}

interface QuestionHeaderProps {
  number: number;
  total: number;
  question: AttemptQuestionDTO;
  flagged: boolean;
  onToggleFlag: () => void;
}

export function QuestionHeader({
  number,
  total,
  question,
  flagged,
  onToggleFlag,
}: QuestionHeaderProps) {
  return (
    <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-[#E8EDF3] px-6 py-4 sm:px-7">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="text-[10px] font-bold tracking-[0.12em] text-[#4A5E76]">
          QUESTION {String(number).padStart(2, "0")} / {total}
        </span>
        <span className="rounded-full bg-[#E6F7F4] px-2.5 py-1 text-[10px] font-semibold text-[#08796F]">
          {questionKind(question)}
        </span>
        <span className="hidden rounded-md bg-[#EFF5FF] px-2.5 py-1.5 text-[10px] font-semibold text-[#425B7A] sm:inline-flex">
          Points: {question.points}
        </span>
      </div>
      <Button
        type="button"
        variant={flagged ? "secondary" : "outline"}
        size="sm"
        aria-pressed={flagged}
        onClick={onToggleFlag}
        className={cn(
          "h-8 shrink-0 gap-1.5 border-[#D8E1E2] px-2.5 text-[11px]",
          flagged &&
            "border-[#F6C9AE] bg-[#FFF2E9] text-[#B84A0A] hover:bg-[#FFE9DA]",
        )}
      >
        {flagged ? (
          <BookmarkCheck className="h-3.5 w-3.5" />
        ) : (
          <Flag className="h-3.5 w-3.5" />
        )}
        <span className="hidden sm:inline">
          {flagged ? "Flagged" : "Flag for review"}
        </span>
      </Button>
    </CardHeader>
  );
}

interface ExamQuestionCardProps {
  number: number;
  total: number;
  question: AttemptQuestionDTO;
  picked: string[];
  text: string;
  flagged: boolean;
  current: boolean;
  locked: boolean;
  onPick: (optionId: string) => void;
  onTextChange: (value: string) => void;
  onToggleFlag: () => void;
}

export function ExamQuestionCard({
  number,
  total,
  question,
  picked,
  text,
  flagged,
  current,
  locked,
  onPick,
  onTextChange,
  onToggleFlag,
}: ExamQuestionCardProps) {
  const choice = isChoiceQuestion(question);
  const multiple = question.quizType === "MULTIPLE_CHOICE";
  return (
    <Card
      className="scroll-mt-24 gap-0 overflow-hidden rounded-xl border-[#E1E8F0] bg-white py-0 shadow-[0_2px_8px_rgba(20,36,59,0.04)]"
      aria-current={current ? "step" : undefined}
    >
      <QuestionHeader
        number={number}
        total={total}
        question={question}
        flagged={flagged}
        onToggleFlag={onToggleFlag}
      />
      <CardContent className="space-y-5 px-6 py-5 sm:px-7 sm:py-6">
        {choice && (
          <div className="text-right text-[10px] text-[#8492A3]">
            Select {multiple ? "one or more" : "one"} answer
            {multiple ? "s" : ""}
          </div>
        )}
        <div className="rounded-lg border border-[#E0EAF7] bg-[#EEF4FD] px-5 py-4 sm:px-6 sm:py-5">
          <div
            className={cn(
              "whitespace-pre-wrap text-[15px] leading-7 text-[#20334D]",
              question.content.includes("\n") &&
                "font-mono text-[13px] leading-6",
            )}
          >
            {renderQuestionContent(question.content)}
          </div>
        </div>
        {choice ? (
          <ChoiceOptions
            question={question}
            picked={picked}
            locked={locked}
            onPick={onPick}
          />
        ) : isTextQuestion(question) ? (
          <TextAnswer
            question={question}
            text={text}
            locked={locked}
            onChange={onTextChange}
          />
        ) : isCodeQuestion(question) ? (
          <CodingTask
            question={question}
            code={text}
            locked={locked}
            onChange={onTextChange}
          />
        ) : (
          <p className="rounded-lg border border-dashed border-[#CBD5D7] p-5 text-sm text-[#71808C]">
            This kind of question cannot be answered online yet. It does not
            count towards your progress.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
