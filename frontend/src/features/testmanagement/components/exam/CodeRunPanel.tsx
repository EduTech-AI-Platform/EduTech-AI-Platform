import type {
  AttemptCodeCustomRunDTO,
  AttemptCodeRunDTO,
  AttemptCodeSampleRunDTO,
  AttemptCodingSampleDTO,
} from "@/features/testmanagement/types/attempt";
import {
  NO_OUTPUT,
  customVerdictLabel,
  elapsedLabel,
  isPassed,
  passedSamples,
  verdictLabel,
} from "@/features/testmanagement/utils/attemptCodeRun";
import { cn } from "@/shared/lib/utils";

const WRONG_ANSWER = "WRONG_ANSWER";
const COMPILE_ERROR = "COMPILE_ERROR";

function OutputBlock({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <div className="text-xs text-[#71808C]">{title}</div>
      <pre className="mt-1 max-h-48 overflow-auto rounded-md bg-white p-3 font-mono text-[13px] whitespace-pre-wrap text-[#14243B]">
        {text}
      </pre>
    </div>
  );
}

function RunHeading({
  title,
  label,
  passed,
  elapsedMillis,
}: {
  title: string;
  label: string;
  passed: boolean;
  elapsedMillis: number;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="font-semibold text-[#20334D]">{title}</span>
      <span
        className={cn(
          "font-semibold",
          passed ? "text-[#08796F]" : "text-[#BE3434]",
        )}
      >
        {label} · {elapsedLabel(elapsedMillis)}
      </span>
    </div>
  );
}

function SampleRunRow({
  run,
  sample,
}: {
  run: AttemptCodeSampleRunDTO;
  sample: AttemptCodingSampleDTO | undefined;
}) {
  return (
    <li className="space-y-3 rounded-lg border border-[#E0EAF7] bg-[#F7FAFE] p-4">
      <RunHeading
        title={"Example " + run.position}
        label={verdictLabel(run.verdict)}
        passed={isPassed(run.verdict)}
        elapsedMillis={run.elapsedMillis}
      />
      {run.verdict === WRONG_ANSWER && (
        <div className="grid gap-3 sm:grid-cols-2">
          <OutputBlock title="Expected" text={sample?.expectedOutput ?? ""} />
          <OutputBlock
            title="Your output"
            text={run.actualOutput ?? NO_OUTPUT}
          />
        </div>
      )}
      {run.errorMessage && (
        <OutputBlock title="Error" text={run.errorMessage} />
      )}
    </li>
  );
}

function CustomRunRow({ run }: { run: AttemptCodeCustomRunDTO }) {
  return (
    <li className="space-y-3 rounded-lg border border-[#E0EAF7] bg-[#F7FAFE] p-4">
      <RunHeading
        title="Your input"
        label={customVerdictLabel(run.verdict)}
        passed={isPassed(run.verdict)}
        elapsedMillis={run.elapsedMillis}
      />
      <OutputBlock title="Output" text={run.output || NO_OUTPUT} />
      {run.errorMessage && (
        <OutputBlock title="Error" text={run.errorMessage} />
      )}
    </li>
  );
}

interface CodeRunPanelProps {
  result: AttemptCodeRunDTO | null;
  samples: AttemptCodingSampleDTO[];
  running: boolean;
  error: string | null;
  stale: boolean;
}

export function CodeRunPanel({
  result,
  samples,
  running,
  error,
  stale,
}: CodeRunPanelProps) {
  return (
    <div className="space-y-3" aria-live="polite">
      {running && (
        <p role="status" className="text-sm text-[#536575]">
          Running your code...
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-md border border-[#F0C4C4] bg-[#FDF3F3] px-3 py-2 text-sm text-[#BE3434]"
        >
          {error}
        </p>
      )}
      {result && stale && !running && (
        <p className="text-xs text-[#B84A0A]">
          You changed your code after this run.
        </p>
      )}
      {result && result.state === COMPILE_ERROR && (
        <div className="rounded-lg border border-[#F0C4C4] bg-[#FDF3F3] p-4">
          <h4 className="text-sm font-semibold text-[#BE3434]">
            Your code did not compile
          </h4>
          <pre className="mt-2 max-h-48 overflow-auto font-mono text-[13px] whitespace-pre-wrap text-[#14243B]">
            {result.compilerMessage ?? NO_OUTPUT}
          </pre>
        </div>
      )}
      {result && result.state !== COMPILE_ERROR && (
        <div className="space-y-3">
          {result.samples.length > 0 && (
            <p className="text-sm font-semibold text-[#20334D]">
              Passed {passedSamples(result)} of {result.samples.length} examples
            </p>
          )}
          <ul className="space-y-3">
            {result.samples.map((run) => (
              <SampleRunRow
                key={run.position}
                run={run}
                sample={samples[run.position - 1]}
              />
            ))}
            {result.custom && <CustomRunRow run={result.custom} />}
          </ul>
        </div>
      )}
    </div>
  );
}
