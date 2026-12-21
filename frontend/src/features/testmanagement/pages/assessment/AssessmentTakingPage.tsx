import { QuestionMediaContext } from "@/features/testmanagement/components/QuestionMediaContext";
import { renderQuestionMediaText } from "@/features/testmanagement/components/renderQuestionMedia";
import { useAssessment } from "@/features/testmanagement/hooks/useAssessment";
import type { AssessmentContentType, AssessmentQuestionDTO } from "@/features/testmanagement/types";
import { monitoringConfigApi } from "@/features/testmanagement/api/monitoring-config.api";
import type { FaceFocusAnomalyType } from "@/features/testmanagement/types/monitoring_config";
import { AssessmentExternalSubmissionPage } from "@/features/testmanagement/pages/assessment/AssessmentExternalSubmissionPage";
import { ScreenExitWarning, type ScreenExitEvent } from "@/features/testmanagement/components/exam/ScreenExitWarning";
import { CopyPasteViolationGuard } from "@/features/testmanagement/components/exam/CopyPasteViolationGuard";
import { FaceFocusMonitor } from "@/features/testmanagement/components/exam/FaceFocusMonitor";
import { FaceVerificationEnrollment, FaceVerificationMonitor } from "@/features/testmanagement/components/exam/FaceVerification";
import { PauseReviewPage, type PauseReviewView } from "@/features/testmanagement/components/exam/PauseReviewPage";
import { ViolationPreviewControls, type ViolationPreviewStage } from "@/features/testmanagement/components/exam/ViolationPreviewControls";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";
import {
  AlertCircle,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Clock3,
  Cloud,
  Flag,
  Keyboard,
  LoaderCircle,
  RotateCcw,
  UserRound,
} from "lucide-react";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { exitExamFullscreen } from "@/features/testmanagement/utils/examFullscreen";
import { createPreviewMonitoring, recordPreviewViolation, resumePreviewMonitoring } from "../../utils/previewMonitoring";
import type { PreviewViolation } from "../../utils/previewMonitoring";
import type { CopyPasteViolation } from "../../components/exam/CopyPasteViolationGuard";
import type { FaceFocusViolationEvent } from "../../components/exam/FaceFocusMonitor";
import type { FaceMismatchViolationEvent } from "../../components/exam/FaceVerification";
import type { AttemptDTO, FaceReferenceDTO } from "@/features/testmanagement/types/attempt";
import { useAttemptFullscreen } from "../../hooks/useAttemptFullscreen";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/shared/components/ui/dialog";

function renderQuestionContent(content: string) {
  const lines = content.split("\n");
  return lines.map((line, lineIndex) => {
    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    const quote = line.match(/^>\s+(.*)$/);
    const unordered = line.match(/^\s*[-*+]\s+(.*)$/);
    const ordered = line.match(/^\s*\d+\.\s+(.*)$/);
    const text = heading?.[2] ?? quote?.[1] ?? unordered?.[1] ?? ordered?.[1] ?? line;
    const inline = text.split(/(!\[[^\]]*\]\(https?:\/\/[^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*|__[^_]+__|`[^`]+`|\[[^\]]+\]\((?:https?:\/\/|mailto:)[^)]+\))/g).map((part, partIndex) => {
      if (part.startsWith("**") && part.endsWith("**")) return <strong key={partIndex}>{part.slice(2, -2)}</strong>;
      if (part.startsWith("*") && part.endsWith("*")) return <em key={partIndex}>{part.slice(1, -1)}</em>;
      if (part.startsWith("__") && part.endsWith("__")) return <u key={partIndex}>{part.slice(2, -2)}</u>;
      if (part.startsWith("`") && part.endsWith("`")) return <code key={partIndex}>{part.slice(1, -1)}</code>;
      const image = part.match(/^!\[([^\]]*)\]\((https?:\/\/[^)]+)\)$/);
      if (image) return <img key={partIndex} src={image[2]} alt={image[1]} className="my-2 max-h-72 max-w-full rounded" />;
      const link = part.match(/^\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^)]+)\)$/);
      if (link) return <a key={partIndex} href={link[2]} target="_blank" rel="noreferrer" className="underline">{link[1]}</a>;
      return <span key={partIndex}>{renderQuestionMediaText(part)}</span>;
    });
    const contentNode = heading
      ? <strong className={heading[1].length === 1 ? "text-lg" : "font-semibold"}>{inline}</strong>
      : quote
        ? <span className="border-l-2 border-current pl-3 italic">{inline}</span>
        : unordered || ordered
          ? <span className="inline-flex gap-2"><span>{ordered ? `${line.match(/^\s*(\d+)\./)?.[1]}.` : "•"}</span><span>{inline}</span></span>
          : inline;
    return <span key={lineIndex}>{contentNode}{lineIndex < lines.length - 1 && <br />}</span>;
  });
}

type AnswerValue = string | string[];
type FlatQuestion = AssessmentQuestionDTO;

const isInteractiveSection = (type: AssessmentContentType) => type === "QUIZ" || type === "ESSAY";
const getSectionName = (type: AssessmentContentType) => type === "QUIZ" ? "Quiz" : type === "ESSAY" ? "Essay" : type === "CODING" ? "Coding" : type === "FILE_UPLOAD" ? "File upload" : "URL";

const hasAnswer = (answer?: AnswerValue) =>
  Array.isArray(answer) ? answer.length > 0 : typeof answer === "string" && answer.trim().length > 0;

const formatTime = (seconds: number) => {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return [minutes, rest].map((part) => String(part).padStart(2, "0")).join(":");
};

const errorMessage = (error: unknown) => {
  const apiError = error as {
    response?: { status?: number; data?: { message?: string; error?: string } };
  };
  const message = apiError?.response?.data?.message || apiError?.response?.data?.error;
  if (apiError?.response?.status && message) {
    return "HTTP " + apiError.response.status + ": " + message;
  }
  return message || (error instanceof Error ? error.message : "Unable to load assessment content.");
};

const cameraErrorMessage = (error: unknown) => {
  const name = (error as { name?: string } | null)?.name;
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "Allow camera access in your browser, then try again.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No camera was found on this device.";
  }
  return error instanceof Error ? error.message : "Face Verification could not access the camera.";
};

function QuestionAnswer({
  question,
  answer,
  onChange,
}: {
  question: FlatQuestion;
  answer?: AnswerValue;
  onChange: (value: AnswerValue) => void;
}) {
  if (question.type === "ESSAY") {
    const text = typeof answer === "string" ? answer : "";
    const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
    return (
      <div>
        <textarea
          value={text}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Enter your answer..."
          aria-label="Essay answer"
          className="min-h-64 w-full resize-y rounded-lg border border-[#D8E1E2] bg-white p-5 text-[15px] leading-7 text-[#14243B] outline-none transition-colors placeholder:text-[#89959F] focus:border-[#0E817B] focus:ring-2 focus:ring-[#0E817B]/15"
        />
        <div className="mt-3 flex justify-between gap-4 text-xs text-[#71808C]">
          <span>
            {question.minWords ? "Minimum " + question.minWords + " words" : "Essay response"}
            {question.maxWords ? " · Maximum " + question.maxWords + " words" : ""}
          </span>
          <span>{wordCount} words</span>
        </div>
      </div>
    );
  }

  const options = [...(question.options ?? [])].sort((left, right) => left.orderIndex - right.orderIndex);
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
        const selected = multiple
          ? Array.isArray(answer) && answer.includes(option.id)
          : answer === option.id;
        return (
          <label
            key={option.id}
            className={cn(
              "flex min-h-[54px] cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition-colors hover:border-[#F37021]/60 focus-within:ring-2 focus-within:ring-[#F37021]/20",
              selected
                ? "border-[#F37021] bg-[#FFF7F1]"
                : "border-[#D8E1E2] bg-[#F5F8FC] hover:bg-white",
            )}
          >
            <input
              type={multiple ? "checkbox" : "radio"}
              name={"question-" + question.id}
              value={option.id}
              checked={Boolean(selected)}
              onChange={() => {
                if (multiple) {
                  const current = Array.isArray(answer) ? answer : [];
                  onChange(selected ? current.filter((id) => id !== option.id) : [...current, option.id]);
                } else {
                  onChange(option.id);
                }
              }}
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
            <span className="min-w-0 flex-1 text-sm leading-6 text-[#14243B]">{renderQuestionMediaText(option.content)}</span>
            <span
              aria-hidden="true"
              className={cn(
                "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border",
                selected ? "border-[#F37021] bg-[#F37021] text-white" : "border-[#BBC8C9] bg-white",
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

export default function AssessmentTakingPage() {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const { id } = useParams<{ id: string }>();
  const assessmentQuery = useAssessment(id);
  const assessment = assessmentQuery.data;
  const monitoringConfigQuery = useQuery({
    queryKey: ["assessment-preview-anti-cheat", id],
    queryFn: async () => {
      const page = await monitoringConfigApi.getAll({ assessmentId: id, page: 0, size: 1 });
      return page.content.find((config) => config.assessmentId.toLowerCase() === id!.toLowerCase()) ?? null;
    },
    enabled: Boolean(id),
    retry: false,
  });
  const previewMonitoringConfig = monitoringConfigQuery.data;
  const faceVerificationRule = previewMonitoringConfig?.rules.find((rule) => rule.anomalyType === "FACE_MISMATCH");
  const faceVerificationEnabled = Boolean(
    previewMonitoringConfig?.isActive
      && previewMonitoringConfig.enabled
      && faceVerificationRule?.isActive
      && faceVerificationRule.enabled,
  );
  const configuredFaceVerificationInterval = Number(faceVerificationRule?.parameters.verificationIntervalSeconds);
  const faceVerificationIntervalSeconds = Number.isInteger(configuredFaceVerificationInterval)
    && configuredFaceVerificationInterval > 0
    ? configuredFaceVerificationInterval
    : 5;
  const faceFocusAnomalies = useMemo<FaceFocusAnomalyType[]>(() => {
    if (!previewMonitoringConfig?.isActive || !previewMonitoringConfig.enabled) return [];
    return previewMonitoringConfig.rules
      .filter((rule) => rule.isActive && rule.enabled)
      .map((rule) => rule.anomalyType)
      .filter((anomalyType): anomalyType is FaceFocusAnomalyType =>
        anomalyType === "MULTIPLE_FACES"
        || anomalyType === "FACE_MISSING"
        || anomalyType === "HEAD_TURN",
      );
  }, [previewMonitoringConfig]);
  const antiCheatSetupRequired = hasPermission("ASSESSMENT_UPDATE")
    && assessment?.status === "PUBLISHED"
    && monitoringConfigQuery.isSuccess
    && !(previewMonitoringConfig?.isActive && previewMonitoringConfig.enabled);
  const copyPastePreventionEnabled = Boolean(
    previewMonitoringConfig?.isActive
      && previewMonitoringConfig.enabled
      && previewMonitoringConfig.rules.some((rule) => rule.isActive && rule.enabled && rule.anomalyType === "COPY_PASTE"),
  );
  const contentTypes = useMemo<AssessmentContentType[]>(() => {
    if (!assessment) return [];
    if (assessment.contentTypes?.length) return assessment.contentTypes;
    return assessment.type === "MIXED" ? [] : [assessment.type as AssessmentContentType];
  }, [assessment]);
  const questions = useMemo<FlatQuestion[]>(
    () => contentTypes
      .filter(isInteractiveSection)
      .flatMap((type) => assessment?.banks?.flatMap((bank) => (bank.questions ?? [])
        .filter((question) => question.type === type)
        .map((question) => question)) ?? []),
    [assessment, contentTypes],
  );
  const initialSection = contentTypes.find((type) => questions.some((question) => question.type === type))
    ?? contentTypes.find(isInteractiveSection)
    ?? contentTypes[0]
    ?? null;
  const sectionGroups = useMemo(
    () => contentTypes.map((type) => ({
      type,
      questions: questions.filter((question) => question.type === type),
    })),
    [contentTypes, questions],
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [activeSection, setActiveSection] = useState<AssessmentContentType | null>(null);
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [reviewQuestionIds, setReviewQuestionIds] = useState<Set<string>>(new Set());
  const [violationPreviewStage, setViolationPreviewStage] = useState<ViolationPreviewStage | null>(null);
  const [reviewDeadlineAt, setReviewDeadlineAt] = useState<string | null>(null);
  const [fullscreenError, setFullscreenError] = useState<string | null>(null);
  const [previewRejoining, setPreviewRejoining] = useState(false);
  const [faceVerificationPreviewOpen, setFaceVerificationPreviewOpen] = useState(false);
  const [faceFocusCameraPreviewOpen, setFaceFocusCameraPreviewOpen] = useState(false);
  const [previewCameraStream, setPreviewCameraStream] = useState<MediaStream | null>(null);
  const [previewCameraError, setPreviewCameraError] = useState<string | null>(null);
  const [previewCameraFacingMode, setPreviewCameraFacingMode] = useState<"user" | "environment">("user");
  const [previewFaceReference, setPreviewFaceReference] = useState<FaceReferenceDTO | null>(null);
  const previewMonitoring = useRef(createPreviewMonitoring());
  const [previewDepartureEpoch, setPreviewDepartureEpoch] = useState(() => Date.now());
  const previewCameraStreamRef = useRef<MediaStream | null>(null);
  const previewCameraRequestRef = useRef(0);
  const hasLivePreviewCamera = () => Boolean(previewCameraStreamRef.current?.getVideoTracks().some((track) => track.readyState === "live"));
  const previewCameraReady = hasLivePreviewCamera();
  const questionElements = useRef(new Map<string, HTMLElement>());
  const activeSectionElement = useRef<HTMLElement | null>(null);
  const previousSection = useRef<AssessmentContentType | null>(null);

  const activeSectionGroup = sectionGroups.find(({ type }) => type === activeSection) ?? sectionGroups[0];
  const candidateQuestion = questions[currentIndex];
  const currentQuestion = candidateQuestion;
  const isTimeUp = remainingSeconds <= 0;
  const reviewTimeLimitMinutes = previewMonitoringConfig?.reviewTimeLimitMinutes ?? 30;
  const recordPreviewEvent = useCallback((event: PreviewViolation): boolean => {
    const paused = recordPreviewViolation(previewMonitoring.current, previewMonitoringConfig, event, violationPreviewStage === "EXAM");
    if (paused) {
      setReviewDeadlineAt(new Date(Date.now() + reviewTimeLimitMinutes * 60 * 1000).toISOString());
      setViolationPreviewStage("PAUSE_NOTICE");
    }
    return paused;
  }, [previewMonitoringConfig, reviewTimeLimitMinutes, violationPreviewStage]);
  const recordPreviewScreenExit = useCallback(async (event: ScreenExitEvent): Promise<boolean> =>
    recordPreviewEvent({ eventKey: event.actionId, anomalyType: "SCREEN_EXIT" }), [recordPreviewEvent]);
  const recordPreviewCopyPaste = useCallback(async (event: CopyPasteViolation): Promise<void> => {
    recordPreviewEvent({ eventKey: event.eventKey, anomalyType: "COPY_PASTE" });
  }, [recordPreviewEvent]);
  const recordPreviewFaceMismatch = useCallback(async (event: FaceMismatchViolationEvent | FaceFocusViolationEvent): Promise<void> => {
    recordPreviewEvent({ eventKey: event.eventKey, anomalyType: event.anomalyType });
  }, [recordPreviewEvent]);

  const previewDepartureAttempt = useMemo<AttemptDTO | null>(() => {
    if (!assessment || violationPreviewStage !== "EXAM") return null;
    return {
      id: `preview:${assessment.id}:${previewDepartureEpoch}`, assessmentId: assessment.id,
      assessmentTitle: assessment.title, attemptNumber: 1, status: "IN_PROGRESS",
      startedAt: new Date(previewDepartureEpoch).toISOString(),
      deadlineAt: new Date(previewDepartureEpoch + assessment.durationMinutes * 60_000).toISOString(),
      remainingSeconds: assessment.durationMinutes * 60, questions: [], answers: [], requireFullscreen: false,
    };
  }, [assessment, previewDepartureEpoch, violationPreviewStage]);
  const previewDeparture = useAttemptFullscreen(previewDepartureAttempt, isTimeUp,
    previewDepartureEpoch + (assessment?.durationMinutes ?? 0) * 60_000, recordPreviewScreenExit, false, false);

  const openPreviewCamera = useCallback(async (facingMode: "user" | "environment" = "user") => {
    setPreviewCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setPreviewCameraError("Camera access requires a supported browser and a secure connection (HTTPS or localhost).");
      return null;
    }

    const requestId = ++previewCameraRequestRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: facingMode } },
      });
      if (requestId !== previewCameraRequestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return null;
      }
      previewCameraStreamRef.current?.getTracks().forEach((track) => track.stop());
      previewCameraStreamRef.current = stream;
      setPreviewCameraStream(stream);
      return stream;
    } catch (error) {
      if (requestId === previewCameraRequestRef.current) setPreviewCameraError(cameraErrorMessage(error));
      return null;
    }
  }, []);

  const releasePreviewCamera = useCallback(() => {
    previewCameraRequestRef.current += 1;
    previewCameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    previewCameraStreamRef.current = null;
    setPreviewCameraStream(null);
    setPreviewCameraError(null);
  }, []);

  useEffect(() => () => {
    previewCameraRequestRef.current += 1;
    previewCameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    previewCameraStreamRef.current = null;
  }, []);

  const simulateCopyPaste = () => {
    window.dispatchEvent(new Event("paste", { bubbles: true, cancelable: true }));
  };

  const activatePreviewExam = async () => {
    setFullscreenError(null);
    if (previewMonitoring.current.paused) resumePreviewMonitoring(previewMonitoring.current);
    setPreviewDepartureEpoch(Date.now());
    try {
      if (faceVerificationEnabled && !previewFaceReference) {
        setFaceVerificationPreviewOpen(true);
        await openPreviewCamera(previewCameraFacingMode);
        return;
      }
      if ((faceFocusAnomalies.length > 0 || faceVerificationEnabled) && !hasLivePreviewCamera()) {
        setFaceFocusCameraPreviewOpen(true);
        const stream = await openPreviewCamera(previewCameraFacingMode);
        if (stream) {
          setFaceFocusCameraPreviewOpen(false);
          setViolationPreviewStage("EXAM");
        }
        return;
      }
      setFaceVerificationPreviewOpen(false);
      setFaceFocusCameraPreviewOpen(false);
      setViolationPreviewStage("EXAM");
    } catch (error) {
      setFullscreenError(error instanceof Error ? error.message : "Full-screen mode is required to preview the exam.");
    }
  };

  const completePreviewFaceEnrollment = async (embedding: number[], modelVersion: string) => {
    if (!assessment || !hasLivePreviewCamera()) {
      setPreviewCameraError("Camera access is required to continue. Reconnect the camera and capture your face again.");
      setFaceVerificationPreviewOpen(true);
      return;
    }
    setPreviewDepartureEpoch(Date.now());
    setPreviewFaceReference({
      attemptId: `preview-${assessment.id}`,
      embedding,
      modelVersion,
      capturedAt: new Date().toISOString(),
    });
    setFaceVerificationPreviewOpen(false);
    setPreviewCameraError(null);
    setViolationPreviewStage("EXAM");
  };

  const switchPreviewCamera = () => {
    const nextFacingMode = previewCameraFacingMode === "user" ? "environment" : "user";
    setPreviewCameraFacingMode(nextFacingMode);
    void openPreviewCamera(nextFacingMode);
  };

  const closeViolationPreview = () => {
    setPreviewDepartureEpoch(Date.now());
    previewMonitoring.current = createPreviewMonitoring();
    setReviewDeadlineAt(null);
    setViolationPreviewStage(null);
    setFaceVerificationPreviewOpen(false);
      setFaceFocusCameraPreviewOpen(false);
    setPreviewFaceReference(null);
    setPreviewCameraFacingMode("user");
    setFullscreenError(null);
    releasePreviewCamera();
    void exitExamFullscreen();
  };

  const changePreviewStage = (stage: ViolationPreviewStage) => {
    if (stage === "EXAM") {
      void activatePreviewExam();
      return;
    }
    setFullscreenError(null);
    if (stage === "PAUSE_NOTICE") {
      setReviewDeadlineAt(new Date(Date.now() + reviewTimeLimitMinutes * 60 * 1000).toISOString());
    }
    setViolationPreviewStage(stage);
  };

  const rejoinPreview = async () => {
    setFullscreenError(null);
    setPreviewRejoining(true);
    try {
      if ((faceFocusAnomalies.length > 0 || faceVerificationEnabled) && !hasLivePreviewCamera()) {
        setFaceFocusCameraPreviewOpen(true);
        const stream = await openPreviewCamera(previewCameraFacingMode);
        if (!stream) return;
        setFaceFocusCameraPreviewOpen(false);
      }
      resumePreviewMonitoring(previewMonitoring.current);
      setPreviewDepartureEpoch(Date.now());
      setReviewDeadlineAt(null);
      setViolationPreviewStage("EXAM");
    } catch (error) {
      setFullscreenError(error instanceof Error ? error.message : "Full-screen mode is required to rejoin the preview.");
    } finally {
      setPreviewRejoining(false);
    }
  };

  const pauseNoticeDismissed = () => {
    setViolationPreviewStage((current) => current === "PAUSE_NOTICE" ? "WAITING" : current);
  };

  const navigateToQuestion = (index: number) => {
    const nextQuestion = questions[index];
    if (!nextQuestion) return;
    setActiveSection(nextQuestion.type as AssessmentContentType);
    setCurrentIndex(index);
    questionElements.current.get(nextQuestion.id)?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  };

  const selectSection = (type: AssessmentContentType) => {
    setActiveSection(type);
    const firstQuestionIndex = questions.findIndex((question) => question.type === type);
    setCurrentIndex(firstQuestionIndex);
  };

  useEffect(() => {
    const updateCurrentPosition = () => {
      let nearestIndex = -1;
      let nearestDistance = Number.POSITIVE_INFINITY;
      questions.forEach((question, index) => {
        const element = questionElements.current.get(question.id);
        if (!element) return;
        const bounds = element.getBoundingClientRect();
        if (bounds.bottom <= 84 || bounds.top >= window.innerHeight * 0.82) return;
        const distance = Math.abs(bounds.top - 84);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestIndex = index;
        }
      });
      if (nearestIndex < 0) return;
      setCurrentIndex((previous) => previous === nearestIndex ? previous : nearestIndex);
      const type = questions[nearestIndex].type as AssessmentContentType;
      setActiveSection((previous) => previous === type ? previous : type);
    };

    window.addEventListener("scroll", updateCurrentPosition, { passive: true });
    window.addEventListener("resize", updateCurrentPosition);
    const frame = window.requestAnimationFrame(updateCurrentPosition);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateCurrentPosition);
      window.removeEventListener("resize", updateCurrentPosition);
    };
  }, [questions]);

  useEffect(() => {
    if (!activeSection || previousSection.current === activeSection) return;
    previousSection.current = activeSection;
    const question = questions[currentIndex];
    const target = question?.type === activeSection
      ? questionElements.current.get(question.id)
      : activeSectionElement.current;
    target?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  }, [activeSection, currentIndex, questions]);

  useEffect(() => {
    if (!assessment) return;
    setRemainingSeconds(Math.max(0, assessment.durationMinutes * 60));
    setAnswers({});
    setReviewQuestionIds(new Set());
    setCurrentIndex(questions.findIndex((question) => question.type === initialSection));
    setActiveSection(initialSection);
  }, [assessment?.id, assessment?.versionNumber, assessment?.durationMinutes, initialSection, questions]);

  useEffect(() => {
    if (!assessment || remainingSeconds <= 0
      || (violationPreviewStage !== null && violationPreviewStage !== "EXAM")) return;
    const timer = window.setInterval(() => setRemainingSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [assessment, remainingSeconds > 0, violationPreviewStage]);

  useEffect(() => {
    if (!currentQuestion || isTimeUp
      || (violationPreviewStage !== null && violationPreviewStage !== "EXAM")) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key === "Enter") {
        event.preventDefault();
        navigateToQuestion(Math.min(questions.length - 1, currentIndex + 1));
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) return;

      const optionIndex = "abcd".indexOf(event.key.toLowerCase());
      if (optionIndex < 0 || currentQuestion.type === "ESSAY") return;
      const options = [...(currentQuestion.options ?? [])].sort((left, right) => left.orderIndex - right.orderIndex);
      const option = options[optionIndex];
      if (!option) return;

      event.preventDefault();
      setAnswers((previous) => {
        const currentAnswer = previous[currentQuestion.id];
        if (currentQuestion.quizType === "MULTIPLE_CHOICE") {
          const selected = Array.isArray(currentAnswer) ? currentAnswer : [];
          return {
            ...previous,
            [currentQuestion.id]: selected.includes(option.id)
              ? selected.filter((answerId) => answerId !== option.id)
              : [...selected, option.id],
          };
        }
        return { ...previous, [currentQuestion.id]: option.id };
      });
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentQuestion, currentIndex, isTimeUp, questions.length, violationPreviewStage]);

  if (!id || assessmentQuery.isLoading || assessmentQuery.isError || !assessment) {
    const loading = Boolean(id) && assessmentQuery.isLoading;
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F7FB] px-6 text-[#14243B]">
        <Card className="w-full max-w-md gap-0 rounded-2xl border-[#D8E1E2] bg-white p-8 shadow-sm">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E8F5F2] text-[#0E817B]">
            {loading ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <AlertCircle className="h-5 w-5" />}
          </div>
          <h1 className="text-xl font-semibold">
            {!id ? "Assessment ID is missing" : loading ? "Loading assessment..." : "Unable to load assessment"}
          </h1>
          {!loading && (
            <p className="mt-2 text-sm leading-6 text-[#6D7C87]">
              {!id ? "Open the assessment using a link that includes its ID." : errorMessage(assessmentQuery.error)}
            </p>
          )}
          {id && !loading && (
            <Button
              type="button"
              variant="outline"
              onClick={() => assessmentQuery.refetch()}
              className="mt-6 w-fit border-[#C8D3D5]"
            >
              <RotateCcw className="h-4 w-4" /> Retry
            </Button>
          )}
        </Card>
      </main>
    );
  }

  const previewControls = (
    <>
    <ViolationPreviewControls
      stage={violationPreviewStage}
      copyPastePreventionEnabled={copyPastePreventionEnabled}
      antiCheatSetupRequired={antiCheatSetupRequired}
      fullscreenError={fullscreenError}
      onStart={() => void activatePreviewExam()}
      onSetupAntiCheat={() => {
        if (!assessment) return;
        if (previewMonitoringConfig) {
          navigate(`/monitoring-configs/${encodeURIComponent(previewMonitoringConfig.id)}/edit`);
        } else {
          navigate(`/monitoring-configs/create?assessmentId=${encodeURIComponent(assessment.id)}`);
        }
      }}
      onSimulateTabSwitch={() => { void recordPreviewScreenExit({ actionId: crypto.randomUUID(), occurredAt: new Date().toISOString(), reason: "TAB_SWITCH" }); }}
      onSimulateCopyPaste={simulateCopyPaste}
      onChange={changePreviewStage}
      onClose={closeViolationPreview}
    />
    <Dialog open={violationPreviewStage === "EXAM" && previewDeparture.warningOpen}
      onOpenChange={(open) => { if (!open) previewDeparture.dismissWarning(); }}>
      <DialogContent role="alertdialog">
        <DialogHeader>
          <DialogTitle>Warning</DialogTitle>
          <DialogDescription>You left the exam window. This departure was logged locally for the preview.</DialogDescription>
        </DialogHeader>
        <Button onClick={previewDeparture.dismissWarning}>Continue preview</Button>
      </DialogContent>
    </Dialog>
    </>
  );

  if (faceVerificationPreviewOpen || faceFocusCameraPreviewOpen) {
    return (
      <div className="relative min-h-screen bg-white text-[#14243B]">
        <Button type="button" variant="outline" onClick={closeViolationPreview} className="absolute right-4 top-4 z-10">Exit preview</Button>
        {faceVerificationPreviewOpen ? (
          <FaceVerificationEnrollment
            stream={previewCameraStream}
            reference={null}
            error={previewCameraError}
            onRetryCamera={() => void openPreviewCamera(previewCameraFacingMode)}
            onSwitchCamera={switchPreviewCamera}
            onRegister={completePreviewFaceEnrollment}
          />
        ) : (
          <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center px-5 text-center">
            <h1 className="text-2xl font-bold text-slate-900">Camera access required</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">This preview uses Face Focus Monitoring. Allow camera access before continuing to the exam preview.</p>
            {previewCameraError && <p className="mt-4 text-sm text-red-700" role="alert">{previewCameraError}</p>}
            {!previewCameraReady && (
              <Button type="button" className="mt-6" onClick={() => {
                void openPreviewCamera(previewCameraFacingMode).then((stream) => {
                  if (stream) {
                    setFaceFocusCameraPreviewOpen(false);
                    setViolationPreviewStage("EXAM");
                  }
                });
              }}>Try camera again</Button>
            )}
          </main>
        )}
      </div>
    );
  }

  if (violationPreviewStage === "WAITING"
    || violationPreviewStage === "APPROVED"
    || violationPreviewStage === "CANCELLED") {
    const view: PauseReviewView = violationPreviewStage;
    return (
      <div className="min-h-screen bg-[#F5F7FB]">
        {previewControls}
        <PauseReviewPage
          view={view}
          assessmentTitle={assessment.title}
          candidateName="Preview Candidate"
          remainingExamSeconds={remainingSeconds}
          violationType="SCREEN_EXIT"
          incidentLevel={previewMonitoringConfig?.pauseAtLevel ?? "CRITICAL"}
          reviewDeadlineAt={reviewDeadlineAt}
          cancellationReason={view === "CANCELLED" ? "The teacher did not approve this attempt." : null}
          rejoining={previewRejoining}
          rejoinError={fullscreenError}
          onRejoin={() => void rejoinPreview()}
        />
      </div>
    );
  }

  if (contentTypes.length === 1 && (contentTypes[0] === "FILE_UPLOAD" || contentTypes[0] === "URL")) {
    return (
      <>
        {previewControls}
        <AssessmentExternalSubmissionPage
          key={assessment.id}
          assessment={assessment}
          isTimeUp={isTimeUp}
          timeLabel={formatTime(remainingSeconds)}
        />
        {(violationPreviewStage === "EXAM" || violationPreviewStage === "PAUSE_NOTICE") && (
          <>
            {violationPreviewStage === "EXAM" && faceFocusAnomalies.length > 0 && (
              <FaceFocusMonitor
                enabledAnomalies={faceFocusAnomalies}
                onAnomalyDetected={recordPreviewFaceMismatch}
                cameraStream={previewCameraStream}
                sharedCamera={faceFocusAnomalies.length > 0 || faceVerificationEnabled}
              />
            )}
            {violationPreviewStage === "EXAM" && previewFaceReference && previewCameraStream && (
              <FaceVerificationMonitor
                stream={previewCameraStream}
                reference={previewFaceReference}
                intervalSeconds={faceVerificationIntervalSeconds}
                faceMissingAnomalyEnabled={faceFocusAnomalies.includes("FACE_MISSING")}
                onMismatch={recordPreviewFaceMismatch}
              />
            )}
            <ScreenExitWarning
              pauseNoticeVisible={violationPreviewStage === "PAUSE_NOTICE"}
              onPauseNoticeDismissed={pauseNoticeDismissed}
              onScreenExit={recordPreviewScreenExit}
            />
            <CopyPasteViolationGuard
              enabled={copyPastePreventionEnabled && violationPreviewStage === "EXAM"}
              onViolation={recordPreviewCopyPaste}
              successDescription="The action was blocked and logged locally for this preview."
            />
          </>
        )}
      </>
    );
  }

  const answeredCount = questions.filter((question) => hasAnswer(answers[question.id])).length;
  const progress = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0;
  const answeredElsewhere = questions.filter((question, index) =>
    (!currentQuestion || index !== currentIndex) && hasAnswer(answers[question.id])).length;
  const unansweredElsewhere = Math.max(0, questions.length - answeredElsewhere - (currentQuestion ? 1 : 0));
  const reviewCount = reviewQuestionIds.size;

  const toggleReviewMark = (questionId: string) => {
    setReviewQuestionIds((previous) => {
      const next = new Set(previous);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  return (
    <>
    {previewControls}
    <main className="flex min-h-screen flex-col bg-[#F5F7FB] text-[#14243B]">
      <header className="sticky top-0 z-20 border-b border-[#E3E9F1] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex min-h-[62px] w-full max-w-[1480px] items-center gap-5 px-5 lg:px-7">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex shrink-0 items-center gap-1.5 text-sm font-bold tracking-tight text-[#14243B]">
              <span>Fsoft Learning</span>
              <span className="h-2 w-2 rounded-full bg-[#F37021]" aria-hidden="true" />
            </div>
            <span className="hidden h-6 w-px bg-[#E2E8F0] sm:block" aria-hidden="true" />
            <h1 className="truncate text-sm font-semibold text-[#34465D]">{assessment.title}</h1>
          </div>

          <div className="hidden w-[270px] shrink-0 items-center gap-3 md:flex">
            <span className="whitespace-nowrap text-[11px] font-medium text-[#536575]">
              Progress: {answeredCount}/{questions.length} questions
            </span>
            <div
              className="h-2 flex-1 overflow-hidden rounded-full bg-[#E6EDF5]"
              role="progressbar"
              aria-label="Assessment progress"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full rounded-full bg-[#0E817B] transition-[width]" style={{ width: progress + "%" }} />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <div
              className={cn(
                "flex items-center gap-1.5 rounded-md border px-2.5 py-2 font-mono text-xs font-bold tabular-nums",
                remainingSeconds < 300
                  ? "border-[#F6C9AF] bg-[#FFF1E8] text-[#B84A0A]"
                  : "border-[#D9E5F5] bg-[#EFF5FF] text-[#203A5B]",
              )}
              aria-label={"Time remaining " + formatTime(remainingSeconds)}
            >
              <Clock3 className="h-3.5 w-3.5" />
              <span aria-live="off">{formatTime(remainingSeconds)}</span>
            </div>
            <Button
              type="button"
              disabled
              title="Submission is unavailable in preview"
              className="h-9 rounded-md bg-[#F37021] px-4 text-xs font-semibold text-white opacity-55 shadow-sm"
            >
              Submit
            </Button>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#A94708] text-white" aria-label="Student">
              <UserRound className="h-4 w-4" />
            </span>
          </div>
        </div>
      </header>

      <div className={cn(
        "mx-auto grid w-full max-w-[1480px] flex-1 grid-cols-1 items-start gap-4 px-5 py-5 lg:px-7 lg:py-6",
        sectionGroups.length > 1
          ? "lg:grid-cols-[190px_minmax(0,1fr)_350px] xl:grid-cols-[190px_minmax(0,1fr)_350px]"
          : "lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_350px]",
      )}>
        {sectionGroups.length > 1 && (
          <aside className="min-w-0 lg:sticky lg:top-[78px]">
            <Card className="gap-0 rounded-xl border-[#E1E8F0] bg-white py-0 shadow-[0_2px_8px_rgba(20,36,59,0.04)]">
              <CardHeader className="px-4 pb-0 pt-5">
                <CardTitle className="text-sm font-bold text-[#14243B]">Sections</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 px-4 pb-4 pt-3">
                {sectionGroups.map(({ type, questions: sectionQuestions }) => (
                  <Button
                    key={type}
                    type="button"
                    variant="outline"
                    aria-current={activeSection === type ? "location" : undefined}
                    onClick={() => selectSection(type)}
                    className={cn(
                      "h-auto min-h-10 w-full justify-between gap-2 border-[#E1E8F0] px-3 py-2 text-left text-xs",
                      activeSection === type && "border-[#0E817B] bg-[#E6F7F4] text-[#08796F] hover:bg-[#E6F7F4]",
                    )}
                  >
                    <span className="truncate">{getSectionName(type)}</span>
                    <span className="shrink-0 text-[10px] opacity-75">{isInteractiveSection(type) ? sectionQuestions.length : "—"}</span>
                  </Button>
                ))}
              </CardContent>
            </Card>
          </aside>
        )}
        <section className="min-w-0">
          <div className="space-y-8">
            {sectionGroups.filter(({ type }) => type === activeSectionGroup?.type).map(({ type, questions: sectionQuestions }) => {
              const supported = isInteractiveSection(type);
              const sectionName = getSectionName(type);
              return (
                <section
                  key={type}
                  ref={(element) => { activeSectionElement.current = element; }}
                  className="space-y-4"
                  aria-labelledby={"section-" + type}
                >
                  <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#DDE5EE] pb-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#71808C]">Assessment section</p>
                      <h2 id={"section-" + type} className="mt-1 text-lg font-bold text-[#14243B]">{sectionName}</h2>
                    </div>
                    <span className="text-xs font-medium text-[#536575]">
                      {supported ? sectionQuestions.length + " questions" : "Not ready yet"}
                    </span>
                  </div>

                  {supported && sectionQuestions.length > 0 ? sectionQuestions.map((question) => {
                    const index = questions.findIndex((item) => item.id === question.id);
                    const marked = reviewQuestionIds.has(question.id);
                    const questionKind = question.type === "ESSAY"
                      ? "open-ended"
                      : question.quizType === "MULTIPLE_CHOICE" ? "multiple choice" : "single choice";
                    return (
                      <Card
                        key={question.id}
                        ref={(element) => {
                          if (element) questionElements.current.set(question.id, element);
                          else questionElements.current.delete(question.id);
                        }}
                        className="scroll-mt-24 gap-0 overflow-hidden rounded-xl border-[#E1E8F0] bg-white py-0 shadow-[0_2px_8px_rgba(20,36,59,0.04)]"
                        aria-current={currentIndex === index ? "step" : undefined}
                      >
                        <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-[#E8EDF3] px-6 py-4 sm:px-7">
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFF5FF] text-sm font-bold text-[#425B7A]" aria-label={`Question ${index + 1}`}>
                              {index + 1}
                            </span>
                            <span className="rounded-full bg-[#E6F7F4] px-2.5 py-1 text-[10px] font-semibold text-[#08796F]">{questionKind}</span>
                            <span className="hidden rounded-md bg-[#EFF5FF] px-2.5 py-1.5 text-[10px] font-semibold text-[#425B7A] sm:inline-flex">Points: {question.points}</span>
                          </div>
                          <Button
                            type="button"
                            variant={marked ? "secondary" : "outline"}
                            size="sm"
                            aria-pressed={marked}
                            onClick={() => toggleReviewMark(question.id)}
                            className={cn(
                              "h-8 shrink-0 gap-1.5 border-[#D8E1E2] px-2.5 text-[11px]",
                              marked && "border-[#F6C9AE] bg-[#FFF2E9] text-[#B84A0A] hover:bg-[#FFE9DA]",
                            )}
                          >
                            {marked ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Flag className="h-3.5 w-3.5" />}
                            <span className="hidden sm:inline">{marked ? "Flagged" : "Flag for review"}</span>
                          </Button>
                        </CardHeader>
                        <QuestionMediaContext.Provider value={{ params: { questionId: question.id } }}>
                        <CardContent className="space-y-5 px-6 py-5 sm:px-7 sm:py-6">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            {question.type !== "ESSAY" && (
                              <span className="text-[10px] text-[#8492A3]">Select {question.quizType === "MULTIPLE_CHOICE" ? "one or more" : "one"} answer{question.quizType === "MULTIPLE_CHOICE" ? "s" : ""}</span>
                            )}
                          </div>
                          <div className="rounded-lg border border-[#E0EAF7] bg-[#EEF4FD] px-5 py-4 sm:px-6 sm:py-5">
                            <p className={cn(
                              "whitespace-pre-wrap text-[15px] leading-7 text-[#20334D]",
                              question.content.includes("\n") && "font-mono text-[13px] leading-6",
                            )}>
                              {renderQuestionContent(question.content)}
                            </p>
                          </div>
                          <QuestionAnswer
                            question={question}
                            answer={answers[question.id]}
                            onChange={(value) => setAnswers((previous) => ({ ...previous, [question.id]: value }))}
                          />
                        </CardContent>
                        </QuestionMediaContext.Provider>
                      </Card>
                    );
                  }) : supported ? (
                    <Card className="rounded-xl border-dashed border-[#D8E1E2] bg-white p-8 text-center text-sm text-[#71808C]">This section has no questions.</Card>
                  ) : (
                    <Card className="rounded-xl border-dashed border-[#D8E1E2] bg-white p-8 text-center">
                      <h3 className="text-sm font-semibold text-[#14243B]">This section is not ready yet</h3>
                      <p className="mt-2 text-sm leading-6 text-[#71808C]">
                        The {sectionName.toLowerCase()} taking experience is not available yet. Your other sections remain accessible.
                      </p>
                    </Card>
                  )}
                </section>
              );
            })}
          </div>

          {isTimeUp && (
            <p className="mt-3 flex items-center gap-2 text-xs font-medium text-[#BE3434]">
              <Clock3 className="h-4 w-4" /> Time is up.
            </p>
          )}
        </section>

        <aside className="flex min-h-[390px] flex-col gap-4 lg:sticky lg:top-[78px]">
          <Card className="gap-0 rounded-xl border-[#E1E8F0] bg-white py-0 shadow-[0_2px_8px_rgba(20,36,59,0.04)]">
            <CardHeader className="gap-3 px-5 pb-0 pt-5">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-bold text-[#14243B]">Question list</CardTitle>
                <span className="text-[10px] font-semibold text-[#536575]">{answeredCount} / {questions.length} completed</span>
              </div>
              <div
                className="h-1.5 overflow-hidden rounded-full bg-[#E8EEF5]"
                role="progressbar"
                aria-label="Answered question progress"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="h-full rounded-full bg-[#0E817B] transition-[width]" style={{ width: progress + "%" }} />
              </div>
            </CardHeader>
            <CardContent className="px-5 pb-5 pt-4">
              <div className="mb-4 grid grid-cols-2 gap-x-3 gap-y-2 text-[10px] text-[#536575]">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#BDEFE9]" /> Answered ({answeredElsewhere})
                </span>
                  <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#F37021]" /> Current ({currentQuestion ? 1 : 0})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm border border-[#D8E1E2] bg-[#F2F6FB]" /> Unanswered ({unansweredElsewhere})
                </span>
                <span className="flex items-center gap-1.5">
                  <Flag className="h-3 w-3 text-[#D95D12]" /> Flagged ({reviewCount})
                </span>
              </div>

              <div className="grid max-h-[360px] grid-cols-5 gap-2 overflow-y-auto pr-0.5 [scrollbar-width:thin]" role="region" aria-label="Question list">
                {questions.map((question, index) => {
                  const current = Boolean(currentQuestion) && currentIndex === index;
                  const answered = hasAnswer(answers[question.id]);
                  const marked = reviewQuestionIds.has(question.id);
                  return (
                    <Button
                      type="button"
                      key={question.id}
                      variant="outline"
                      onClick={() => navigateToQuestion(index)}
                      aria-label={"Go to question " + (index + 1) + (answered ? ", answered" : ", unanswered") + (marked ? ", flagged for review" : "")}
                      aria-current={current ? "step" : undefined}
                      className={cn(
                        "relative aspect-[1.25] h-auto min-w-0 rounded-md border p-0 text-[11px] font-semibold shadow-none transition-colors",
                        marked
                          ? current
                            ? "border-amber-600 bg-amber-300 text-amber-950 ring-2 ring-amber-500 hover:bg-amber-300"
                            : "border-amber-300 bg-amber-100 text-amber-900 hover:border-amber-400 hover:bg-amber-200"
                          : current
                            ? "border-[#D95D12] bg-[#F37021] text-white hover:bg-[#D95D12]"
                            : answered
                              ? "border-[#BDEFE9] bg-[#DDF8F4] text-[#08796F] hover:bg-[#C9F2EC]"
                              : "border-[#E1E8F0] bg-[#F2F6FB] text-[#52657D] hover:border-[#91ABC8] hover:bg-white",
                      )}
                    >
                      {String(index + 1).padStart(2, "0")}
                      {marked && (
                        <Flag className={cn(
                          "absolute -right-1 -top-1 h-3.5 w-3.5 rounded-sm bg-white p-0.5 text-amber-700 shadow-sm",
                          current && "text-amber-800",
                        )} />
                      )}
                    </Button>
                  );
                })}
              </div>

            </CardContent>
          </Card>

          <Card className="gap-0 rounded-xl border-[#E1E8F0] bg-white py-0 shadow-[0_2px_8px_rgba(20,36,59,0.04)]">
            <CardContent className="flex gap-3 px-4 py-4">
              <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-[#0E817B]" />
              <div>
                <p className="text-[11px] font-semibold text-[#20334D]">Your work is stored temporarily</p>
                <p className="mt-1 text-[10px] leading-4 text-[#71808C]">
                  Answers are stored on this page and have not been synced to the server.
                </p>
              </div>
            </CardContent>
          </Card>

          {violationPreviewStage === "EXAM" && faceFocusAnomalies.length > 0 && (
            <FaceFocusMonitor
              enabledAnomalies={faceFocusAnomalies}
                onAnomalyDetected={recordPreviewFaceMismatch}
              compact
              cameraStream={previewCameraStream}
              sharedCamera={faceFocusAnomalies.length > 0 || faceVerificationEnabled}
            />
          )}
          {violationPreviewStage === "EXAM" && previewFaceReference && previewCameraStream && (
            <FaceVerificationMonitor
              stream={previewCameraStream}
              reference={previewFaceReference}
              intervalSeconds={faceVerificationIntervalSeconds}
              faceMissingAnomalyEnabled={faceFocusAnomalies.includes("FACE_MISSING")}
              onMismatch={recordPreviewFaceMismatch}
            />
          )}
        </aside>
      </div>

      <footer className="mt-auto border-t border-[#E2E8F0] bg-white px-5 py-2.5 text-[10px] text-[#68798E]">
        <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center justify-between gap-3 px-2 lg:px-5">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#0E817B]" /> Status: In progress
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Keyboard className="h-3.5 w-3.5" />
            Shortcuts: <kbd className="rounded border border-[#DCE4ED] bg-[#F5F7FA] px-1 py-0.5 font-mono">A–D</kbd> select an answer
            <kbd className="ml-1 rounded border border-[#DCE4ED] bg-[#F5F7FA] px-1 py-0.5 font-mono">Ctrl + Enter</kbd> next question
          </span>
        </div>
      </footer>

      {(violationPreviewStage === "EXAM" || violationPreviewStage === "PAUSE_NOTICE") && (
        <>
          <ScreenExitWarning
            pauseNoticeVisible={violationPreviewStage === "PAUSE_NOTICE"}
            onPauseNoticeDismissed={pauseNoticeDismissed}
            onScreenExit={recordPreviewScreenExit}
          />
          <CopyPasteViolationGuard
            enabled={copyPastePreventionEnabled && violationPreviewStage === "EXAM"}
            onViolation={recordPreviewCopyPaste}
            successDescription="The action was blocked and logged locally for this preview."
          />
        </>
      )}
    </main>
    </>
  );
}
