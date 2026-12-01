import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { AttemptApi } from "@/features/testmanagement/api/attempt.api";
import { ExamScreen } from "@/features/testmanagement/components/exam/ExamScreen";
import type { SubmitNotice } from "@/features/testmanagement/components/exam/SubmitReviewDialog";
import { useForcedLightTheme } from "@/features/testmanagement/hooks/useForcedLightTheme";
import type {
  AttemptDTO,
  AttemptQuestionDTO,
} from "@/features/testmanagement/types/attempt";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import {
  answersToSend,
  pickOption,
  secondsLeft,
  startingAnswers,
  type PickedAnswers,
} from "@/features/testmanagement/utils/attempt.utils";
import {
  browserStorage,
  clearDraft,
  loadDraft,
  purgeOldDrafts,
  saveDraft,
  type DraftContent,
  type DraftStatus,
} from "@/features/testmanagement/utils/attemptDraft";
import {
  hasText,
  startingTexts,
  textAnswersToSend,
  type TextAnswers,
} from "@/features/testmanagement/utils/attemptText";
import {
  shouldRetrySubmit,
  submitRetryDelay,
} from "@/features/testmanagement/utils/attemptSubmit";
import { Button } from "@/shared/components/ui/button";

const TEXT_SAVE_DELAY_MS = 500;

function persist(attemptId: string, content: DraftContent): DraftStatus {
  return saveDraft(browserStorage(), attemptId, content)
    ? "saved"
    : "unavailable";
}

interface AttemptRunnerProps {
  assessmentId: string;
  api: AttemptApi;
  autoStart?: boolean;
  candidateName?: string;
  errorMessage?: (error: unknown, fallback: string) => string;
  onStarted?: (attempt: AttemptDTO) => void;
  onFinished?: (attempt: AttemptDTO) => void;
}

export default function AttemptRunner({
  assessmentId,
  api,
  autoStart = false,
  candidateName,
  errorMessage = getAssessmentErrorMessage,
  onStarted,
  onFinished,
}: AttemptRunnerProps) {
  useForcedLightTheme();
  const [attempt, setAttempt] = useState<AttemptDTO | null>(null);
  const [picked, setPicked] = useState<PickedAnswers>({});
  const [texts, setTexts] = useState<TextAnswers>({});
  const [flagged, setFlagged] = useState<ReadonlySet<string>>(new Set());
  const [draftStatus, setDraftStatus] = useState<DraftStatus>("idle");
  const [endsAt, setEndsAt] = useState(0);
  const [left, setLeft] = useState(0);
  const [finished, setFinished] = useState<AttemptDTO | null>(null);
  const timeUpHandled = useRef(false);
  const autoStarted = useRef(false);
  const saveTimer = useRef<number | null>(null);
  const latest = useRef<DraftContent>({ picked: {}, flagged: [], texts: {} });

  const cancelPendingSave = () => {
    if (saveTimer.current === null) return;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = null;
  };

  const start = useMutation({
    mutationFn: () => api.start(assessmentId),
    onSuccess: (data) => {
      const storage = browserStorage();
      if (data.status !== "IN_PROGRESS") {
        clearDraft(storage, data.id);
        setFinished(data);
        onFinished?.(data);
        return;
      }
      purgeOldDrafts(storage, data.id);
      const restored = loadDraft(storage, data);
      setAttempt(data);
      setPicked(restored?.picked ?? startingAnswers(data));
      setTexts(restored?.texts ?? startingTexts(data));
      setFlagged(new Set(restored?.flagged ?? []));
      setDraftStatus(
        storage === null ? "unavailable" : restored ? "saved" : "idle",
      );
      setEndsAt(Date.now() + data.remainingSeconds * 1000);
      setLeft(data.remainingSeconds);
      onStarted?.(data);
    },
  });

  const submit = useMutation({
    mutationFn: () => {
      const current = attempt as AttemptDTO;
      return api.submit(current.id, [
        ...answersToSend(current.questions, startingAnswers(current), picked),
        ...textAnswersToSend(current.questions, startingTexts(current), texts),
      ]);
    },
    retry: (failureCount, error) =>
      shouldRetrySubmit(failureCount, error, endsAt, Date.now()),
    retryDelay: submitRetryDelay,
    onSuccess: (data) => {
      cancelPendingSave();
      clearDraft(browserStorage(), data.id);
      setFinished(data);
      onFinished?.(data);
    },
  });

  const hasAnswers =
    Object.values(picked).some((ids) => ids.length > 0) ||
    Object.values(texts).some(hasText);

  useEffect(() => {
    if (autoStart && !autoStarted.current) {
      autoStarted.current = true;
      start.mutate();
    }
  }, [autoStart, start]);

  useEffect(() => {
    if (!attempt || finished) return;
    const timer = window.setInterval(
      () => setLeft(secondsLeft(endsAt, Date.now())),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [attempt, finished, endsAt]);

  useEffect(() => {
    if (attempt && !finished && left === 0 && !timeUpHandled.current) {
      timeUpHandled.current = true;
      submit.mutate();
    }
  }, [attempt, finished, left, submit]);

  useEffect(() => {
    latest.current = { picked, flagged: [...flagged], texts };
  });

  useEffect(() => {
    if (!attempt || finished) return;
    const flush = () => {
      if (saveTimer.current === null) return;
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
      setDraftStatus(persist(attempt.id, latest.current));
    };
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", flushWhenHidden);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", flushWhenHidden);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [attempt, finished]);

  useEffect(() => {
    if (!attempt || finished || draftStatus !== "unavailable" || !hasAnswers) {
      return;
    }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [attempt, finished, draftStatus, hasAnswers]);

  if (finished) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <div className="rounded-md border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-xl font-bold text-slate-900">Submitted</h1>
          <p className="mt-3 text-slate-600">
            Your answers have been recorded
            {finished.submittedAt
              ? " at " + new Date(finished.submittedAt).toLocaleString("en-GB")
              : ""}
            . Results will be shown once they are released.
          </p>
        </div>
      </main>
    );
  }

  if (!attempt) {
    const startError = start.isError && (
      <p role="alert" className="mt-4 text-sm text-red-600">
        {errorMessage(start.error, "Could not start the exam.")}
      </p>
    );

    if (autoStart) {
      return (
        <main className="mx-auto max-w-xl p-8">
          <div className="rounded-md border border-slate-200 bg-white p-8">
            {start.isError ? (
              <>
                <h1 className="text-xl font-bold text-slate-900">
                  We could not open your exam
                </h1>
                {startError}
                <Button className="mt-6" onClick={() => start.mutate()}>
                  Try again
                </Button>
              </>
            ) : (
              <p className="text-slate-600">Preparing your exam...</p>
            )}
          </div>
        </main>
      );
    }

    return (
      <main className="mx-auto max-w-xl p-8">
        <div className="rounded-md border border-slate-200 bg-white p-8">
          <h1 className="text-xl font-bold text-slate-900">Start the exam</h1>
          <p className="mt-3 text-slate-600">
            The timer starts as soon as you press the button below and keeps
            running if you leave the page.
          </p>
          {startError}
          <Button
            className="mt-6"
            disabled={start.isPending}
            onClick={() => start.mutate()}
          >
            {start.isPending ? "Preparing your exam..." : "Start exam"}
          </Button>
        </div>
      </main>
    );
  }

  const choose = (question: AttemptQuestionDTO, optionId: string) => {
    if (submit.isPending) return;
    const next = pickOption(question, picked, optionId);
    setPicked(next);
    setDraftStatus(
      persist(attempt.id, { picked: next, flagged: [...flagged], texts }),
    );
  };

  const toggleFlag = (questionId: string) => {
    const next = new Set(flagged);
    if (!next.delete(questionId)) next.add(questionId);
    setFlagged(next);
    setDraftStatus(persist(attempt.id, { picked, flagged: [...next], texts }));
  };

  const changeText = (question: AttemptQuestionDTO, value: string) => {
    if (submit.isPending) return;
    setTexts({ ...texts, [question.id]: value });
    cancelPendingSave();
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null;
      setDraftStatus(persist(attempt.id, latest.current));
    }, TEXT_SAVE_DELAY_MS);
  };

  const describeSubmit = (): SubmitNotice | null => {
    if (submit.isPaused) {
      return {
        tone: "info",
        text: "You are offline. Your answers will be sent when you reconnect.",
      };
    }
    if (submit.isPending && submit.failureCount > 0) {
      return {
        tone: "info",
        text: "Connection problem. Retrying to send your answers...",
      };
    }
    if (submit.isPending && left === 0) {
      return { tone: "info", text: "Time is up. Sending your answers..." };
    }
    if (submit.isError) {
      return {
        tone: "error",
        text:
          errorMessage(
            submit.error,
            "Could not submit your answers. Please try again.",
          ) +
          (draftStatus === "saved"
            ? " Your answers are still stored on this device."
            : ""),
      };
    }
    return null;
  };

  return (
    <ExamScreen
      title={attempt.assessmentTitle}
      candidateName={candidateName}
      questions={attempt.questions}
      picked={picked}
      texts={texts}
      flagged={flagged}
      secondsLeft={left}
      draftStatus={draftStatus}
      submitting={submit.isPending}
      locked={submit.isPending}
      submitPaused={submit.isPaused}
      submitNotice={describeSubmit()}
      onPick={choose}
      onText={changeText}
      onToggleFlag={toggleFlag}
      onSubmit={() => submit.mutate()}
    />
  );
}
