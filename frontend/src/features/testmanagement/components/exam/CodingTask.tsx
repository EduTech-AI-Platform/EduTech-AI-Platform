import { Play } from "lucide-react";
import { useState } from "react";
import { CodeEditor } from "@/features/testmanagement/components/exam/CodeEditor";
import { CodeRunPanel } from "@/features/testmanagement/components/exam/CodeRunPanel";
import { useCodeRunner } from "@/features/testmanagement/components/exam/CodeRunContext";
import type {
  AttemptCodeRunDTO,
  AttemptCodingDTO,
  AttemptQuestionDTO,
} from "@/features/testmanagement/types/attempt";
import {
  MAX_CODE_CHARS,
  codeTemplate,
  languageLabel,
  limitsLabel,
} from "@/features/testmanagement/utils/attemptCode";
import {
  MAX_CUSTOM_INPUT_CHARS,
  runFailureMessage,
} from "@/features/testmanagement/utils/attemptCodeRun";
import { codeLimitNotice } from "@/features/testmanagement/utils/codeLimit";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

function TaskText({ title, text }: { title: string; text?: string | null }) {
  if (!text?.trim()) return null;
  return (
    <div>
      <h4 className="text-[11px] font-bold tracking-[0.1em] text-[#4A5E76] uppercase">
        {title}
      </h4>
      <p className="mt-1.5 text-sm leading-6 whitespace-pre-wrap text-[#20334D]">
        {text}
      </p>
    </div>
  );
}

function Samples({ samples }: { samples: AttemptCodingDTO["samples"] }) {
  if (samples.length === 0) return null;
  return (
    <div className="space-y-3">
      {samples.map((sample, index) => (
        <div
          key={index}
          className="rounded-lg border border-[#E0EAF7] bg-[#F7FAFE] p-4"
        >
          <h4 className="text-[11px] font-bold tracking-[0.1em] text-[#4A5E76] uppercase">
            Example {index + 1}
          </h4>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div>
              <div className="text-xs text-[#71808C]">Input</div>
              <pre className="mt-1 overflow-x-auto rounded-md bg-white p-3 font-mono text-[13px] text-[#14243B]">
                {sample.input}
              </pre>
            </div>
            <div>
              <div className="text-xs text-[#71808C]">Output</div>
              <pre className="mt-1 overflow-x-auto rounded-md bg-white p-3 font-mono text-[13px] text-[#14243B]">
                {sample.expectedOutput}
              </pre>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function CodingBrief({ coding }: { coding: AttemptCodingDTO }) {
  return (
    <div className="space-y-5">
      <TaskText title="Input" text={coding.inputDescription} />
      <TaskText title="Output" text={coding.outputDescription} />
      <TaskText title="Constraints" text={coding.constraints} />
      <Samples samples={coding.samples} />
    </div>
  );
}

interface CodingTaskProps {
  question: AttemptQuestionDTO;
  code: string;
  locked: boolean;
  onChange: (value: string) => void;
  showBrief?: boolean;
}

export function CodingTask({
  question,
  code,
  locked,
  onChange,
  showBrief = true,
}: CodingTaskProps) {
  const runCode = useCodeRunner();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<AttemptCodeRunDTO | null>(null);
  const [ranCode, setRanCode] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [customInput, setCustomInput] = useState("");
  const [capNotice, setCapNotice] = useState(false);
  const coding = question.coding;
  const template = codeTemplate(question);
  if (!coding || !template) {
    return (
      <p className="rounded-lg border border-dashed border-[#CBD5D7] p-5 text-sm text-[#71808C]">
        This coding question has no language available yet, so it cannot be
        answered online.
      </p>
    );
  }
  const overLimit = code.length > MAX_CODE_CHARS;
  const canRun =
    runCode !== null &&
    !locked &&
    !running &&
    !overLimit &&
    code.trim().length > 0;
  const customInputId = "custom-input-" + question.id;

  const run = async () => {
    if (!runCode || !canRun) return;
    setRunning(true);
    setFailure(null);
    try {
      const answer = await runCode(question.id, {
        language: template.language,
        code,
        customInput: customOpen ? customInput : null,
      });
      setResult(answer);
      setRanCode(code);
    } catch (error) {
      setFailure(runFailureMessage(error));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-5">
      {showBrief && <CodingBrief coding={coding} />}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#71808C]">
          <span>
            Language:{" "}
            <strong className="text-[#14243B]">
              {languageLabel(template.language)}
            </strong>
          </span>
          <span>{limitsLabel(coding)}</span>
        </div>
        <CodeEditor
          value={code}
          onChange={(next) => {
            setCapNotice(false);
            onChange(next);
          }}
          readOnly={locked}
          ariaLabel="Code answer"
          maxLength={MAX_CODE_CHARS}
          onRejected={() => setCapNotice(true)}
        />
        <div
          className={cn(
            "mt-2 text-right text-xs text-[#71808C]",
            overLimit && "font-semibold text-[#BE3434]",
          )}
        >
          {code.length} / {MAX_CODE_CHARS}
        </div>
        {capNotice && (
          <p role="alert" className="mt-1 text-right text-xs text-[#BE3434]">
            {codeLimitNotice(MAX_CODE_CHARS)}
          </p>
        )}
        {runCode && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-4">
              <Button
                type="button"
                disabled={!canRun}
                onClick={() => void run()}
                className="bg-[#F37021] text-white hover:bg-[#D95D12]"
              >
                <Play />
                {running ? "Running..." : "Run"}
              </Button>
              <label className="flex items-center gap-2 text-sm text-[#34465D]">
                <input
                  type="checkbox"
                  checked={customOpen}
                  onChange={(event) => setCustomOpen(event.target.checked)}
                  className="h-4 w-4 accent-[#F37021]"
                />
                Test with my own input
              </label>
            </div>
            {customOpen && (
              <div>
                <label
                  htmlFor={customInputId}
                  className="text-xs text-[#71808C]"
                >
                  Custom input
                </label>
                <textarea
                  id={customInputId}
                  value={customInput}
                  maxLength={MAX_CUSTOM_INPUT_CHARS}
                  rows={3}
                  onChange={(event) => setCustomInput(event.target.value)}
                  className="mt-1 w-full rounded-md border border-[#CFD9E5] bg-white p-3 font-mono text-[13px] text-[#14243B]"
                />
              </div>
            )}
            <CodeRunPanel
              result={result}
              samples={coding.samples}
              running={running}
              error={failure}
              stale={result !== null && ranCode !== code}
            />
          </div>
        )}
      </div>
    </div>
  );
}
