import { AxiosError, type AxiosResponse } from "axios";
import { describe, expect, it } from "vitest";
import type { AttemptCodeRunDTO } from "@/features/testmanagement/types/attempt";
import {
  customVerdictLabel,
  elapsedLabel,
  isPassed,
  passedSamples,
  runFailureMessage,
  verdictLabel,
} from "@/features/testmanagement/utils/attemptCodeRun";

const RUNNER_UNAVAILABLE =
  "The code runner is busy or turned off. Try again in a moment.";
const RUN_FAILED =
  "Could not run your code. Check your connection and try again.";

function refusal(status: number, message?: string): AxiosError {
  const response = {
    status,
    statusText: "",
    headers: {},
    config: {},
    data: message ? { message } : {},
  } as AxiosResponse;
  return new AxiosError(
    "request failed",
    AxiosError.ERR_BAD_RESPONSE,
    undefined,
    undefined,
    response,
  );
}

describe("verdictLabel", () => {
  it("names every verdict the runner can give", () => {
    expect(verdictLabel("PASSED")).toBe("Passed");
    expect(verdictLabel("WRONG_ANSWER")).toBe("Wrong answer");
    expect(verdictLabel("TIME_LIMIT_EXCEEDED")).toBe("Time limit exceeded");
    expect(verdictLabel("MEMORY_LIMIT_EXCEEDED")).toBe("Memory limit exceeded");
    expect(verdictLabel("OUTPUT_LIMIT_EXCEEDED")).toBe("Output limit exceeded");
    expect(verdictLabel("RUNTIME_ERROR")).toBe("Runtime error");
  });

  it("does not pretend to know a verdict it has never seen", () => {
    expect(verdictLabel("UNKNOWN")).toBe("Not judged");
    expect(verdictLabel("SOMETHING_NEW")).toBe("Not judged");
  });

  it("calls a custom run that ended well Finished, not Passed", () => {
    expect(customVerdictLabel("PASSED")).toBe("Finished");
    expect(customVerdictLabel("RUNTIME_ERROR")).toBe("Runtime error");
    expect(customVerdictLabel("TIME_LIMIT_EXCEEDED")).toBe(
      "Time limit exceeded",
    );
  });
});

describe("run figures", () => {
  it("tells passed from failed and formats the time", () => {
    expect(isPassed("PASSED")).toBe(true);
    expect(isPassed("WRONG_ANSWER")).toBe(false);
    expect(elapsedLabel(120)).toBe("120 ms");
  });

  it("counts the examples that passed", () => {
    const result: AttemptCodeRunDTO = {
      state: "COMPLETED",
      samples: [
        { position: 1, verdict: "PASSED", elapsedMillis: 10 },
        { position: 2, verdict: "WRONG_ANSWER", elapsedMillis: 10 },
        { position: 3, verdict: "PASSED", elapsedMillis: 10 },
      ],
    };

    expect(passedSamples(result)).toBe(2);
  });
});

describe("runFailureMessage", () => {
  it("shows the server's own words for a refusal the candidate can act on", () => {
    expect(
      runFailureMessage(
        refusal(
          429,
          "You can run your code 10 times every 60 seconds. Try again in 12 seconds.",
        ),
      ),
    ).toBe(
      "You can run your code 10 times every 60 seconds. Try again in 12 seconds.",
    );
    expect(runFailureMessage(refusal(409, "Attempt time is over"))).toBe(
      "Attempt time is over",
    );
    expect(runFailureMessage(refusal(400, "code: must not be blank"))).toBe(
      "code: must not be blank",
    );
  });

  it("says the runner is busy or off when the service is unavailable", () => {
    expect(runFailureMessage(refusal(503))).toBe(RUNNER_UNAVAILABLE);
  });

  it("falls back to a plain message for a server error, a lost connection or anything else", () => {
    expect(runFailureMessage(refusal(500, "SQL exploded"))).toBe(RUN_FAILED);
    expect(
      runFailureMessage(
        new AxiosError("Network Error", AxiosError.ERR_NETWORK),
      ),
    ).toBe(RUN_FAILED);
    expect(runFailureMessage(new Error("boom"))).toBe(RUN_FAILED);
  });
});
