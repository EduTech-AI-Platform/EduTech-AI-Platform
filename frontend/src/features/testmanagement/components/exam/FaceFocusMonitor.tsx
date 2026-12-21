import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Ban, Camera, Check, CircleUserRound, LoaderCircle, ShieldCheck, Users } from "lucide-react";
import type { FaceLandmarker, NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { FaceFocusAnomalyType } from "@/features/testmanagement/types/monitoring_config";
import { Button } from "@/shared/components/ui/button";

type FaceFocusAnomaly = FaceFocusAnomalyType;
type MonitorStage = "idle" | "loading" | "running" | "error";
type HeadPose = { yaw: number; pitch: number };
export interface FaceFocusViolationEvent {
  eventKey: string;
  anomalyType: FaceFocusAnomalyType;
  occurredAt: string;
}

interface FaceFocusMonitorProps {
  enabledAnomalies: FaceFocusAnomalyType[];
  onAnomalyDetected?: (event: FaceFocusViolationEvent) => Promise<void>;
  compact?: boolean;
  cameraStream?: MediaStream | null;
  sharedCamera?: boolean;
  showPreview?: boolean;
}

const ANOMALY_HOLD_MS: Record<FaceFocusAnomaly, number> = {
  MULTIPLE_FACES: 0,
  FACE_MISSING: 1_200,
  HEAD_TURN: 750,
};
const HEAD_YAW_THRESHOLD = 0.2;
const HEAD_PITCH_THRESHOLD = 0.14;
const CALIBRATION_FRAMES = 15;

function estimateHeadPose(landmarks: NormalizedLandmark[]): HeadPose | null {
  const nose = landmarks[1];
  const leftEye = landmarks[33];
  const rightEye = landmarks[263];
  const chin = landmarks[152];
  if (!nose || !leftEye || !rightEye || !chin) return null;

  const eyeSpan = Math.abs(rightEye.x - leftEye.x);
  const faceHeight = chin.y - (leftEye.y + rightEye.y) / 2;
  if (eyeSpan < 0.04 || faceHeight < 0.08) return null;

  const eyeCenterX = (leftEye.x + rightEye.x) / 2;
  const eyeCenterY = (leftEye.y + rightEye.y) / 2;
  return {
    yaw: (nose.x - eyeCenterX) / eyeSpan,
    pitch: (nose.y - eyeCenterY) / faceHeight,
  };
}

function hasCredibleFaceGeometry(landmarks: NormalizedLandmark[]): boolean {
  const forehead = landmarks[10];
  const leftEye = landmarks[33];
  const rightEye = landmarks[263];
  const nose = landmarks[1];
  const leftMouth = landmarks[61];
  const upperLip = landmarks[13];
  const lowerLip = landmarks[14];
  const rightMouth = landmarks[291];
  const chin = landmarks[152];
  const leftCheek = landmarks[234];
  const rightCheek = landmarks[454];
  const keyPoints = [forehead, leftEye, rightEye, nose, leftMouth, upperLip, lowerLip, rightMouth, chin, leftCheek, rightCheek];

  if (keyPoints.some((point) => !point || !Number.isFinite(point.x) || !Number.isFinite(point.y)
    || point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1)) {
    return false;
  }

  const eyeSpan = Math.abs(rightEye.x - leftEye.x);
  const faceWidth = Math.abs(rightCheek.x - leftCheek.x);
  const faceHeight = chin.y - forehead.y;
  const mouthWidth = Math.abs(rightMouth.x - leftMouth.x);
  const eyeCenterX = (leftEye.x + rightEye.x) / 2;
  const eyeCenterY = (leftEye.y + rightEye.y) / 2;
  const mouthCenterX = (leftMouth.x + rightMouth.x) / 2;
  const mouthCenterY = (upperLip.y + lowerLip.y) / 2;

  if (eyeSpan < 0.04 || faceHeight < 0.08
    || faceWidth < eyeSpan * 1.1 || faceWidth > eyeSpan * 5
    || faceHeight / eyeSpan < 0.8 || faceHeight / eyeSpan > 4.5
    || mouthWidth < eyeSpan * 0.2 || mouthWidth > eyeSpan * 1.6) {
    return false;
  }

  return Math.abs(leftEye.y - rightEye.y) <= eyeSpan * 0.45
    && Math.abs(nose.x - eyeCenterX) <= eyeSpan * 0.4
    && nose.y > eyeCenterY
    && nose.y < mouthCenterY
    && Math.abs(mouthCenterX - eyeCenterX) <= eyeSpan * 0.5
    && mouthCenterY < chin.y;
}

function cameraErrorMessage(error: unknown): string {
  const name = (error as { name?: string } | null)?.name;
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "Camera permission was denied. Allow camera access in your browser and try again.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No camera was found on this device.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "The camera is already in use by another app. Close it and try again.";
  }
  if (error instanceof Error && error.message) return error.message;
  return "Could not start face monitoring. Check camera access and try again.";
}

const anomalyCopy: Record<FaceFocusAnomaly, { title: string; detail: string }> = {
  MULTIPLE_FACES: {
    title: "Multiple faces detected",
    detail: "Keep only the candidate in the camera frame.",
  },
  FACE_MISSING: {
    title: "Face not visible",
    detail: "Uncover the camera or move your face back into the frame.",
  },
  HEAD_TURN: {
    title: "Head turn detected",
    detail: "Keep your head facing the screen.",
  },
};

function createFaceFocusEventKey() {
  const id = globalThis.crypto?.randomUUID?.()
    ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `face-focus-${id}`;
}

function FaceFocusAlertPopup({ anomaly }: { anomaly: FaceFocusAnomaly }) {
  const alert = anomalyCopy[anomaly];
  const popupLayer = anomaly === "MULTIPLE_FACES" ? "z-[123]" : "z-[120]";

  return (
    <div
      className={`fixed inset-0 ${popupLayer} flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[5px]`}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="face-focus-alert-title"
      aria-describedby="face-focus-alert-detail"
    >
      <section className="max-h-[calc(100dvh-2rem)] w-full max-w-[836px] overflow-y-auto rounded-[24px] bg-gradient-to-br from-[#ea580c] via-[#c2410c] to-[#9a3412] px-6 py-9 text-center text-white shadow-[0_28px_90px_rgba(194,65,12,0.45)] sm:px-12 sm:py-12">
        <div className="mx-auto flex size-28 items-center justify-center rounded-full border border-white/20 bg-white/10 shadow-inner shadow-white/10 sm:size-[142px]">
          <Ban className="size-16 stroke-[2.5] sm:size-[82px]" aria-hidden="true" />
        </div>
        <p className="mt-5 text-sm font-bold tracking-[0.24em] text-white/85 sm:mt-6 sm:text-xl">
          FACE FOCUS ALERT
        </p>
        <h2 id="face-focus-alert-title" className="mt-3 text-3xl font-extrabold leading-tight sm:text-5xl">
          {alert.title}
        </h2>
        <p id="face-focus-alert-detail" className="mx-auto mt-5 max-w-2xl text-base leading-7 text-white/90 sm:text-lg">
          {alert.detail}
        </p>
        <p className="mx-auto mt-7 w-fit rounded-md bg-white/20 px-5 py-3 text-sm font-semibold tracking-wide text-white/95 sm:mt-9 sm:text-lg">
          ALERT · PLEASE CORRECT YOUR POSITION
        </p>
      </section>
    </div>
  );
}

export function FaceFocusMonitor({
  enabledAnomalies,
  onAnomalyDetected,
  compact = false,
  cameraStream,
  sharedCamera = false,
  showPreview = false,
}: FaceFocusMonitorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const mountedRef = useRef(false);
  const cameraRunRef = useRef(0);
  const sharedCameraRef = useRef(sharedCamera);
  sharedCameraRef.current = sharedCamera;
  const pendingAnomalyRef = useRef<{ type: FaceFocusAnomaly; since: number } | null>(null);
  const activeAnomalyRef = useRef<FaceFocusAnomaly | null>(null);
  const faceCountRef = useRef(0);
  const poseSamplesRef = useRef<HeadPose[]>([]);
  const poseBaselineRef = useRef<HeadPose | null>(null);
  const [stage, setStage] = useState<MonitorStage>("idle");
  const [error, setError] = useState<string | null>(null);
  const [faceCount, setFaceCount] = useState(0);
  const [activeAnomaly, setActiveAnomaly] = useState<FaceFocusAnomaly | null>(null);
  const [popupAnomaly, setPopupAnomaly] = useState<FaceFocusAnomaly | null>(null);
  const [calibrated, setCalibrated] = useState(false);
  const cameraGateRequired = enabledAnomalies.length > 0 || showPreview;

  useEffect(() => {
    if (!cameraGateRequired || stage === "running") return;
    const blockExamShortcuts = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("[data-face-focus-gate]")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("keydown", blockExamShortcuts, true);
    return () => window.removeEventListener("keydown", blockExamShortcuts, true);
  }, [cameraGateRequired, stage]);

  const setAnomaly = useCallback((anomaly: FaceFocusAnomaly | null) => {
    if (activeAnomalyRef.current === anomaly) return;
    activeAnomalyRef.current = anomaly;
    setActiveAnomaly(anomaly);

    if (anomaly) {
      // Keep the warning visible until the candidate corrects the detected behavior.
      setPopupAnomaly(anomaly);

      if (onAnomalyDetected) {
        void onAnomalyDetected({
          eventKey: createFaceFocusEventKey(),
          anomalyType: anomaly,
          occurredAt: new Date().toISOString(),
        }).catch((error: unknown) => {
          console.error("Could not save the Face Focus event.", error);
        });
      }
    } else {
      setPopupAnomaly(null);
    }
  }, [onAnomalyDetected]);

  const releaseCamera = useCallback((resetUi = true) => {
    cameraRunRef.current += 1;
    if (animationFrameRef.current !== null) {
      window.cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (!sharedCameraRef.current) streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    landmarkerRef.current?.close();
    landmarkerRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    pendingAnomalyRef.current = null;
    faceCountRef.current = 0;
    poseSamplesRef.current = [];
    poseBaselineRef.current = null;
    activeAnomalyRef.current = null;
    if (resetUi) {
      setFaceCount(0);
      setActiveAnomaly(null);
      setPopupAnomaly(null);
      setCalibrated(false);
      setError(null);
      setStage("idle");
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      releaseCamera(false);
    };
  }, [releaseCamera]);

  const startCamera = useCallback(async () => {
    const run = ++cameraRunRef.current;
    const isCurrent = () => mountedRef.current && cameraRunRef.current === run;
    if (sharedCamera && !cameraStream) {
      setError("The shared exam camera is unavailable. Please reload and allow camera access.");
      setStage("error");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera access requires a supported browser and a secure connection (HTTPS or localhost).");
      setStage("error");
      return;
    }
    if (cameraStream && !cameraStream.getVideoTracks().some((track) => track.readyState === "live")) {
      setError("The camera connection is unavailable. Restore camera access and try again before continuing.");
      setStage("error");
      return;
    }

    setError(null);
    setFaceCount(0);
    setAnomaly(null);
    setCalibrated(false);
    setStage("loading");

    const cameraPromise = cameraStream ? Promise.resolve(cameraStream) : navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "user",
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
    });
    let createdLandmarker: FaceLandmarker | null = null;

    try {
      const [{ FaceLandmarker: FaceLandmarkerApi, FilesetResolver }, stream] = await Promise.all([
        import("@mediapipe/tasks-vision"),
        cameraPromise,
      ]);
      if (!isCurrent()) {
        if (!sharedCamera) stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error("Camera preview could not be initialized.");
      video.srcObject = stream;
      await video.play();
      if (!isCurrent()) return;

      const fileset = await FilesetResolver.forVisionTasks(
        `${import.meta.env.BASE_URL}mediapipe/wasm`,
      );
      createdLandmarker = await FaceLandmarkerApi.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath: `${import.meta.env.BASE_URL}models/face_landmarker.task`,
        },
        runningMode: "VIDEO",
        numFaces: 4,
        minFaceDetectionConfidence: 0.55,
        minFacePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
      if (!isCurrent()) {
        createdLandmarker.close();
        return;
      }
      landmarkerRef.current = createdLandmarker;

      if (!mountedRef.current) {
        releaseCamera(false);
        return;
      }

      setStage("running");
      let lastVideoTime = -1;
      let lastDetectionAt = 0;

      const detectFrame = (timestamp: number) => {
        const currentVideo = videoRef.current;
        const landmarker = landmarkerRef.current;
        if (!mountedRef.current || !currentVideo || !landmarker) return;

        const activeTrack = (currentVideo.srcObject as MediaStream | null)?.getVideoTracks()[0];
        if (!activeTrack || activeTrack.readyState !== "live") {
          setError("The camera connection was lost. Restore camera access and try again.");
          setStage("error");
          return;
        }

        if (
          currentVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
          currentVideo.currentTime !== lastVideoTime &&
          timestamp - lastDetectionAt >= 150
        ) {
          lastVideoTime = currentVideo.currentTime;
          lastDetectionAt = timestamp;
          try {
            const result = landmarker.detectForVideo(currentVideo, timestamp);
            const faces = result.faceLandmarks;
            const detectedCount = faces.length;
            const singleDetectionLooksOccluded = detectedCount === 1 && !hasCredibleFaceGeometry(faces[0]);
            const faceMissingEnabled = enabledAnomalies.includes("FACE_MISSING");
            const displayedFaceCount = singleDetectionLooksOccluded && faceMissingEnabled ? 0 : detectedCount;
            if (faceCountRef.current !== displayedFaceCount) {
              faceCountRef.current = displayedFaceCount;
              setFaceCount(displayedFaceCount);
            }

            let observedAnomaly: FaceFocusAnomaly | null = null;
            if (detectedCount === 0 && faceMissingEnabled) {
              observedAnomaly = "FACE_MISSING";
            } else if (detectedCount > 1 && enabledAnomalies.includes("MULTIPLE_FACES")) {
              observedAnomaly = "MULTIPLE_FACES";
            } else if (detectedCount === 1 && enabledAnomalies.includes("HEAD_TURN")) {
              const pose = estimateHeadPose(faces[0]);
              if (pose) {
                if (!poseBaselineRef.current) {
                  if (Math.abs(pose.yaw) >= HEAD_YAW_THRESHOLD) {
                    // Do not treat an already-turned pose as the candidate's neutral position.
                    poseSamplesRef.current = [];
                    observedAnomaly = "HEAD_TURN";
                  } else {
                    poseSamplesRef.current.push(pose);
                    if (poseSamplesRef.current.length >= CALIBRATION_FRAMES) {
                      const samples = poseSamplesRef.current;
                      poseBaselineRef.current = {
                        yaw: samples.reduce((sum, sample) => sum + sample.yaw, 0) / samples.length,
                        pitch: samples.reduce((sum, sample) => sum + sample.pitch, 0) / samples.length,
                      };
                      setCalibrated(true);
                    }
                  }
                } else {
                  const baseline = poseBaselineRef.current;
                  if (
                    Math.abs(pose.yaw - baseline.yaw) >= HEAD_YAW_THRESHOLD ||
                    Math.abs(pose.pitch - baseline.pitch) >= HEAD_PITCH_THRESHOLD
                  ) {
                    observedAnomaly = "HEAD_TURN";
                  }
                }
              }
            }

            if (!observedAnomaly && singleDetectionLooksOccluded && faceMissingEnabled) {
              observedAnomaly = "FACE_MISSING";
            }

            if (observedAnomaly === "MULTIPLE_FACES") {
              // Multiple candidates must trigger on the first frame that detects them.
              pendingAnomalyRef.current = null;
              setAnomaly(observedAnomaly);
            } else if (!observedAnomaly) {
              pendingAnomalyRef.current = null;
              setAnomaly(null);
            } else {
              const pending = pendingAnomalyRef.current;
              if (!pending || pending.type !== observedAnomaly) {
                pendingAnomalyRef.current = { type: observedAnomaly, since: timestamp };
              } else if (timestamp - pending.since >= ANOMALY_HOLD_MS[observedAnomaly]) {
                setAnomaly(observedAnomaly);
              }
            }
          } catch {
            // A transient camera frame can fail while the device adjusts exposure.
          }
        }

        animationFrameRef.current = window.requestAnimationFrame(detectFrame);
      };

      animationFrameRef.current = window.requestAnimationFrame(detectFrame);
    } catch (caught) {
      try {
        const stream = await cameraPromise;
        if (!sharedCamera) stream.getTracks().forEach((track) => track.stop());
      } catch {
        // The browser may have rejected camera access before a stream was created.
      }
      createdLandmarker?.close();
      if (isCurrent()) {
        releaseCamera(false);
        setError(cameraErrorMessage(caught));
        setStage("error");
      }
    }
  }, [cameraStream, enabledAnomalies, releaseCamera, setAnomaly, sharedCamera]);

  useEffect(() => {
    if ((enabledAnomalies.length > 0 || showPreview) && stage === "idle") {
      let cancelled = false;
      queueMicrotask(() => {
        if (!cancelled) void startCamera();
      });
      return () => { cancelled = true; };
    }
  }, [enabledAnomalies, showPreview, stage, startCamera]);

  useEffect(() => {
    if (sharedCamera && cameraStream && stage === "error"
      && error === "The shared exam camera is unavailable. Please reload and allow camera access.") {
      setError(null);
      setStage("idle");
    }
  }, [cameraStream, error, sharedCamera, stage]);

  const visibleAnomalies: FaceFocusAnomaly[] = [
    ...enabledAnomalies,
  ];

  if (visibleAnomalies.length === 0 && !showPreview) return null;
  const safetyGate = cameraGateRequired && stage !== "running" ? (
    <div className="fixed inset-0 z-[119] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="face-focus-camera-gate-title" data-face-focus-gate>
      <section className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl sm:p-8">
        {stage === "error"
          ? <AlertTriangle className="mx-auto size-10 text-rose-600" aria-hidden="true" />
          : <LoaderCircle className="mx-auto size-10 animate-spin text-[#19558F]" aria-hidden="true" />}
        <h1 id="face-focus-camera-gate-title" className="mt-4 text-xl font-bold text-slate-900">
          {stage === "error" ? "Camera and face monitoring are required" : "Preparing camera and face monitoring"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {stage === "error"
            ? error ?? "Face monitoring could not start. You cannot continue until it is available."
            : "The exam will be available when the camera and face checks are ready."}
        </p>
        {stage === "error" && (
          <Button type="button" className="mt-5" onClick={() => void startCamera()}>
            <Camera className="size-4" aria-hidden="true" /> Try again
          </Button>
        )}
      </section>
    </div>
  ) : null;
  const needsCalibration = enabledAnomalies.includes("HEAD_TURN") && !calibrated;
  if (compact) {
    return (
      <>
        {safetyGate}
        {popupAnomaly && <FaceFocusAlertPopup anomaly={popupAnomaly} />}
        <section className="min-w-0" aria-label="Face focus camera">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[#26384B] bg-[#101820] shadow-[0_3px_12px_rgba(20,36,59,0.14)]">
            {stage === "error" ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#101820] px-4 text-center text-white">
                <AlertTriangle className="size-6 text-amber-300" aria-hidden="true" />
                <p className="text-sm font-semibold">Camera unavailable</p>
                <p className="text-[11px] leading-4 text-white/75">{error}</p>
                <Button type="button" size="sm" onClick={() => void startCamera()} className="mt-1 bg-white text-[#14243B] hover:bg-white/90">
                  <Camera className="size-3.5" aria-hidden="true" /> Try again
                </Button>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="size-full -scale-x-100 object-cover"
                  aria-label="Live camera preview"
                />
                {stage === "running" ? (
                  <>
                    <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-md bg-[#14243B]/80 px-2 py-1 text-[10px] font-bold tracking-wide text-white backdrop-blur-sm">
                      <span className="size-1.5 rounded-full bg-[#F37021]" aria-hidden="true" /> LIVE
                    </span>
                    <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-md bg-black/65 px-2 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                      <CircleUserRound className="size-3.5" aria-hidden="true" />
                      {faceCount} {faceCount === 1 ? "face" : "faces"}
                    </span>
                    <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 text-[10px] font-medium text-white/90 backdrop-blur-sm">
                      <ShieldCheck className="size-3.5" aria-hidden="true" /> On-device
                    </span>
                  </>
                ) : (
                  <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/25 text-xs font-medium text-white">
                    <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                    Starting camera
                  </span>
                )}
              </>
            )}
          </div>

        </section>
      </>
    );
  }

  const stageLabel = stage === "error"
    ? "Camera needs attention"
    : stage === "running"
      ? "Monitoring active"
      : "Preparing camera";
  const stageTone = stage === "error"
    ? "border-rose-200 bg-rose-50 text-rose-800"
    : stage === "running"
      ? "border-[#BFE3D9] bg-[#EFF8F5] text-[#146658]"
      : "border-[#D9E5F5] bg-[#F2F6FB] text-[#536575]";

  return (
    <>
    {safetyGate}
    {popupAnomaly && <FaceFocusAlertPopup anomaly={popupAnomaly} />}
    <section className={`overflow-hidden border border-[#DCE5EA] bg-white shadow-[0_4px_18px_rgba(20,36,59,0.05)] ${compact ? "rounded-xl" : "mb-6 rounded-2xl"}`} aria-labelledby="face-focus-title">
      <div className={`flex flex-wrap items-center justify-between gap-3 border-b border-[#E6ECF1] ${compact ? "px-3 py-3" : "px-4 py-3.5 sm:px-5"}`}>
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F5F2] text-[#0E817B]">
            <Camera className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="face-focus-title" className="text-sm font-bold text-[#14243B]">Face Focus Monitoring</h2>
            <p className="mt-0.5 truncate text-xs text-[#657686]">Keep your face in view during the exam</p>
          </div>
        </div>
        <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${stageTone}`} role="status">
          {stage === "running" ? (
            <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
          ) : stage === "error" ? (
            <AlertTriangle className="size-3.5" aria-hidden="true" />
          ) : (
            <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
          )}
          {stageLabel}
        </span>
      </div>

      <div className={`grid gap-4 ${compact ? "p-3" : "p-4 sm:p-5"} ${!compact && stage !== "error" ? "md:grid-cols-[minmax(220px,280px)_minmax(0,1fr)]" : ""}`}>
        <div className={`relative aspect-video overflow-hidden rounded-xl border border-[#26384B] bg-[#101820] ${stage === "error" ? "hidden" : ""}`}>
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="size-full -scale-x-100 object-cover"
            aria-label="Live camera preview"
          />
          {stage === "running" ? (
            <>
              <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-md bg-[#14243B]/80 px-2 py-1 text-[10px] font-bold tracking-wide text-white backdrop-blur-sm">
                <span className="size-1.5 rounded-full bg-[#F37021]" aria-hidden="true" /> LIVE
              </span>
              <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-md bg-black/65 px-2 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                <CircleUserRound className="size-3.5" aria-hidden="true" />
                {faceCount} {faceCount === 1 ? "face" : "faces"}
              </span>
              <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 text-[10px] font-medium text-white/90 backdrop-blur-sm">
                <ShieldCheck className="size-3.5" aria-hidden="true" /> On-device
              </span>
            </>
          ) : stage === "loading" || stage === "idle" ? (
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs font-medium text-white/80">
              <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
              Starting camera preview
            </span>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col justify-between gap-3">
          {stage === "error" ? (
            <div className="flex min-h-28 flex-col justify-center rounded-xl border border-rose-200 bg-rose-50 px-4 py-3" role="alert">
              <p className="text-sm font-semibold text-rose-900">Camera unavailable</p>
              <p className="mt-1 text-xs leading-5 text-rose-800">{error}</p>
              <Button type="button" size="sm" onClick={() => void startCamera()} className="mt-3 w-fit bg-[#14243B] text-white hover:bg-[#203A5B]">
                <Camera className="size-3.5" aria-hidden="true" /> Try again
              </Button>
            </div>
          ) : stage === "loading" || stage === "idle" ? (
            <div className="flex min-h-28 items-center gap-3 rounded-xl border border-[#DCE5EA] bg-[#F8FAFC] px-4 py-3" role="status">
              <LoaderCircle className="size-5 shrink-0 animate-spin text-[#0E817B]" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-[#14243B]">Preparing face checks</p>
                <p className="mt-1 text-xs leading-5 text-[#657686]">Allow camera access if your browser asks. Video stays on this device.</p>
              </div>
            </div>
          ) : activeAnomaly ? (
            <div className="flex items-start gap-3 rounded-xl border border-[#c2410c] bg-gradient-to-br from-[#ea580c] via-[#c2410c] to-[#9a3412] px-4 py-3 text-white shadow-md shadow-orange-950/20" role="alert">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/15 text-white">
                <AlertTriangle className="size-4" aria-hidden="true" />
              </span>
              <div className="pt-0.5">
                <p className="text-sm font-bold text-white">{anomalyCopy[activeAnomaly].title}</p>
                <p className="mt-1 text-xs leading-5 text-white/90">{anomalyCopy[activeAnomaly].detail}</p>
              </div>
            </div>
          ) : needsCalibration ? (
            <div className="flex items-center gap-3 rounded-xl border border-[#D9E5F5] bg-[#F4F8FD] px-4 py-3" role="status">
              <LoaderCircle className="size-4 shrink-0 animate-spin text-[#3C648D]" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-[#284A6B]">Center your face</p>
                <p className="mt-0.5 text-xs text-[#5C7690]">Calibrating head position…</p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-[#CBE6DC] bg-[#F0F8F5] px-4 py-3" role="status">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#DDF0E8] text-[#146658]">
                <Check className="size-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#146658]">Face checks are clear</p>
                <p className="mt-0.5 text-xs text-[#4E786F]">Monitoring is active for this attempt.</p>
              </div>
            </div>
          )}

          {stage === "running" && (
            <ul aria-label="Face monitoring checks" className={`grid gap-2 ${compact ? "grid-cols-1" : "sm:grid-cols-3 md:grid-cols-1 xl:grid-cols-3"}`}>
              {visibleAnomalies.map((type) => {
                const active = activeAnomaly === type;
                const Icon = type === "MULTIPLE_FACES" ? Users : type === "FACE_MISSING" ? CircleUserRound : AlertTriangle;
                const label = type === "MULTIPLE_FACES" ? "Multiple faces" : type === "FACE_MISSING" ? "Face missing" : "Head turn";
                return (
                  <li
                    key={type}
                    className={`flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${active ? "border-[#c2410c] bg-[#c2410c] text-white" : "border-[#E6EBEF] bg-white text-[#667786]"}`}
                  >
                    <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
                    <span className={`text-[10px] font-semibold ${active ? "text-white" : "text-[#5E8276]"}`}>
                      {active ? "Alert" : "Clear"}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="text-[11px] leading-4 text-[#748391]">
            {needsCalibration ? "Keep facing the screen while head position is calibrated. " : ""}
            Alerts appear only after a condition persists briefly. Video is not recorded or uploaded.
          </p>
        </div>
      </div>
    </section>
    </>
  );
}
