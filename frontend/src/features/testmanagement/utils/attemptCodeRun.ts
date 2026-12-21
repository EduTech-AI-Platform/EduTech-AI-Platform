import axios from "axios";
import type { AttemptCodeRunDTO } from "@/features/testmanagement/types/attempt";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";

export const MAX_CUSTOM_INPUT_CHARS = 5_000;

const PASSED = "PASSED";
const HTTP_SERVICE_UNAVAILABLE = 503;
const CLIENT_ERROR_FLOOR = 400;
const SERVER_ERROR_FLOOR = 500;

const RUNNER_UNAVAILABLE =
  "The code runner is busy or turned off. Try again in a moment.";
const RUN_FAILED =
  "Could not run your code. Check your connection and try again.";
const NOT_JUDGED = "Not judged";
const FINISHED = "Finished";
export const NO_OUTPUT = "(no output)";

const VERDICT_LABEL: Record<string, string> = {
  PASSED: "Passed",
  WRONG_ANSWER: "Wrong answer",
  TIME_LIMIT_EXCEEDED: "Time limit exceeded",
  MEMORY_LIMIT_EXCEEDED: "Memory limit exceeded",
  OUTPUT_LIMIT_EXCEEDED: "Output limit exceeded",
  RUNTIME_ERROR: "Runtime error",
};

export function verdictLabel(verdict: string): string {
  return VERDICT_LABEL[verdict] ?? NOT_JUDGED;
}

export function customVerdictLabel(verdict: string): string {
  return verdict === PASSED ? FINISHED : verdictLabel(verdict);
}

export function isPassed(verdict: string): boolean {
  return verdict === PASSED;
}

export function elapsedLabel(elapsedMillis: number): string {
  return elapsedMillis + " ms";
}

export function passedSamples(result: AttemptCodeRunDTO): number {
  return result.samples.filter((sample) => isPassed(sample.verdict)).length;
}

export function runFailureMessage(error: unknown): string {
  if (axios.isAxiosError(error) && error.response) {
    const { status } = error.response;
    if (status === HTTP_SERVICE_UNAVAILABLE) return RUNNER_UNAVAILABLE;
    if (status >= CLIENT_ERROR_FLOOR && status < SERVER_ERROR_FLOOR) {
      return getApiErrorMessage(error, RUN_FAILED);
    }
  }
  return RUN_FAILED;
}
