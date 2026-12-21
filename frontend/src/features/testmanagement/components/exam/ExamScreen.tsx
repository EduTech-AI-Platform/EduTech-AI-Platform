import { CheckCircle2, Clock3, Keyboard } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CodingWorkspace } from "@/features/testmanagement/components/exam/CodingWorkspace";
import { ExamHeader } from "@/features/testmanagement/components/exam/ExamHeader";
import { ExamQuestionCard } from "@/features/testmanagement/components/exam/ExamQuestionCard";
import { ExamSectionBar } from "@/features/testmanagement/components/exam/ExamSectionBar";
import { ExamSidebar } from "@/features/testmanagement/components/exam/ExamSidebar";
import {
  FaceFocusMonitor,
  type FaceFocusViolationEvent,
} from "@/features/testmanagement/components/exam/FaceFocusMonitor";
import {
  FaceVerificationMonitor,
  type FaceMismatchViolationEvent,
} from "@/features/testmanagement/components/exam/FaceVerification";
import { ScreenExitWarning } from "@/features/testmanagement/components/exam/ScreenExitWarning";
import type { ScreenExitEvent } from "@/features/testmanagement/components/exam/ScreenExitWarning";
import {
  CopyPasteViolationGuard,
  type CopyPasteViolation,
} from "@/features/testmanagement/components/exam/CopyPasteViolationGuard";
import {
  SubmitNoticeText,
  SubmitReviewDialog,
  type SubmitNotice,
} from "@/features/testmanagement/components/exam/SubmitReviewDialog";
import type { AttemptQuestionDTO } from "@/features/testmanagement/types/attempt";
import {
  isChoiceQuestion,
  type PickedAnswers,
} from "@/features/testmanagement/utils/attempt.utils";
import type { DraftStatus } from "@/features/testmanagement/utils/attemptDraft";
import type { TextAnswers } from "@/features/testmanagement/utils/attemptText";
import type { FaceReferenceDTO } from "@/features/testmanagement/types/attempt";
import type { FaceFocusAnomalyType } from "@/features/testmanagement/types/monitoring_config";
import { cn } from "@/shared/lib/utils";
import {
  CODING_SECTION_TYPE,
  essayShortfalls,
  examProgress,
  groupIntoSections,
} from "@/features/testmanagement/utils/examSections";

interface ExamScreenProps {
  title: string;
  requireFullscreen?: boolean;
  candidateName?: string;
  questions: AttemptQuestionDTO[];
  picked: PickedAnswers;
  texts: TextAnswers;
  flagged: ReadonlySet<string>;
  secondsLeft: number;
  draftStatus: DraftStatus;
  submitting: boolean;
  locked: boolean;
  monitoringPaused?: boolean;
  onPauseNoticeDismissed: () => void;
  submitPaused: boolean;
  submitNotice: SubmitNotice | null;
  onPick: (question: AttemptQuestionDTO, optionId: string) => void;
  onText: (question: AttemptQuestionDTO, value: string) => void;
  onToggleFlag: (questionId: string) => void;
  onSubmit: () => void;
  onScreenExit?: (
    event: ScreenExitEvent,
  ) => Promise<boolean | void>;
  copyPasteProtectionEnabled?: boolean;
  onCopyPasteViolation?: (event: CopyPasteViolation) => Promise<void>;
  faceFocusAnomalies?: FaceFocusAnomalyType[];
  onFaceFocusViolation?: (event: FaceFocusViolationEvent) => Promise<void>;
  cameraStream?: MediaStream | null;
  faceVerificationReference?: FaceReferenceDTO | null;
  faceVerificationIntervalSeconds?: number;
  faceMissingAnomalyEnabled?: boolean;
  onFaceMismatch?: (event: FaceMismatchViolationEvent) => Promise<void>;
}

const TEXT_INPUT_TYPES = new Set(["radio", "checkbox"]);

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    ? "auto"
    : "smooth";
}

export function ExamScreen({
  title,
  requireFullscreen = false,
  candidateName,
  questions,
  picked,
  texts,
  flagged,
  secondsLeft,
  draftStatus,
  submitting,
  locked,
  monitoringPaused = false,
  onPauseNoticeDismissed,
  submitPaused,
  submitNotice,
  onPick,
  onText,
  onToggleFlag,
  onSubmit,
  onScreenExit,
  copyPasteProtectionEnabled = false,
  onCopyPasteViolation,
  faceFocusAnomalies = [],
  onFaceFocusViolation,
  cameraStream = null,
  faceVerificationReference = null,
  faceVerificationIntervalSeconds = 5,
  faceMissingAnomalyEnabled = false,
  onFaceMismatch,
}: ExamScreenProps) {
  const sections = useMemo(() => groupIntoSections(questions), [questions]);
  const ordered = useMemo(
    () => sections.flatMap((section) => section.questions),
    [sections],
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [activeSection, setActiveSection] = useState<string | null>(
    sections[0]?.type ?? null,
  );
  const [reviewOpen, setReviewOpen] = useState(false);
  const questionElements = useRef(new Map<string, HTMLElement>());

  const progress = examProgress(ordered, picked, texts);
  const shortfalls = essayShortfalls(ordered, texts);
  const current = ordered[currentIndex];
  const timeUp = secondsLeft <= 0;
  const codingActive = activeSection === CODING_SECTION_TYPE;

  const goToQuestion = useCallback(
    (index: number) => {
      const target = ordered[index];
      if (!target) return;
      setActiveSection(target.type);
      setCurrentIndex(index);
      if (target.type === CODING_SECTION_TYPE) return;
      window.setTimeout(() => {
        questionElements.current.get(target.id)?.scrollIntoView?.({
          behavior: scrollBehavior(),
          block: "start",
        });
      }, 0);
    },
    [ordered],
  );

  const goToSection = (type: string) => {
    setActiveSection(type);
    if (current?.type !== type) {
      const first = ordered.findIndex((question) => question.type === type);
      if (first >= 0) setCurrentIndex(first);
    }
    window.scrollTo?.({ top: 0 });
  };

  useEffect(() => {
    const updateCurrentPosition = () => {
      let nearestIndex = -1;
      let nearestDistance = Number.POSITIVE_INFINITY;
      ordered.forEach((question, index) => {
        const element = questionElements.current.get(question.id);
        if (!element) return;
        const bounds = element.getBoundingClientRect();
        if (bounds.bottom <= 84 || bounds.top >= window.innerHeight * 0.82)
          return;
        const distance = Math.abs(bounds.top - 84);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestIndex = index;
        }
      });
      if (nearestIndex < 0) return;
      setCurrentIndex((previous) =>
        previous === nearestIndex ? previous : nearestIndex,
      );
      const type = ordered[nearestIndex].type;
      setActiveSection((previous) => (previous === type ? previous : type));
    };

    window.addEventListener("scroll", updateCurrentPosition, { passive: true });
    window.addEventListener("resize", updateCurrentPosition);
    const frame = window.requestAnimationFrame(updateCurrentPosition);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateCurrentPosition);
      window.removeEventListener("resize", updateCurrentPosition);
    };
  }, [ordered]);

  useEffect(() => {
    if (!current || reviewOpen || timeUp) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key === "Enter") {
        event.preventDefault();
        goToQuestion(Math.min(ordered.length - 1, currentIndex + 1));
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          (target.tagName === "INPUT" &&
            !TEXT_INPUT_TYPES.has((target as HTMLInputElement).type)))
      ) {
        return;
      }
      const optionIndex = "abcd".indexOf(event.key.toLowerCase());
      const focusedName = target instanceof HTMLInputElement ? target.name : "";
      const question =
        ordered.find((item) => "question-" + item.id === focusedName) ??
        current;
      if (
        event.key.length !== 1 ||
        optionIndex < 0 ||
        !isChoiceQuestion(question)
      ) {
        return;
      }
      const option = (question.options ?? [])[optionIndex];
      if (!option) return;
      event.preventDefault();
      onPick(question, option.id);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    current,
    currentIndex,
    ordered,
    reviewOpen,
    timeUp,
    goToQuestion,
    onPick,
  ]);

  const goToFirstUnanswered = () => {
    setReviewOpen(false);
    if (progress.unansweredNumbers.length) {
      goToQuestion(progress.unansweredNumbers[0] - 1);
    }
  };

  const monitoring =
    faceFocusAnomalies.length > 0 || faceVerificationReference ? (
      <div className="w-full">
        <FaceFocusMonitor
          enabledAnomalies={faceFocusAnomalies}
          onAnomalyDetected={onFaceFocusViolation}
          compact
          cameraStream={cameraStream}
          sharedCamera={
            faceFocusAnomalies.length > 0 || Boolean(faceVerificationReference)
          }
          showPreview={Boolean(faceVerificationReference)}
        />
        {faceVerificationReference && onFaceMismatch && (
          <FaceVerificationMonitor
            stream={cameraStream}
            reference={faceVerificationReference}
            intervalSeconds={faceVerificationIntervalSeconds}
            faceMissingAnomalyEnabled={faceMissingAnomalyEnabled}
            onMismatch={onFaceMismatch}
          />
        )}
      </div>
    ) : null;

  const banner = submitNotice
    ? submitNotice
    : timeUp
      ? ({ tone: "error", text: "Time is up." } satisfies SubmitNotice)
      : null;

  return (
    <main
      className={cn(
        "flex min-h-screen flex-col bg-[#F5F7FB] text-[#14243B]",
        codingActive && "lg:h-screen lg:overflow-hidden",
      )}
    >
      <ExamHeader
        title={title}
        answered={progress.answered}
        total={progress.total}
        percent={progress.percent}
        secondsLeft={secondsLeft}
        candidateName={candidateName}
        wide={codingActive}
        onSubmit={() => setReviewOpen(true)}
      >
        <ExamSectionBar
          sections={sections}
          questions={ordered}
          picked={picked}
          texts={texts}
          flagged={flagged}
          currentIndex={currentIndex}
          activeSection={activeSection}
          wide={codingActive}
          onSection={goToSection}
          onGoTo={goToQuestion}
        />
      </ExamHeader>

      {banner && !reviewOpen && (
        <div className="mx-auto w-full max-w-[1480px] px-5 pt-4 lg:px-7">
          <div className="flex items-center gap-2 rounded-lg border border-[#F6D6C4] bg-[#FFF4EC] px-4 py-3">
            <Clock3
              className="h-4 w-4 shrink-0 text-[#D95D12]"
              aria-hidden="true"
            />
            <SubmitNoticeText notice={banner} />
          </div>
        </div>
      )}

      <div
        className={cn(
          "mx-auto grid w-full flex-1 grid-cols-1 gap-4 px-5 py-5 lg:px-7",
          codingActive
            ? "lg:min-h-0 lg:grid-rows-[minmax(0,1fr)] lg:py-4"
            : "max-w-[1480px] items-start lg:grid-cols-[minmax(0,1fr)_350px] lg:py-6",
        )}
      >
        <section className={cn("min-w-0", codingActive && "lg:min-h-0")}>
          <div className={cn(codingActive && "lg:h-full")}>
            {sections.map((section) => (
              <section
                key={section.type}
                className={cn(
                  "scroll-mt-24 space-y-4",
                  section.type !== activeSection && "hidden",
                  section.type === CODING_SECTION_TYPE && "lg:h-full",
                )}
                aria-labelledby={"section-" + section.type}
              >
                <div
                  className={cn(
                    "flex flex-wrap items-end justify-between gap-2 border-b border-[#DDE5EE] pb-3",
                    section.type === CODING_SECTION_TYPE && "hidden",
                  )}
                >
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#71808C]">
                      Assessment section
                    </p>
                    <h2
                      id={"section-" + section.type}
                      className="mt-1 text-lg font-bold text-[#14243B]"
                    >
                      {section.label}
                    </h2>
                  </div>
                  <span className="text-xs font-medium text-[#536575]">
                    {section.questions.length} questions
                  </span>
                </div>
                {section.questions.map((question) => {
                  const index = ordered.findIndex(
                    (item) => item.id === question.id,
                  );
                  const isCoding = question.type === CODING_SECTION_TYPE;
                  return (
                    <div
                      key={question.id}
                      ref={(element) => {
                        if (element)
                          questionElements.current.set(question.id, element);
                        else questionElements.current.delete(question.id);
                      }}
                      className={cn(
                        "scroll-mt-24",
                        isCoding && "lg:h-full",
                        isCoding && index !== currentIndex && "hidden",
                      )}
                    >
                      {isCoding ? (
                        <CodingWorkspace
                          number={index + 1}
                          total={ordered.length}
                          question={question}
                          code={texts[question.id] ?? ""}
                          flagged={flagged.has(question.id)}
                          locked={locked}
                          onChange={(value) => onText(question, value)}
                          onToggleFlag={() => onToggleFlag(question.id)}
                        />
                      ) : (
                        <ExamQuestionCard
                          number={index + 1}
                          total={ordered.length}
                          question={question}
                          picked={picked[question.id] ?? []}
                          text={texts[question.id] ?? ""}
                          flagged={flagged.has(question.id)}
                          current={index === currentIndex}
                          locked={locked}
                          onPick={(optionId) => onPick(question, optionId)}
                          onTextChange={(value) => onText(question, value)}
                          onToggleFlag={() => onToggleFlag(question.id)}
                        />
                      )}
                    </div>
                  );
                })}
              </section>
            ))}
          </div>
        </section>

        {!codingActive && (
          <ExamSidebar
            questions={ordered}
            picked={picked}
            texts={texts}
            flagged={flagged}
            currentIndex={currentIndex}
            answered={progress.answered}
            total={progress.total}
            percent={progress.percent}
            draftStatus={draftStatus}
            onGoTo={goToQuestion}
            onReview={() => setReviewOpen(true)}
          />
        )}
      </div>

      {monitoring && (
        <div className="fixed right-4 bottom-4 z-30 w-56">{monitoring}</div>
      )}

      <footer className="mt-auto border-t border-[#E2E8F0] bg-white px-5 py-2.5 text-[10px] text-[#68798E]">
        <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center justify-between gap-3 px-2 lg:px-5">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#0E817B]" /> Status:{" "}
            {monitoringPaused ? "Paused" : "In progress"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Keyboard className="h-3.5 w-3.5" />
            Shortcuts:{" "}
            <kbd className="rounded border border-[#DCE4ED] bg-[#F5F7FA] px-1 py-0.5 font-mono">
              A–D
            </kbd>{" "}
            select an answer
            <kbd className="ml-1 rounded border border-[#DCE4ED] bg-[#F5F7FA] px-1 py-0.5 font-mono">
              Ctrl + Enter
            </kbd>{" "}
            next question
          </span>
        </div>
      </footer>

      <SubmitReviewDialog
        open={reviewOpen}
        answered={progress.answered}
        total={progress.total}
        percent={progress.percent}
        unansweredNumbers={progress.unansweredNumbers}
        shortfalls={shortfalls}
        secondsLeft={secondsLeft}
        pending={submitting}
        paused={submitPaused}
        notice={banner}
        onOpenChange={setReviewOpen}
        onGoToUnanswered={goToFirstUnanswered}
        onSubmit={onSubmit}
      />

      <ScreenExitWarning
        requireFullscreen={requireFullscreen}
        pauseNoticeVisible={monitoringPaused}
        onPauseNoticeDismissed={onPauseNoticeDismissed}
        onScreenExit={onScreenExit}
      />

      {onCopyPasteViolation && (
        <CopyPasteViolationGuard
          enabled={copyPasteProtectionEnabled}
          onViolation={onCopyPasteViolation}
        />
      )}
    </main>
  );
}
