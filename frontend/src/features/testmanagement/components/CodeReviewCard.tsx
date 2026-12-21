import { CodeEditor } from "@/features/testmanagement/components/exam/CodeEditor";
import type {
  AttemptGradingItemDTO,
  CodeReviewDTO,
  CodeReviewTestDTO,
  CodeTestStatus,
} from "@/features/testmanagement/types/attemptGrading";
import {
  codeLanguageLabel,
  codeNotice,
  codeRunSummary,
  codeTestName,
  codeTestPointsLabel,
  codeTestStatusLabel,
} from "@/features/testmanagement/utils/attemptGrading.utils";
import { Badge } from "@/shared/components/ui/badge";
import { cn } from "@/shared/lib/utils";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";

const SUBMITTED_CODE_LABEL = "Submitted code";

const STATUS_STYLES: Record<CodeTestStatus, string> = {
  PASSED:
    "border-emerald-300 text-emerald-700 dark:border-emerald-700 dark:text-emerald-400",
  WRONG_ANSWER:
    "border-red-300 text-red-700 dark:border-red-800 dark:text-red-400",
  RUNTIME_ERROR:
    "border-red-300 text-red-700 dark:border-red-800 dark:text-red-400",
  TIME_LIMIT_EXCEEDED:
    "border-amber-300 text-amber-700 dark:border-amber-700 dark:text-amber-400",
  MEMORY_LIMIT_EXCEEDED:
    "border-amber-300 text-amber-700 dark:border-amber-700 dark:text-amber-400",
  OUTPUT_LIMIT_EXCEEDED:
    "border-amber-300 text-amber-700 dark:border-amber-700 dark:text-amber-400",
  UNKNOWN: "text-muted-foreground",
};

function TextBlock({ label, text }: { label: string; text: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md border bg-muted/30 p-3 font-mono text-xs">
        {text === "" ? "(empty)" : text}
      </pre>
    </div>
  );
}

function TestDetails({ test }: { test: CodeReviewTestDTO }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {test.input == null ? (
        <p className="text-sm text-muted-foreground sm:col-span-2">
          The test data is no longer available.
        </p>
      ) : (
        <>
          <TextBlock label="Input" text={test.input} />
          <TextBlock label="Expected output" text={test.expectedOutput ?? ""} />
        </>
      )}
      {test.actualOutput != null && (
        <TextBlock label="Candidate output" text={test.actualOutput} />
      )}
      {test.errorMessage != null && (
        <TextBlock label="Error output" text={test.errorMessage} />
      )}
    </div>
  );
}

function TestRow({ test, index }: { test: CodeReviewTestDTO; index: number }) {
  const [open, setOpen] = useState(false);
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <>
      <tr className="border-t">
        <td className="px-3 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((current) => !current)}
              className="flex items-center gap-1.5 text-left font-medium"
            >
              <Chevron className="size-4" aria-hidden="true" />
              {codeTestName(test, index)}
            </button>
            {test.kind === "HIDDEN" && (
              <Badge variant="outline">Hidden from the candidate</Badge>
            )}
          </div>
        </td>
        <td className="px-3 py-2">
          <Badge variant="outline" className={cn(STATUS_STYLES[test.verdict])}>
            {codeTestStatusLabel(test.verdict)}
          </Badge>
        </td>
        <td className="px-3 py-2 text-right tabular-nums">
          {codeTestPointsLabel(test)}
        </td>
        <td className="px-3 py-2 text-right tabular-nums">
          {test.elapsedMillis} ms
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={4} className="bg-muted/10 px-3 pb-4 pt-1">
            <TestDetails test={test} />
          </td>
        </tr>
      )}
    </>
  );
}

function TestTable({ review }: { review: CodeReviewDTO }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{codeRunSummary(review)}</p>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Test</th>
              <th className="px-3 py-2 font-medium">Result</th>
              <th className="px-3 py-2 text-right font-medium">Points</th>
              <th className="px-3 py-2 text-right font-medium">Time</th>
            </tr>
          </thead>
          <tbody>
            {review.tests.map((test, index) => (
              <TestRow key={test.testCaseId} test={test} index={index} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CompilerError({ message }: { message?: string | null }) {
  return (
    <div className="space-y-1 rounded-lg border border-red-300 bg-red-50 p-4 dark:border-red-800 dark:bg-red-950/30">
      <p className="text-sm font-medium text-red-700 dark:text-red-400">
        The code did not compile
      </p>
      {message && (
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-xs">
          {message}
        </pre>
      )}
    </div>
  );
}

export function CodeReviewCard({ item }: { item: AttemptGradingItemDTO }) {
  const code = item.answerText ?? "";
  const answered = code.trim().length > 0;
  const review = item.code;
  const notice = codeNotice(item);
  const language = codeLanguageLabel(review?.language);
  return (
    <div className="space-y-4">
      {answered && (
        <div className="space-y-2">
          {language && (
            <p className="text-xs text-muted-foreground">
              Language:{" "}
              <span className="font-medium text-foreground">{language}</span>
            </p>
          )}
          <CodeEditor
            value={code}
            onChange={() => undefined}
            readOnly
            compact
            ariaLabel={SUBMITTED_CODE_LABEL}
          />
        </div>
      )}
      {notice && (
        <p
          className={cn(
            "text-sm text-muted-foreground",
            !answered && "rounded-lg border border-dashed p-4",
          )}
        >
          {notice}
        </p>
      )}
      {review?.state === "COMPILE_ERROR" && (
        <CompilerError message={review.compilerMessage} />
      )}
      {review?.state === "COMPLETED" && review.tests.length > 0 && (
        <TestTable review={review} />
      )}
    </div>
  );
}
