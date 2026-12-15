import { AlertTriangle, Ban } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { enterExamFullscreen } from "@/features/testmanagement/utils/examFullscreen";

export interface ScreenExitEvent {
  actionId: string;
  occurredAt: string;
  reason: "TAB_SWITCH" | "FULLSCREEN_EXIT";
}

interface ScreenExitWarningProps {
  enabled?: boolean;
  requireFullscreen?: boolean;
  pauseNoticeVisible?: boolean;
  onPauseNoticeDismissed?: () => void;
  simulatedScreenExit?: number;
  onScreenExit?: (
    event: ScreenExitEvent,
  ) => Promise<boolean | void>;
}

interface ScreenExitNotice {
  id: number;
  actionId: string;
}

interface FullscreenPrompt {
  busy: boolean;
  error: string | null;
}

function createActionId() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

export function ScreenExitWarning({
  // Exam Config owns fullscreen and departure warnings; keep only Monitoring pause notices active.
  enabled = false,
  requireFullscreen = false,
  pauseNoticeVisible = false,
  onPauseNoticeDismissed,
  simulatedScreenExit = 0,
  onScreenExit,
}: ScreenExitWarningProps) {
  const [notice, setNotice] = useState<ScreenExitNotice | null>(null);
  const [fullscreenRequired, setFullscreenRequired] = useState(
    () => enabled && requireFullscreen && typeof document !== "undefined" && !document.fullscreenElement,
  );
  const [fullscreenPrompt, setFullscreenPrompt] = useState<FullscreenPrompt>({ busy: false, error: null });
  const noticeId = useRef(0);
  const fullscreenButtonRef = useRef<HTMLButtonElement>(null);
  const previousSimulatedScreenExit = useRef(simulatedScreenExit);
  const pauseNoticeDismissedRef = useRef(onPauseNoticeDismissed);

  useEffect(() => {
    pauseNoticeDismissedRef.current = onPauseNoticeDismissed;
  }, [onPauseNoticeDismissed]);

  const showRegularNotice = useCallback((actionId: string = createActionId()) => {
    noticeId.current += 1;
    setNotice({ id: noticeId.current, actionId });
  }, []);

  const processScreenExit = useCallback((event: ScreenExitEvent) => {
    if (onScreenExit) {
      void onScreenExit(event)
        .then((wasPaused) => {
          if (!wasPaused) showRegularNotice(event.actionId);
        })
        .catch(() => showRegularNotice(event.actionId));
    } else {
      showRegularNotice(event.actionId);
    }
  }, [onScreenExit, showRegularNotice]);

  useEffect(() => {
    if (!enabled || pauseNoticeVisible) return;
    let leftExamScreen = false;
    let actionId: string | null = null;
    let occurredAt: string | null = null;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        if (leftExamScreen) return;
        leftExamScreen = true;
        actionId = createActionId();
        occurredAt = new Date().toISOString();
        return;
      }

      if (!leftExamScreen) return;
      leftExamScreen = false;
      const returnedActionId = actionId ?? createActionId();
      const eventOccurredAt = occurredAt ?? new Date().toISOString();
      actionId = null;
      occurredAt = null;
      processScreenExit({
        actionId: returnedActionId,
        occurredAt: eventOccurredAt,
        reason: "TAB_SWITCH",
      });
    };

    let wasFullscreen = Boolean(document.fullscreenElement);
    const handleFullscreenChange = () => {
      const isFullscreen = Boolean(document.fullscreenElement);
      if (wasFullscreen && !isFullscreen) {
        setFullscreenRequired(requireFullscreen);
        setFullscreenPrompt({ busy: false, error: null });
        if (requireFullscreen && document.visibilityState !== "hidden") {
          processScreenExit({
            actionId: createActionId(),
            occurredAt: new Date().toISOString(),
            reason: "FULLSCREEN_EXIT",
          });
        }
      } else if (!wasFullscreen && isFullscreen) {
        setFullscreenRequired(false);
        setFullscreenPrompt({ busy: false, error: null });
      }
      wasFullscreen = isFullscreen;
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    if (requireFullscreen) document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, [enabled, pauseNoticeVisible, processScreenExit, requireFullscreen]);

  useEffect(() => {
    if (simulatedScreenExit === previousSimulatedScreenExit.current) return;
    previousSimulatedScreenExit.current = simulatedScreenExit;
    if (!enabled || pauseNoticeVisible) return;
    processScreenExit({ actionId: createActionId(), occurredAt: new Date().toISOString(), reason: "TAB_SWITCH" });
  }, [enabled, pauseNoticeVisible, processScreenExit, simulatedScreenExit]);

  const returnToFullscreen = async () => {
    setFullscreenPrompt({ busy: true, error: null });
    try {
      await enterExamFullscreen();
      setFullscreenRequired(false);
      setFullscreenPrompt({ busy: false, error: null });
    } catch (error) {
      setFullscreenPrompt({
        busy: false,
        error: error instanceof Error ? error.message : "Could not enter full-screen mode. Please try again.",
      });
    }
  };

  useEffect(() => {
    if (!fullscreenRequired) return;
    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLElement) activeElement.blur();
    fullscreenButtonRef.current?.focus();
  }, [fullscreenRequired]);

  useEffect(() => {
    if (!notice && !pauseNoticeVisible) return;
    const currentNoticeId = notice?.id;
    const timeout = pauseNoticeVisible
      ? window.setTimeout(() => pauseNoticeDismissedRef.current?.(), 5000)
      : currentNoticeId !== undefined
        ? window.setTimeout(() => {
            setNotice((current) =>
              current?.id === currentNoticeId ? null : current,
            );
            }, 3000)
        : null;

    return () => {
      if (timeout !== null) window.clearTimeout(timeout);
    };
  }, [notice, pauseNoticeVisible]);

  useEffect(() => {
    if (!notice && !pauseNoticeVisible && !fullscreenRequired) return;
    const blockExamInput = (event: KeyboardEvent) => {
      const target = event.target;
      const key = event.key.toLowerCase();
      const isFullscreenPromptTarget = target instanceof Element && target.closest("[data-fullscreen-prompt]");
      if (fullscreenRequired && !notice && !pauseNoticeVisible && isFullscreenPromptTarget) {
        event.stopImmediatePropagation();
        return;
      }
      const usesClipboardModifier = event.ctrlKey || event.metaKey;
      const isClipboardShortcut = (usesClipboardModifier && (key === "c" || key === "v"))
        || (key === "insert" && (event.ctrlKey || event.shiftKey));
      if (!pauseNoticeVisible && !isFullscreenPromptTarget && isClipboardShortcut) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("keydown", blockExamInput, true);
    return () => window.removeEventListener("keydown", blockExamInput, true);
  }, [fullscreenRequired, notice, pauseNoticeVisible]);

  if (pauseNoticeVisible) {
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[5px]"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="exam-paused-title"
      >
        <section className="max-h-[calc(100dvh-2rem)] w-full max-w-[836px] overflow-y-auto rounded-[24px] bg-gradient-to-br from-[#d9233c] via-[#cc1d35] to-[#bd1832] px-6 py-9 text-center text-white shadow-[0_28px_90px_rgba(91,10,26,0.42)] sm:px-12 sm:py-12">
          <div className="mx-auto flex size-28 items-center justify-center rounded-full border border-white/20 bg-white/10 shadow-inner shadow-white/10 sm:size-[142px]">
            <Ban className="size-16 stroke-[2.5] sm:size-[82px]" aria-hidden="true" />
          </div>
          <h2 id="exam-paused-title" className="mt-5 text-3xl font-extrabold leading-tight sm:mt-6 sm:text-5xl">
            Exam paused
          </h2>
          <p className="mx-auto mt-7 w-fit rounded-md bg-white/20 px-5 py-3 text-sm font-semibold tracking-wide text-white/95 sm:mt-9 sm:text-lg">
            PAUSED · Awaiting Teacher
          </p>
        </section>
      </div>
    );
  }

  const warningDialog = enabled && notice ? (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[5px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="screen-exit-title"
    >
      <section className="max-h-[calc(100dvh-2rem)] w-full max-w-[836px] overflow-y-auto rounded-[24px] bg-gradient-to-br from-[#d9233c] via-[#cc1d35] to-[#bd1832] px-6 py-9 text-center text-white shadow-[0_28px_90px_rgba(91,10,26,0.42)] sm:px-12 sm:py-12">
        <div className="mx-auto flex size-28 items-center justify-center rounded-full border border-white/20 bg-white/10 shadow-inner shadow-white/10 sm:size-[142px]">
          <AlertTriangle
            className="size-16 stroke-[2.5] sm:size-[82px]"
            aria-hidden="true"
          />
        </div>
        <p className="mt-5 text-sm font-bold tracking-[0.24em] text-white/85 sm:mt-6 sm:text-xl">
          WARNING
        </p>
        <h2
          id="screen-exit-title"
          className="mt-3 text-3xl font-extrabold leading-tight sm:text-5xl"
        >
          You left the exam
        </h2>
      </section>
    </div>
  ) : null;

  if (enabled && fullscreenRequired && requireFullscreen) {
    return (
      <>
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="fullscreen-required-title"
        >
          <section data-fullscreen-prompt className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl sm:p-8">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-red-100 text-red-700">
              <AlertTriangle className="size-7" aria-hidden="true" />
            </div>
            <h2 id="fullscreen-required-title" className="mt-4 text-xl font-bold text-slate-900">
              Full-screen mode required
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Return to full-screen mode to continue your exam. Your exam is locked until you do.
            </p>
            {fullscreenPrompt.error && (
              <p className="mt-3 text-sm text-red-700" role="alert">{fullscreenPrompt.error}</p>
            )}
            <button
              ref={fullscreenButtonRef}
              type="button"
              onClick={() => void returnToFullscreen()}
              disabled={fullscreenPrompt.busy}
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#18365D] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#102A4B] disabled:cursor-wait disabled:opacity-60"
            >
              {fullscreenPrompt.busy ? "Entering full screen…" : "Return to full screen"}
            </button>
          </section>
        </div>
        {warningDialog}
      </>
    );
  }

  return warningDialog;
}
