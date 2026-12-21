import { QuestionMediaContext } from "@/features/testmanagement/components/QuestionMediaContext";
import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMonitoringAlerts } from "@/features/testmanagement/hooks/useMonitoringAlerts";
import type { AttemptApi } from "@/features/testmanagement/api/attempt.api";
import { AttemptFileSubmissionPage } from "@/features/testmanagement/pages/assessment/AssessmentExternalSubmissionPage";
import { AttemptFileSubmissionResult } from "@/features/testmanagement/components/AttemptFileSubmissionResult";
import {
  candidateAttemptMonitoringApi,
  type CandidateAttemptMonitoringApi,
} from "@/features/testmanagement/api/attempt-monitoring.api";
import { CodeRunProvider } from "@/features/testmanagement/components/exam/CodeRunContext";
import { ExamScreen } from "@/features/testmanagement/components/exam/ExamScreen";
import type { CopyPasteViolation } from "@/features/testmanagement/components/exam/CopyPasteViolationGuard";
import type { FaceFocusViolationEvent } from "@/features/testmanagement/components/exam/FaceFocusMonitor";
import {
  FaceVerificationEnrollment,
  type FaceMismatchViolationEvent,
} from "@/features/testmanagement/components/exam/FaceVerification";
import type { SubmitNotice } from "@/features/testmanagement/components/exam/SubmitReviewDialog";
import type { ScreenExitEvent } from "@/features/testmanagement/components/exam/ScreenExitWarning";
import { useForcedLightTheme } from "@/features/testmanagement/hooks/useForcedLightTheme";
import type {
  AttemptCodeRunRequest,
  AttemptDTO,
  AttemptQuestionDTO,
  FaceReferenceDTO,
  FaceVerificationSettingsDTO,
} from "@/features/testmanagement/types/attempt";
import type { FaceFocusAnomalyType } from "@/features/testmanagement/types/monitoring_config";
import type { MonitoringStartResponse } from "@/features/testmanagement/types/monitoring-session";
import type { ActivityEventRequest } from "@/features/testmanagement/types/monitoring-session";
import type { CandidateMonitoringStatusResponse } from "@/features/testmanagement/types/monitoring-session";
import type { ActivityEventResponse, MonitoringAlertMessage } from "@/features/testmanagement/types/monitoring-session";
import { PauseReviewPage, type PauseReviewView } from "@/features/testmanagement/components/exam/PauseReviewPage";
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
  startingTexts,
  textAnswersToSend,
  type TextAnswers,
} from "@/features/testmanagement/utils/attemptText";
import {
  shouldRetrySubmit,
  submitRetryDelay,
} from "@/features/testmanagement/utils/attemptSubmit";
import { Button } from "@/shared/components/ui/button";
import { ArrowLeft, TriangleAlert } from "lucide-react";
import { readLmsAccount } from "@/features/testmanagement/utils/lmsAccount";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { enterExamFullscreen } from "@/features/testmanagement/utils/examFullscreen";
import { useAttemptFullscreen } from "../hooks/useAttemptFullscreen";
import { Link } from "react-router-dom";
import { codeAnswersToSend, withStarterCode } from "@/features/testmanagement/utils/attemptCode";

const TEXT_SAVE_DELAY_MS = 500;
const COPY_PASTE_RETRY_DELAYS_MS = [250, 600];
const FACE_FOCUS_RETRY_DELAYS_MS = [250, 600, 1_200];
const CURRENT_ATTEMPT_STORAGE_PREFIX = "lms.current-attempt.";

function currentAttemptStorageKey(assessmentId: string) {
  return CURRENT_ATTEMPT_STORAGE_PREFIX + assessmentId;
}

function readCurrentAttemptId(assessmentId: string): string | null {
  try {
    return typeof window === "undefined"
      ? null
      : window.sessionStorage.getItem(currentAttemptStorageKey(assessmentId));
  } catch {
    return null;
  }
}

function rememberCurrentAttempt(assessmentId: string, attemptId: string) {
  try {
    window.sessionStorage.setItem(currentAttemptStorageKey(assessmentId), attemptId);
  } catch {
    // The exam can continue; the backend remains the source of truth for this attempt.
  }
}

function forgetCurrentAttempt(assessmentId: string, attemptId: string) {
  try {
    const key = currentAttemptStorageKey(assessmentId);
    if (window.sessionStorage.getItem(key) === attemptId) window.sessionStorage.removeItem(key);
  } catch {
    // Ignore unavailable browser storage.
  }
}

function persist(attemptId: string, content: DraftContent): DraftStatus {
  return saveDraft(browserStorage(), attemptId, content)
    ? "saved"
    : "unavailable";
}

function cameraAccessError(error: unknown): string {
  const name = (error as { name?: string } | null)?.name;
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "Camera access is required before entering this exam. Allow camera access in your browser and try again.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "A camera is required for this exam, but no camera was found on this device.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "A camera is required for this exam, but it is already in use by another app.";
  }
  return error instanceof Error && error.message
    ? error.message
    : "Camera access is required before entering this exam.";
}

function requiresCamera(settings: FaceVerificationSettingsDTO, attemptRequiresCamera = false): boolean {
  if (typeof settings.cameraRequired !== "boolean") {
    throw new Error("The server could not confirm the camera requirements. Reload the exam and try again.");
  }
  return settings.cameraRequired || settings.required || attemptRequiresCamera;
}

interface AttemptRunnerProps {
  assessmentId: string;
  api: AttemptApi;
  monitoringApi?: CandidateAttemptMonitoringApi;
  monitoringToken?: string | null;
  autoStart?: boolean;
  candidateName?: string;
  errorMessage?: (error: unknown, fallback: string) => string;
  onStarted?: (attempt: AttemptDTO) => void;
  onFinished?: (attempt: AttemptDTO) => void;
  onReturn?: () => void;
  returnLabel?: string;
  reportBasePath?: string;
}

export default function AttemptRunner({
  assessmentId,
  api,
  monitoringApi = candidateAttemptMonitoringApi,
  monitoringToken,
  autoStart = false,
  candidateName,
  errorMessage = getAssessmentErrorMessage,
  onStarted,
  onFinished,
  onReturn,
  returnLabel = "Back to my assessments",
  reportBasePath = "/attempts",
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
  const [monitoringFlow, setMonitoringFlow] = useState<"EXAM" | "PAUSE_NOTICE" | PauseReviewView>("EXAM");
  const [candidateMonitoring, setCandidateMonitoring] =
    useState<CandidateMonitoringStatusResponse | null>(null);
  const [monitoringSession, setMonitoringSession] =
    useState<MonitoringStartResponse | null>(null);
  const [monitoringSetupReady, setMonitoringSetupReady] = useState(true);
  const [monitoringSetupError, setMonitoringSetupError] = useState<string | null>(null);
  const [monitoringSocketConnected, setMonitoringSocketConnected] = useState(false);
  const [fullscreenError, setFullscreenError] = useState<string | null>(null);
  const [copyPasteRuleEnabled, setCopyPasteRuleEnabled] = useState(false);
  const [setupConfirmationRequired, setSetupConfirmationRequired] = useState(false);
  const [faceReference, setFaceReference] = useState<FaceReferenceDTO | null>(null);
  const [faceIdentityReady, setFaceIdentityReady] = useState(true);
  const [faceIdentityError, setFaceIdentityError] = useState<string | null>(null);
  const [faceVerificationError, setFaceVerificationError] = useState<string | null>(null);
  const [cameraPreflightError, setCameraPreflightError] = useState<string | null>(null);
  const [faceVerificationIntervalSeconds, setFaceVerificationIntervalSeconds] = useState(5);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [resolvingStart, setResolvingStart] = useState(false);
  const [cameraRetry, setCameraRetry] = useState(0);
  const [proctoringSyncFailed, setProctoringSyncFailed] = useState(false);
  const [departureSyncFailed, setDepartureSyncFailed] = useState(false);
  const departureHandler = useRef<(event: ScreenExitEvent) => Promise<boolean>>(async () => false);
  const deliverDeparture = useCallback((event: ScreenExitEvent) => departureHandler.current(event), []);
  const timeUpHandled = useRef(false);
  const saveTimer = useRef<number | null>(null);
  const latest = useRef<DraftContent>({ picked: {}, flagged: [], texts: {} });
  const monitoringStart = useRef<Promise<MonitoringStartResponse | null> | null>(null);
  const rejoinRecoveryStarted = useRef(false);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const autoStartTriggered = useRef(false);
  const antiCheatSettings = useRef<FaceVerificationSettingsDTO | null>(null);
  const policyFullscreenRequired = Boolean(attempt?.requireFullscreen);
  const fullscreen = useAttemptFullscreen(attempt, !!finished, endsAt, deliverDeparture, monitoringFlow !== "EXAM" || !monitoringSetupReady);
  const proctoringSnapshot = fullscreen.snapshot;

  const cameraStreamReady = Boolean(cameraStream?.getVideoTracks().some((track) => track.readyState === "live"));

  const ensureCameraReady = useCallback(async () => {
    const existingStream = cameraStreamRef.current;
    if (existingStream?.getVideoTracks().some((track) => track.readyState === "live")) {
      setCameraStream(existingStream);
      return existingStream;
    }

    existingStream?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    setCameraStream(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Camera access requires a supported browser and a secure connection (HTTPS or localhost).");
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
    });
    if (!stream.getVideoTracks().some((track) => track.readyState === "live")) {
      stream.getTracks().forEach((track) => track.stop());
      throw new Error("The camera did not start. Check your camera and try again.");
    }
    cameraStreamRef.current = stream;
    setCameraStream(stream);
    setFaceVerificationError(null);
    return stream;
  }, []);

  const preflightCamera = useCallback(async (required: boolean) => {
    setCameraPreflightError(null);
    if (!required) return true;
    try {
      await ensureCameraReady();
      return true;
    } catch (error) {
      setCameraPreflightError(cameraAccessError(error));
      setResolvingStart(false);
      return false;
    }
  }, [ensureCameraReady]);

  const adoptCandidateStatus = useCallback((status: CandidateMonitoringStatusResponse) => {
    setCandidateMonitoring(status);
    setMonitoringFlow((current) => {
      if (current === "PAUSE_NOTICE") return current;
      if (status.status === "FINISHED") return "CANCELLED";
      if (status.status === "PAUSED") return status.resumeApproved ? "APPROVED" : "WAITING";
      return current === "EXAM" ? current : "EXAM";
    });
  }, []);

  const loadAntiCheatSettings = useCallback(async () => {
    if (antiCheatSettings.current) return antiCheatSettings.current;
    try {
      const settings = await api.getFaceVerificationSettings(assessmentId);
      antiCheatSettings.current = settings;
      return settings;
    } catch {
      return null;
    }
  }, [api, assessmentId]);

  const prepareMonitoringSession = useCallback((data: AttemptDTO) => {
    setMonitoringSetupReady(false);
    setMonitoringSetupError(null);
    const sessionPromise = loadAntiCheatSettings().then(async (settings) => {
      if (settings?.monitoringEnabled === false && !data.faceVerificationRequired) {
        setMonitoringSession(null);
        return null;
      }
      const session = await monitoringApi.startMonitoring(data.id, {
        noticeDisplayedAt: data.startedAt ?? new Date().toISOString(),
      });
      if (session.status === "FINISHED") {
        throw new Error("The Anti-Cheat session for this attempt has already finished. Start a new attempt to continue.");
      }
      setMonitoringSession(session);
      if (session.status === "ACTIVE") {
        setMonitoringFlow((current) => current === "PAUSE_NOTICE" ? current : "EXAM");
      }
      setFaceVerificationIntervalSeconds(session.faceVerificationIntervalSeconds ?? faceVerificationIntervalSeconds);
      if (session.status === "PAUSED") {
        try {
          adoptCandidateStatus(await monitoringApi.getCandidateStatus(data.id));
        } catch {
          setMonitoringFlow("WAITING");
        }
      }
      return session;
    }).catch((error: unknown) => {
      setMonitoringSession(null);
      setMonitoringSetupError(errorMessage(error, "Anti-Cheat monitoring could not be started. The exam will stay locked until monitoring is ready."));
      return null;
    }).finally(() => setMonitoringSetupReady(true));
    monitoringStart.current = sessionPromise;
    return sessionPromise;
  }, [adoptCandidateStatus, errorMessage, faceVerificationIntervalSeconds, loadAntiCheatSettings, monitoringApi]);

  const activateAttempt = useCallback(async (data: AttemptDTO) => {
    setMonitoringSetupReady(false);
    rememberCurrentAttempt(assessmentId, data.id);
    const storage = browserStorage();
    purgeOldDrafts(storage, data.id);
    const restored = loadDraft(storage, data);
    const remainingSeconds = Math.max(0, data.remainingSeconds);
    timeUpHandled.current = false;
    setEndsAt(Date.now() + remainingSeconds * 1000);
    setLeft(remainingSeconds);
    setAttempt(data);
    setFaceVerificationError(null);
    if (data.faceVerificationRequired) {
      setFaceIdentityReady(false);
      setFaceIdentityError(null);
      try {
        setFaceReference(await api.getFaceReference(data.id));
      } catch (error) {
        const status = (error as { response?: { status?: number } })?.response?.status;
        setFaceReference(null);
        if (status === 404 && (data.status === "IN_PROGRESS" || data.status === "PREPARING")) {
          setFaceIdentityError(null);
        } else {
          setFaceIdentityError(errorMessage(error, "Could not restore your face reference. Reload the page and try again."));
        }
      } finally {
        setFaceIdentityReady(true);
      }
    } else {
      setFaceReference(null);
      setFaceIdentityReady(true);
    }
    setMonitoringSession(null);
    setMonitoringSetupError(null);
    setPicked(restored?.picked ?? startingAnswers(data));
    setTexts(withStarterCode(data.questions, restored?.texts ?? startingTexts(data)));
    setFlagged(new Set(restored?.flagged ?? []));
    setDraftStatus(storage === null ? "unavailable" : restored ? "saved" : "idle");
    setMonitoringFlow(data.status === "PAUSED" ? "WAITING" : "EXAM");

    void prepareMonitoringSession(data);
    onStarted?.(data);
  }, [api, assessmentId, errorMessage, onStarted, prepareMonitoringSession]);

  const restoreExamAfterRejoin = useCallback(async () => {
    if (rejoinRecoveryStarted.current) return;
    rejoinRecoveryStarted.current = true;
    try {
      const resumedAttempt = await api.start(assessmentId);
      if (resumedAttempt.status !== "IN_PROGRESS") {
        rejoinRecoveryStarted.current = false;
        setMonitoringFlow(resumedAttempt.status === "SUBMITTED" ? "CANCELLED" : "WAITING");
        return;
      }
      await activateAttempt(resumedAttempt);
      setMonitoringFlow("EXAM");
      setCandidateMonitoring((current) => current
        ? { ...current, status: "ACTIVE", resumeApproved: false }
        : current);
      rejoinRecoveryStarted.current = false;
    } catch {
      rejoinRecoveryStarted.current = false;
      setMonitoringFlow("APPROVED");
    }
  }, [activateAttempt, api, assessmentId]);

  const syncCandidateMonitoringStatus = useCallback(async (attemptId: string) => {
    const status = await monitoringApi.getCandidateStatus(attemptId);
    setCandidateMonitoring(status);

    if (status.status === "FINISHED") {
      setMonitoringFlow("CANCELLED");
    } else if (status.status === "PAUSED") {
      setMonitoringFlow((current) => {
        if (current === "PAUSE_NOTICE") return current;
        if (status.resumeApproved) return "APPROVED";
        return current === "EXAM" ? "PAUSE_NOTICE" : "WAITING";
      });
      if (attempt?.status !== "PAUSED") {
        try {
          const pausedAttempt = await api.start(assessmentId);
          if (pausedAttempt.status === "PAUSED") {
            setAttempt(pausedAttempt);
            setLeft(pausedAttempt.remainingSeconds);
            setEndsAt(Date.now() + pausedAttempt.remainingSeconds * 1000);
          }
        } catch {
          // The monitoring status still locks the exam; locally saved answers remain available.
        }
      }
    } else if (status.status === "ACTIVE" && monitoringFlow !== "EXAM") {
      await restoreExamAfterRejoin();
    }
    return status;
  }, [api, assessmentId, attempt?.status, monitoringApi, monitoringFlow, restoreExamAfterRejoin]);

  const reconcileActivityEvent = useCallback(async (
    session: MonitoringStartResponse,
    response: ActivityEventResponse,
    violationType: string,
  ) => {
    try {
      return await syncCandidateMonitoringStatus(session.attemptId);
    } catch {
      const decision = response.monitoringDecision;
      if (decision?.action === "PAUSE" && decision.newAttemptStatus === "PAUSED") {
        const status: CandidateMonitoringStatusResponse = {
          monitoringId: session.monitoringId,
          attemptId: session.attemptId,
          status: "PAUSED",
          resumeApproved: false,
          reviewDeadlineAt: null,
          violationType: response.signals[0]?.anomalyType ?? violationType,
          incidentLevel: response.riskEvaluation.overallLevel,
          cancellationReason: null,
        };
        setCandidateMonitoring(status);
        setMonitoringFlow("PAUSE_NOTICE");
        return status;
      }
      if (decision?.action === "DISQUALIFY") {
        const status: CandidateMonitoringStatusResponse = {
          monitoringId: session.monitoringId,
          attemptId: session.attemptId,
          status: "FINISHED",
          resumeApproved: false,
          reviewDeadlineAt: null,
          violationType: response.signals[0]?.anomalyType ?? violationType,
          incidentLevel: response.riskEvaluation.overallLevel,
          cancellationReason: decision.reason,
        };
        setCandidateMonitoring(status);
        setMonitoringFlow("CANCELLED");
        return status;
      }
      return null;
    }
  }, [syncCandidateMonitoringStatus]);

  const handleMonitoringAlert = useCallback((message: MonitoringAlertMessage) => {
    if (message.attemptId !== attempt?.id) return;
    if (message.eventType !== "ATTEMPT_STATUS_CHANGED" && message.eventType !== "SNAPSHOT") return;
    void syncCandidateMonitoringStatus(message.attemptId).catch(() => {
      // The REST fallback retries status synchronization while the socket is disconnected.
    });
  }, [attempt?.id, syncCandidateMonitoringStatus]);

  const candidateMonitoringToken = monitoringToken ?? (() => {
    try {
      return typeof window === "undefined" ? null : window.localStorage.getItem("token");
    } catch {
      return null;
    }
  })();

  useMonitoringAlerts({
    token: candidateMonitoringToken,
    monitoringIds: monitoringSession ? [monitoringSession.monitoringId] : [],
    enabled: Boolean(attempt && monitoringSession && monitoringSession.status !== "FINISHED"
      && monitoringFlow !== "CANCELLED"),
    onAlert: handleMonitoringAlert,
    onConnectionChange: setMonitoringSocketConnected,
  });

  const recordScreenExit = useCallback(
    async ({
      actionId,
      occurredAt,
      reason,
    }: ScreenExitEvent): Promise<boolean> => {
      if (monitoringFlow !== "EXAM") return false;
      const sessionPromise = monitoringStart.current;
      try {
        const session = await sessionPromise;
        if (!session) {
          if (antiCheatSettings.current?.monitoringEnabled === false) return false;
          throw new Error("The monitoring session is not ready to receive window violations.");
        }
        if (session.status !== "ACTIVE" || session.attemptId !== attempt?.id) return false;

        if (attempt) {
          const draft = latest.current;
          try {
            await api.save(attempt.id, [
              ...answersToSend(attempt.questions, startingAnswers(attempt), draft.picked),
              ...textAnswersToSend(attempt.questions, startingTexts(attempt), draft.texts),
              ...codeAnswersToSend(attempt.questions, startingTexts(attempt), draft.texts),
            ], proctoringSnapshot());
          } catch {
            // Keep the locally persisted draft and still record the violation event.
          }
        }

        const request = {
          eventKey: actionId,
          eventType: "TAB_SWITCH" as const,
          occurredAt,
          dataReliable: true,
          payload: {
            source: reason === "FULLSCREEN_EXIT" ? "fullscreenchange" as const : "visibilitychange" as const,
            actionId,
            visibilityState: reason === "FULLSCREEN_EXIT" ? "visible" as const : "hidden" as const,
          },
        };
        for (let retry = 0; ; retry += 1) {
          try {
            const eventResponse = await monitoringApi.postActivityEvent(session.monitoringId, request);
            const status = await reconcileActivityEvent(session, eventResponse, "SCREEN_EXIT");
            setDepartureSyncFailed(false);
            return status !== null && status.status !== "ACTIVE";
          } catch (error) {
            const status = (error as { response?: { status?: number } })?.response?.status;
            const delay = COPY_PASTE_RETRY_DELAYS_MS[retry];
            if ((status !== undefined && status < 500) || delay === undefined) throw error;
            await new Promise((resolve) => window.setTimeout(resolve, delay));
          }
        }
      } catch (error) {
        setDepartureSyncFailed(true);
        throw error;
      }
    },
    [api, attempt, monitoringApi, monitoringFlow, proctoringSnapshot, reconcileActivityEvent],
  );

  useEffect(() => { departureHandler.current = recordScreenExit; }, [recordScreenExit]);

  const recordCopyPaste = useCallback(
    async ({ eventKey, eventType, occurredAt }: CopyPasteViolation) => {
      if (monitoringFlow !== "EXAM") return;
      const session = await monitoringStart.current;
      if (
        !session ||
        session.status !== "ACTIVE" ||
        !(session.copyPastePreventionEnabled || antiCheatSettings.current?.copyPastePreventionEnabled === true) ||
        session.attemptId !== attempt?.id
      ) {
        throw new Error("The active monitoring session is not ready to record this event.");
      }

      const request = {
        eventKey,
        eventType,
        occurredAt,
        dataReliable: true,
        payload: {
          source: "clipboard" as const,
          actionId: eventKey,
        },
      };

      for (let retry = 0; ; retry += 1) {
        try {
          const response = await monitoringApi.postActivityEvent(session.monitoringId, request);
          await reconcileActivityEvent(session, response, eventType);
          return;
        } catch (error) {
          const status = (error as { response?: { status?: number } })?.response?.status;
          const delay = COPY_PASTE_RETRY_DELAYS_MS[retry];
          if ((status !== undefined && status < 500) || delay === undefined) {
            throw error;
          }
          await new Promise((resolve) => window.setTimeout(resolve, delay));
        }
      }
    },
    [attempt?.id, monitoringApi, monitoringFlow, reconcileActivityEvent],
  );

  const recordFaceFocusViolation = useCallback(
    async ({ eventKey, anomalyType, occurredAt }: FaceFocusViolationEvent | FaceMismatchViolationEvent) => {
      if (monitoringFlow !== "EXAM") return;
      const session = await monitoringStart.current;
      if (
        !session ||
        session.status !== "ACTIVE" ||
        session.attemptId !== attempt?.id ||
        !session.enabledFaceFocusAnomalies?.includes(anomalyType)
      ) {
        throw new Error("The active monitoring session is not ready to record this Face Focus event.");
      }

      const request: ActivityEventRequest = {
        eventKey,
        eventType: "FACE_FOCUS",
        occurredAt,
        dataReliable: true,
        payload: {
          source: "face_focus",
          actionId: eventKey,
          anomalyType,
        },
      };

      for (let retry = 0; ; retry += 1) {
        try {
          const response = await monitoringApi.postActivityEvent(session.monitoringId, request);
          await reconcileActivityEvent(session, response, anomalyType);
          return;
        } catch (error) {
          const status = (error as { response?: { status?: number } })?.response?.status;
          const delay = FACE_FOCUS_RETRY_DELAYS_MS[retry];
          if ((status !== undefined && status < 500) || delay === undefined) {
            throw error;
          }
          await new Promise((resolve) => window.setTimeout(resolve, delay));
        }
      }
    },
    [attempt?.id, monitoringApi, monitoringFlow, reconcileActivityEvent],
  );

  useEffect(() => {
    if (!attempt?.faceVerificationRequired || finished || cameraStreamReady) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setFaceVerificationError("Camera access requires a supported browser and a secure connection (HTTPS or localhost).");
      return;
    }
    let cancelled = false;
    void navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
    }).then((stream) => {
      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      cameraStreamRef.current = stream;
      setCameraStream(stream);
      setFaceVerificationError(null);
      setCameraPreflightError(null);
    }).catch((error: unknown) => {
      if (!cancelled) {
        const name = (error as { name?: string } | null)?.name;
        setFaceVerificationError(name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access in your browser and try again."
          : errorMessage(error, "Could not open the camera."));
      }
    });
    return () => { cancelled = true; };
  }, [attempt?.id, attempt?.faceVerificationRequired, cameraRetry, cameraStreamReady, errorMessage, finished]);

  useEffect(() => {
    if (!finished) return;
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    setCameraStream(null);
  }, [finished]);

  useEffect(() => () => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
  }, []);

  const cancelPendingSave = () => {
    if (saveTimer.current === null) return;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = null;
  };

  const start = useMutation({
    mutationFn: (operation: "prepare" | "start" | "restore") => {
      if (operation === "prepare") return api.prepare(assessmentId);
      if (operation === "restore") {
        const attemptId = readCurrentAttemptId(assessmentId);
        if (attemptId && api.getAttempt) return api.getAttempt(attemptId);
      }
      return api.start(assessmentId);
    },
    onSuccess: async (data) => {
      if (data.status === "PREPARING") {
        setAttempt(data);
        setFaceIdentityReady(false);
        setFaceIdentityError(null);
        setFaceVerificationError(null);
        try {
          setFaceReference(await api.getFaceReference(data.id));
        } catch (error) {
          const status = (error as { response?: { status?: number } })?.response?.status;
          if (status === 404) setFaceReference(null);
          else setFaceIdentityError(errorMessage(error, "Could not load your saved face reference."));
        } finally {
          setFaceIdentityReady(true);
        }
        return;
      }
      if (data.status !== "IN_PROGRESS" && data.status !== "PAUSED") {
        if (data.submitReason === "DISQUALIFIED") {
          monitoringStart.current = null;
          clearDraft(browserStorage(), data.id);
          setAttempt(data);
          setMonitoringFlow("CANCELLED");
          setCandidateMonitoring({
            monitoringId: "",
            attemptId: data.id,
            status: "FINISHED",
            resumeApproved: false,
            reviewDeadlineAt: null,
            violationType: null,
            incidentLevel: null,
            cancellationReason: "This attempt was disqualified and cannot be reopened.",
          });
          void monitoringApi.getCandidateStatus(data.id)
            .then(setCandidateMonitoring)
            .catch(() => undefined);
          return;
        }
        forgetCurrentAttempt(assessmentId, data.id);
        const storage = browserStorage();
        monitoringStart.current = null;
        clearDraft(storage, data.id);
        setFinished(data);
        onFinished?.(data);
        return;
      }
      setSetupConfirmationRequired(false);
      await activateAttempt(data);
    },
    onSettled: () => setResolvingStart(false),
  });

  const begin = useMutation({
    mutationFn: () => {
      if (!attempt) throw new Error("Attempt is not available.");
      return api.begin(attempt.id);
    },
    onSuccess: async (data) => {
      setSetupConfirmationRequired(false);
      await activateAttempt(data);
    },
    onSettled: () => setResolvingStart(false),
  });

  const startExam = useCallback(async () => {
    setFullscreenError(null);
    setFaceVerificationError(null);
    setCameraPreflightError(null);
    setResolvingStart(true);
    try {
      let settings = antiCheatSettings.current;
      if (policyFullscreenRequired && !document.fullscreenElement) {
        await enterExamFullscreen();
      }
      if (!settings) {
        settings = await api.getFaceVerificationSettings(assessmentId);
        antiCheatSettings.current = settings;
        setCopyPasteRuleEnabled(settings.copyPastePreventionEnabled === true);
      }
      setCopyPasteRuleEnabled(settings.copyPastePreventionEnabled === true);
      setFaceVerificationIntervalSeconds(settings.intervalSeconds || 5);
      const cameraRequired = requiresCamera(settings, Boolean(attempt?.faceVerificationRequired));
      if (!(await preflightCamera(cameraRequired))) return;

      const currentAttemptId = readCurrentAttemptId(assessmentId);
      if (currentAttemptId && api.getAttempt) {
        setSetupConfirmationRequired(false);
        start.mutate("restore");
        return;
      }

      if (autoStart) {
        setSetupConfirmationRequired(false);
        start.mutate("start");
        return;
      }
      if (attempt?.status === "PREPARING") {
        if (!faceReference) {
          setFaceVerificationError("Register your face before starting the exam.");
          setResolvingStart(false);
          return;
        }
        begin.mutate();
        return;
      }
      if (settings.required) {
        setSetupConfirmationRequired(false);
        start.mutate("prepare");
        return;
      }
      setSetupConfirmationRequired(false);
      start.mutate("start");
    } catch (error) {
      setFullscreenError(errorMessage(error, "Could not prepare face verification or start the exam."));
      setResolvingStart(false);
    }
  }, [api, assessmentId, attempt, autoStart, begin, errorMessage, faceReference, preflightCamera, start]);

  const rejoin = useMutation({
    mutationFn: () => {
      if (!attempt) throw new Error("Attempt is not available.");
      return monitoringApi.rejoin(attempt.id);
    },
    onSuccess: async (status) => {
      setCandidateMonitoring(status);
      if (status.status === "ACTIVE") {
        await restoreExamAfterRejoin();
      } else {
        adoptCandidateStatus(status);
      }
    },
    onError: () => {
      if (!attempt) return;
      void syncCandidateMonitoringStatus(attempt.id)
        .catch(() => undefined);
    },
  });

  const rejoinExam = useCallback(async () => {
    setFullscreenError(null);
    setCameraPreflightError(null);
    try {
      let settings = antiCheatSettings.current;
      if (!settings) {
        settings = await api.getFaceVerificationSettings(assessmentId);
        antiCheatSettings.current = settings;
        setCopyPasteRuleEnabled(settings.copyPastePreventionEnabled === true);
      }
      if (attempt?.requireFullscreen && !document.fullscreenElement) {
        await enterExamFullscreen();
      }
      setFaceVerificationIntervalSeconds(settings.intervalSeconds || 5);
      if (!(await preflightCamera(requiresCamera(settings, Boolean(attempt?.faceVerificationRequired))))) return;
      rejoin.mutate();
    } catch (error) {
      setFullscreenError(error instanceof Error ? error.message : "Full-screen mode is required to rejoin the exam.");
    }
  }, [api, assessmentId, attempt?.faceVerificationRequired, attempt?.requireFullscreen, preflightCamera, rejoin]);

  const submit = useMutation({
    mutationFn: () => {
      const current = attempt as AttemptDTO;
      if (monitoringFlow !== "EXAM" || current.status !== "IN_PROGRESS") {
        throw new Error("This attempt cannot be submitted while it is paused or closed.");
      }
      return api.submit(current.id, [
        ...answersToSend(current.questions, startingAnswers(current), picked),
        ...textAnswersToSend(current.questions, startingTexts(current), texts),
        ...codeAnswersToSend(current.questions, startingTexts(current), texts),
      ], proctoringSnapshot());
    },
    retry: (failureCount, error) =>
      shouldRetrySubmit(failureCount, error, endsAt, Date.now()),
    retryDelay: submitRetryDelay,
    onSuccess: (data) => {
      cancelPendingSave();
      clearDraft(browserStorage(), data.id);
      if (data.submitReason !== "DISQUALIFIED") forgetCurrentAttempt(assessmentId, data.id);
      setFinished(data);
      onFinished?.(data);
    },
  });

  const submitCurrentAttempt = useCallback(() => {
    if (!attempt || attempt.status !== "IN_PROGRESS" || monitoringFlow !== "EXAM" || submit.isPending) return;
    submit.mutate();
  }, [attempt, monitoringFlow, submit]);

  const hasAnswers =
    Object.values(picked).some((ids) => ids.length > 0) ||
    (attempt !== null && (
      textAnswersToSend(attempt.questions, startingTexts(attempt), texts).length > 0 ||
      codeAnswersToSend(attempt.questions, startingTexts(attempt), texts).length > 0
    ));

  useEffect(() => {
    if (!attempt || finished || attempt.status !== "IN_PROGRESS") return;
    let busy = false;
    let lastSaved = "";
    let disposed = false;
    const sync = async () => {
      if (busy || Date.now() >= endsAt) return;
      const stats = proctoringSnapshot();
      const signature = JSON.stringify(stats);
      if (stats.warningCount === 0 || signature === lastSaved) return;
      busy = true;
      try {
        await api.save(attempt.id, [], stats);
        lastSaved = signature;
        if (!disposed) setProctoringSyncFailed(false);
      } catch {
        if (!disposed) setProctoringSyncFailed(true);
      } finally {
        busy = false;
      }
    };
    const timer = window.setInterval(() => { void sync(); }, 5000);
    return () => { disposed = true; window.clearInterval(timer); };
  }, [api, attempt, endsAt, finished, proctoringSnapshot]);

  useEffect(() => {
    if (autoStart && !autoStartTriggered.current) {
      autoStartTriggered.current = true;
      // Resolve Anti-Cheat requirements first. Assessments without monitoring can
      // start immediately; when fullscreen is required, startExam presents the
      // explicit user-gesture step before activating the exam.
      void startExam();
    }
  }, [autoStart, startExam]);

  useEffect(() => {
    if (!attempt || !endsAt || finished || monitoringFlow !== "EXAM") return;
    const timer = window.setInterval(
      () => setLeft(secondsLeft(endsAt, Date.now())),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [attempt, finished, endsAt, monitoringFlow]);

  useEffect(() => {
    if (!attempt || !monitoringSession || finished || monitoringFlow === "CANCELLED") return;
    if (monitoringFlow === "EXAM" && monitoringSocketConnected) return;
    let active = true;
    let requestInFlight = false;

    const refreshStatus = async () => {
      if (requestInFlight) return;
      requestInFlight = true;
      try {
        if (active) await syncCandidateMonitoringStatus(attempt.id);
      } catch {
        // The Backend remains authoritative; retry while STOMP is unavailable or the attempt is paused.
      } finally {
        requestInFlight = false;
      }
    };

    void refreshStatus();
    const timer = window.setInterval(() => void refreshStatus(), 2000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [attempt, finished, monitoringFlow, monitoringSession, monitoringSocketConnected, syncCandidateMonitoringStatus]);

  useEffect(() => {
    if (attempt && endsAt && (attempt.status === "IN_PROGRESS" || attempt.status === "PAUSED")
      && !finished && monitoringFlow === "EXAM" && left === 0 && !timeUpHandled.current) {
      timeUpHandled.current = true;
      submitCurrentAttempt();
    }
  }, [attempt, endsAt, finished, left, monitoringFlow, submitCurrentAttempt]);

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

  const signedInStudent = readLmsAccount() !== null;
  const backButton = onReturn && signedInStudent ? (
    <Button type="button" variant="outline" className="mt-4" onClick={onReturn}>
      <ArrowLeft className="h-4 w-4" /> {returnLabel}
    </Button>
  ) : null;

  if (finished?.fileSubmission) {
    return <AttemptFileSubmissionResult key={finished.id} attempt={finished} api={api}
      onReturn={onReturn} returnLabel={returnLabel} />;
  }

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
          {finished.reportAvailable && <p className="mt-6 border-t border-slate-200 pt-5 text-sm text-slate-600">
            View the complete report for this assessment.{" "}
            <Link to={`${reportBasePath}/${finished.id}/report`} className="font-semibold text-blue-700 hover:underline">View report →</Link>
          </p>}
        </div>
      </main>
    );
  }

  const departureFailure = departureSyncFailed ? (
    <p role="alert" className="px-4 py-2 text-sm text-destructive">The window violation could not be sent to monitoring. Your answers remain on this device. Reconnect and reload to retry, or contact your examiner.</p>
  ) : null;

  const fullscreenWarning = (
    <Dialog open={fullscreen.enabled && fullscreen.warningOpen}
      onOpenChange={(open) => { if (!open) fullscreen.dismissWarning(); }}>
      <DialogContent role="alertdialog" className="gap-0 overflow-hidden p-0 sm:max-w-lg"
        overlayClassName="bg-black/50 backdrop-blur-none"
        onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader className="items-center px-6 pb-6 pt-8 text-center">
          <div className="mb-3 flex size-14 items-center justify-center rounded-full bg-red-100 text-red-600">
            <TriangleAlert className="size-8" />
          </div>
          <DialogTitle className="text-2xl font-bold text-red-700">Warning</DialogTitle>
          <DialogDescription className="mt-3 text-base leading-7 text-slate-700">
            You left the exam window. A window warning has been recorded.
            Please return to the exam. Your timer is still running.
          </DialogDescription>
          {fullscreen.error && <p role="alert" className="mt-3 text-sm text-red-700">{fullscreen.error}</p>}
          {departureFailure}
        </DialogHeader>
        <DialogFooter className="mx-0 mb-0 px-6 py-4 sm:justify-center">
          <Button className="min-w-40" onClick={() => {
            if (fullscreen.needsFullscreen) void fullscreen.enterFullscreen();
            else fullscreen.dismissWarning();
          }}>
            {fullscreen.needsFullscreen ? "Return to fullscreen" : "Continue exam"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  if (fullscreen.needsFullscreen && attempt) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <div className="rounded-md border border-slate-200 bg-white p-8">
          <h1 className="text-xl font-bold text-slate-900">Fullscreen required</h1>
          <p className="mt-3 text-slate-600">Enter fullscreen to view your questions. Your exam timer keeps running.</p>
          {fullscreen.error && <p role="alert" className="mt-4 text-red-600">{fullscreen.error}</p>}
          <Button className="mt-6" onClick={() => { void fullscreen.enterFullscreen(); }}>Enter fullscreen</Button>
          <div>{backButton}</div>
        </div>
        {departureFailure}{fullscreenWarning}
      </main>
    );
  }

  if (attempt?.faceVerificationRequired && (attempt.status === "PREPARING" || (attempt.status === "IN_PROGRESS" && (!faceIdentityReady || (!faceReference && !faceIdentityError))))) {
    if (!faceIdentityReady) {
      return (
        <main className="mx-auto max-w-xl p-8" role="status" aria-live="polite">
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-600">Restoring your face reference…</div>
        </main>
      );
    }
    return (
      <div className="min-h-screen bg-[#F5F7FB]">
        <FaceVerificationEnrollment
          stream={cameraStream}
          reference={faceReference}
          error={cameraPreflightError ?? faceVerificationError ?? faceIdentityError}
          onRetryCamera={() => {
            setCameraPreflightError(null);
            setFaceVerificationError(null);
            setCameraRetry((value) => value + 1);
          }}
          onStart={attempt.status === "PREPARING" ? () => {
            begin.reset();
            begin.mutate();
          } : undefined}
          canStart={cameraStreamReady}
          isStarting={begin.isPending || resolvingStart}
          onRegister={async (embedding, modelVersion) => {
            const saved = await api.registerFaceReference(attempt.id, embedding, modelVersion);
            setFaceReference(saved);
            setFaceIdentityError(null);
            setFaceVerificationError(null);
          }}
        />
        <div className="mx-auto -mt-2 max-w-3xl px-5 pb-8 sm:px-8">
          {fullscreenError && <p className="mb-3 text-sm text-red-600" role="alert">{fullscreenError}</p>}
          {begin.isError && <p className="mb-3 text-sm text-red-600" role="alert">{errorMessage(begin.error, "Could not start the exam.")}</p>}
          {backButton}
        </div>
      </div>
    );
  }

  if (attempt?.faceVerificationRequired && !faceIdentityReady) {
    return (
      <main className="mx-auto max-w-xl p-8" role="status" aria-live="polite">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-600">Restoring your face verification…</div>
      </main>
    );
  }

  if (attempt?.faceVerificationRequired && faceIdentityError) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <div className="rounded-xl border border-red-200 bg-white p-8">
          <h1 className="text-xl font-bold text-slate-900">Face Verification unavailable</h1>
          <p className="mt-3 text-sm text-red-700" role="alert">{faceIdentityError}</p>
          <Button className="mt-5" onClick={() => {
            setFaceIdentityError(null);
            setFaceIdentityReady(false);
            void api.getFaceReference(attempt.id).then((reference) => {
              setFaceReference(reference);
              setFaceIdentityReady(true);
            }).catch((error: unknown) => {
              setFaceIdentityError(errorMessage(error, "Could not restore your face reference."));
              setFaceIdentityReady(true);
            });
          }}>Retry</Button>
          <div>{backButton}</div>
        </div>
      </main>
    );
  }

  if (attempt && monitoringSetupError) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <section className="rounded-xl border border-rose-200 bg-white p-8" role="alertdialog" aria-labelledby="monitoring-setup-error-title">
          <h1 id="monitoring-setup-error-title" className="text-xl font-bold text-slate-900">Anti-Cheat monitoring could not be started</h1>
          <p className="mt-3 text-sm text-rose-700" role="alert">{monitoringSetupError}</p>
          <Button className="mt-5" disabled={!monitoringSetupReady} onClick={() => void prepareMonitoringSession(attempt)}>
            {monitoringSetupReady ? "Retry monitoring setup" : "Connecting..."}
          </Button>
          <div>{backButton}</div>
        </section>
      </main>
    );
  }

  if (attempt && monitoringFlow !== "EXAM" && monitoringFlow !== "PAUSE_NOTICE") {
    return (
      <PauseReviewPage
        view={monitoringFlow}
        assessmentTitle={attempt.assessmentTitle}
        candidateName={candidateName}
        remainingExamSeconds={left}
        violationType={candidateMonitoring?.violationType ?? null}
        incidentLevel={candidateMonitoring?.incidentLevel ?? null}
        reviewDeadlineAt={candidateMonitoring?.reviewDeadlineAt ?? null}
        cancellationReason={candidateMonitoring?.cancellationReason ?? null}
        rejoining={rejoin.isPending}
        rejoinError={cameraPreflightError ?? fullscreenError ?? (rejoin.isError
          ? errorMessage(rejoin.error, "Could not rejoin the exam. Please try again.")
          : null)}
        onRejoin={() => void rejoinExam()}
      />
    );
  }

  if (
    attempt &&
    monitoringFlow === "EXAM" &&
    !monitoringSetupReady
  ) {
    return (
      <main className="mx-auto max-w-xl p-8" role="status" aria-live="polite">
        <div className="rounded-md border border-slate-200 bg-white p-8 text-center text-slate-600">
          Preparing the monitored exam...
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
    const fullScreenStartError = fullscreenError && (
      <p role="alert" className="mt-4 text-sm text-red-600">{fullscreenError}</p>
    );

    if (autoStart) {
      if (cameraPreflightError) {
        return (
          <main className="mx-auto max-w-xl p-8">
            <div className="rounded-md border border-red-200 bg-white p-8">
              <h1 className="text-xl font-bold text-slate-900">Camera access required</h1>
              <p className="mt-3 text-sm text-red-700" role="alert">{cameraPreflightError}</p>
              <p className="mt-3 text-sm text-slate-600">You cannot enter this exam until the required camera is available.</p>
              <Button className="mt-6" disabled={start.isPending || resolvingStart} onClick={() => void startExam()}>
                {resolvingStart ? "Checking camera…" : "Retry camera access"}
              </Button>
            </div>
          </main>
        );
      }
      return (
        <main className="mx-auto max-w-xl p-8">
          <div className="rounded-md border border-slate-200 bg-white p-8">
            {start.isError ? (
              <>
                <h1 className="text-xl font-bold text-slate-900">
                  We could not open your exam
                </h1>
                {startError}
                {fullScreenStartError}
                <Button className="mt-6" disabled={start.isPending || resolvingStart} onClick={() => void startExam()}>
                  {policyFullscreenRequired && !document.fullscreenElement
                    ? "Enter full screen and try again"
                    : "Try again"}
                </Button>
              </>
            ) : (
              <>
                <p className="text-slate-600">
                  {policyFullscreenRequired && setupConfirmationRequired
                    ? "This assessment requires full-screen mode before the exam can start."
                    : "Continue to exam setup when you are ready."}
                </p>
                {fullScreenStartError}
                {(setupConfirmationRequired || fullscreenError) && (
                  <Button className="mt-6" disabled={start.isPending || resolvingStart} onClick={() => void startExam()}>
                    {resolvingStart
                      ? (policyFullscreenRequired ? "Entering full screen…" : "Preparing your exam…")
                      : policyFullscreenRequired && !document.fullscreenElement
                        ? "Enter full screen and continue"
                        : "Continue to exam setup"}
                  </Button>
                )}
              </>
            )}
            <div>{backButton}</div>
          </div>
        </main>
      );
    }

    return (
      <main className="mx-auto max-w-xl p-8">
        <div className="rounded-md border border-slate-200 bg-white p-8">
          <h1 className="text-xl font-bold text-slate-900">Start the exam</h1>
          <p className="mt-3 text-slate-600">
            Continue to exam setup. If This assessment requires full-screen mode, the setup will ask you to enter it before starting. If Face Verification is enabled, you will register your face before starting.
          </p>
          {cameraPreflightError && <p className="mt-4 text-sm text-red-700" role="alert">{cameraPreflightError} You must allow camera access before entering the exam.</p>}
          {startError}
          {fullScreenStartError}
          <Button
            className="mt-6"
            disabled={start.isPending || resolvingStart}
            onClick={() => void startExam()}
          >
            {start.isPending || resolvingStart
              ? (policyFullscreenRequired ? "Entering full screen…" : "Preparing your exam...")
              : cameraPreflightError
                ? "Retry camera access"
                : policyFullscreenRequired && !document.fullscreenElement
                  ? "Enter full screen and continue"
                  : "Continue"}
          </Button>
          <div>{backButton}</div>
        </div>
      </main>
    );
  }

  const choose = (question: AttemptQuestionDTO, optionId: string) => {
    if (submit.isPending || monitoringFlow !== "EXAM") return;
    const next = pickOption(question, picked, optionId);
    setPicked(next);
    setDraftStatus(
      persist(attempt.id, { picked: next, flagged: [...flagged], texts }),
    );
  };

  const toggleFlag = (questionId: string) => {
    if (monitoringFlow !== "EXAM") return;
    const next = new Set(flagged);
    if (!next.delete(questionId)) next.add(questionId);
    setFlagged(next);
    setDraftStatus(persist(attempt.id, { picked, flagged: [...next], texts }));
  };

  const changeText = (question: AttemptQuestionDTO, value: string) => {
    if (submit.isPending || monitoringFlow !== "EXAM") return;
    setTexts({ ...texts, [question.id]: value });
    cancelPendingSave();
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null;
      setDraftStatus(persist(attempt.id, latest.current));
    }, TEXT_SAVE_DELAY_MS);
  };

  const runCode = (questionId: string, request: AttemptCodeRunRequest) =>
    api.runCode(attempt.id, questionId, request);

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

  if (attempt.fileSubmission) {
    return <>
      {departureFailure}{fullscreenWarning}
      <AttemptFileSubmissionPage key={attempt.id} attempt={attempt} api={api} secondsLeft={left}
        submitting={submit.isPending} onSubmit={submitCurrentAttempt} notice={describeSubmit()} />
    </>;
  }
  const dismissPauseNotice = () => {
    if (candidateMonitoring?.status === "FINISHED") {
      setMonitoringFlow("CANCELLED");
    } else if (candidateMonitoring?.status === "PAUSED") {
      setMonitoringFlow(candidateMonitoring.resumeApproved ? "APPROVED" : "WAITING");
    } else {
      setMonitoringFlow("WAITING");
    }
  };

  return (
    <>
    {proctoringSyncFailed && (
      <p role="status" className="bg-amber-50 px-4 py-2 text-sm text-amber-800">
        Window statistics have not synced yet. We will retry automatically.
      </p>
    )}
    <CodeRunProvider run={runCode}>
    <QuestionMediaContext.Provider value={{ params: { attemptId: attempt.id }, guest: reportBasePath.startsWith("/exam/") }}>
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
      locked={submit.isPending || monitoringFlow !== "EXAM"}
      monitoringPaused={monitoringFlow === "PAUSE_NOTICE"}
      onPauseNoticeDismissed={dismissPauseNotice}
      submitPaused={submit.isPaused}
      submitNotice={describeSubmit()}
      onPick={choose}
      onText={changeText}
      onToggleFlag={toggleFlag}
      onSubmit={submitCurrentAttempt}
      copyPasteProtectionEnabled={Boolean(
        monitoringFlow === "EXAM" &&
        monitoringSession?.status === "ACTIVE" &&
        (monitoringSession.copyPastePreventionEnabled || copyPasteRuleEnabled),
      )}
      onCopyPasteViolation={recordCopyPaste}
      faceFocusAnomalies={(monitoringSession?.enabledFaceFocusAnomalies ?? [])
        .filter((anomaly): anomaly is FaceFocusAnomalyType => anomaly !== "FACE_MISMATCH")}
      onFaceFocusViolation={recordFaceFocusViolation}
      cameraStream={cameraStream}
      faceVerificationReference={attempt.faceVerificationRequired ? faceReference : null}
      faceVerificationIntervalSeconds={monitoringSession?.faceVerificationIntervalSeconds ?? faceVerificationIntervalSeconds}
      faceMissingAnomalyEnabled={monitoringSession?.enabledFaceFocusAnomalies?.includes("FACE_MISSING") ?? false}
      onFaceMismatch={recordFaceFocusViolation}
    />
    </QuestionMediaContext.Provider>
    </CodeRunProvider>
    {departureFailure}{fullscreenWarning}
    </>
  );
}
