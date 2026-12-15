import { useCallback, useEffect, useRef, useState } from "react";
import { Ban, Camera, CheckCircle2, LoaderCircle, ShieldCheck, SwitchCamera } from "lucide-react";
import type Human from "@vladmandic/human";
import type { FaceReferenceDTO } from "@/features/testmanagement/types/attempt";
import { Button } from "@/shared/components/ui/button";

const MATCH_THRESHOLD = 0.6;
const REQUIRED_MISMATCHES = 2;
const FACE_MISSING_HOLD_MS = 1_500;
const FACE_MISSING_POLL_MS = 500;
const MAX_POSE_RADIANS = Math.PI / 12;
const MIN_FACE_WIDTH_RATIO = 0.2;
const MIN_FACE_HEIGHT_RATIO = 0.2;
const MONITOR_MIN_FACE_RATIO = 0.12;
const MONITOR_MIN_FACE_SCORE = 0.55;

type HumanResult = Awaited<ReturnType<Human["detect"]>>;
type CandidateFace = HumanResult["face"][number];

const HUMAN_LOAD_TIMEOUT_MS = 30_000;
const HUMAN_FIRST_DETECT_TIMEOUT_MS = 60_000;
const HUMAN_DETECT_TIMEOUT_MS = 15_000;
const HUMAN_BACKEND = "webgl";
const SOFTWARE_RENDERER_PATTERN = /swiftshader|llvmpipe|software|basic render/i;
const LOAD_TIMEOUT_MESSAGE = "Face detection could not start in time. Check that hardware acceleration is enabled in your browser, then reload and try again.";
const DETECT_TIMEOUT_MESSAGE = "Face detection is taking too long. Close other heavy tabs, then try again.";
const SOFTWARE_GRAPHICS_MESSAGE = "Your browser is drawing with software graphics, so face detection is too slow. Turn on \"Use graphics acceleration when available\" in chrome://settings/system, restart the browser, and try again.";

let humanInstancePromise: Promise<Human> | null = null;
let firstDetectionDone = false;

function graphicsRenderer(): string | null {
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : null;
  } catch {
    return null;
  }
}

function slowDetectionMessage(): string {
  const renderer = graphicsRenderer();
  console.warn("Face detection timed out", { backend: HUMAN_BACKEND, renderer });
  return renderer && SOFTWARE_RENDERER_PATTERN.test(renderer) ? SOFTWARE_GRAPHICS_MESSAGE : DETECT_TIMEOUT_MESSAGE;
}

function withTimeout<T>(task: Promise<T>, timeoutMs: number, message: () => string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message())), timeoutMs);
    task.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function detectFaces(human: Human, video: HTMLVideoElement) {
  const timeoutMs = firstDetectionDone ? HUMAN_DETECT_TIMEOUT_MS : HUMAN_FIRST_DETECT_TIMEOUT_MS;
  const result = await withTimeout(human.detect(video), timeoutMs, slowDetectionMessage);
  firstDetectionDone = true;
  return result;
}

async function getHuman(): Promise<Human> {
  if (!humanInstancePromise) {
    humanInstancePromise = import("@vladmandic/human").then(async ({ default: HumanModel }) => {
      const human = new HumanModel({
        backend: HUMAN_BACKEND,
        modelBasePath: `${import.meta.env.BASE_URL}human/models/`,
        debug: false,
        async: true,
        warmup: "none",
        face: {
          enabled: true,
          detector: { enabled: true, modelPath: "blazeface.json", maxDetected: 4, minConfidence: 0.5 },
          mesh: { enabled: true, modelPath: "facemesh.json" },
          description: { enabled: true, modelPath: "faceres.json", minConfidence: 0.5 },
          attention: { enabled: false },
          iris: { enabled: false },
          emotion: { enabled: false },
          antispoof: { enabled: false },
          liveness: { enabled: false },
          gear: { enabled: false },
        },
        body: { enabled: false },
        hand: { enabled: false },
        object: { enabled: false },
        segmentation: { enabled: false },
      });
      await withTimeout(human.load(), HUMAN_LOAD_TIMEOUT_MS, () => LOAD_TIMEOUT_MESSAGE);
      return human;
    }).catch((error: unknown) => {
      humanInstancePromise = null;
      throw error;
    });
  }
  return humanInstancePromise;
}

function assessFace(result: HumanResult, video: HTMLVideoElement): { face: CandidateFace | null; reason: string | null } {
  if (result.face.length !== 1) {
    return { face: null, reason: result.face.length > 1 ? "Keep only one face in the camera frame." : "Look straight at the camera." };
  }

  const face = result.face[0];
  if (!face.embedding || face.embedding.length < 128 || face.embedding.some((value) => !Number.isFinite(value))) {
    return { face: null, reason: "The face embedding is not ready. Keep still and try again." };
  }
  if (!Number.isFinite(face.boxScore) || face.boxScore < 0.8) {
    return { face: null, reason: "Face the camera with good lighting and try again." };
  }
  if (!Number.isFinite(face.size[0]) || !Number.isFinite(face.size[1])
    || face.size[0] < video.videoWidth * MIN_FACE_WIDTH_RATIO
    || face.size[1] < video.videoHeight * MIN_FACE_HEIGHT_RATIO) {
    return { face: null, reason: "Move closer so your face fills more of the camera frame." };
  }
  const yaw = face.rotation?.angle.yaw;
  const pitch = face.rotation?.angle.pitch;
  if (yaw === undefined || pitch === undefined || !Number.isFinite(yaw) || !Number.isFinite(pitch)
    || Math.abs(yaw) > MAX_POSE_RADIANS || Math.abs(pitch) > MAX_POSE_RADIANS) {
    return { face: null, reason: "Look straight at the camera without turning or tilting your head." };
  }
  return { face, reason: null };
}

function comparableFaces(result: HumanResult, video: HTMLVideoElement): CandidateFace[] {
  return result.face.filter((face) => Boolean(
    face.embedding
      && face.embedding.length >= 128
      && face.embedding.every(Number.isFinite)
      && Number.isFinite(face.boxScore)
      && face.boxScore >= MONITOR_MIN_FACE_SCORE
      && Number.isFinite(face.size[0])
      && Number.isFinite(face.size[1])
      && face.size[0] >= video.videoWidth * MONITOR_MIN_FACE_RATIO
      && face.size[1] >= video.videoHeight * MONITOR_MIN_FACE_RATIO,
  ));
}

function cameraError(error: unknown): string {
  const name = (error as { name?: string } | null)?.name;
  if (name === "NotAllowedError" || name === "PermissionDeniedError") return "Allow camera access in your browser, then try again.";
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return "No camera was found on this device.";
  if (error instanceof Error && error.message) return error.message;
  return "Face Verification could not access the camera.";
}

function eventKey() {
  return `face-mismatch-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
}

interface FaceVerificationEnrollmentProps {
  stream: MediaStream | null;
  reference: FaceReferenceDTO | null;
  error?: string | null;
  onRetryCamera?: () => void;
  onSwitchCamera?: () => void;
  onStart?: () => void;
  canStart?: boolean;
  isStarting?: boolean;
  onRegister: (embedding: number[], modelVersion: string) => Promise<void>;
}

export function FaceVerificationEnrollment({ stream, reference, error: serverError, onRetryCamera, onSwitchCamera, onStart, canStart = true, isStarting = false, onRegister }: FaceVerificationEnrollmentProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cameraReady = Boolean(stream?.getVideoTracks().some((track) => track.readyState === "live"));

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
    return () => {
      if (video.srcObject === stream) video.srcObject = null;
    };
  }, [stream]);

  const capture = useCallback(async () => {
    const video = videoRef.current;
    if (!cameraReady || !stream || !video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      setError("Wait for the camera preview to become ready, then try again.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const human = await getHuman();
      const result = await detectFaces(human, video);
      const assessment = assessFace(result, video);
      if (!assessment.face?.embedding) {
        setError(assessment.reason ?? "A clear face could not be detected.");
        return;
      }
      await onRegister(assessment.face.embedding, `@vladmandic/human/${human.version}`);
    } catch (caught) {
      setError(cameraError(caught));
    } finally {
      setBusy(false);
    }
  }, [cameraReady, onRegister, stream]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F6F9] px-4 py-6 text-[#172B43] sm:px-6">
      <section className="w-full max-w-[640px] overflow-hidden rounded-[18px] border border-[#E0E6EC] bg-white shadow-[0_12px_36px_rgba(15,35,60,0.08)]">
        <header className="px-5 pb-3 pt-5 sm:px-7 sm:pt-6">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F5F2] text-[#0E817B]" aria-hidden="true">
              <Camera className="size-5" strokeWidth={2} />
            </span>
            <div>
              <h1 className="text-lg font-bold leading-6 text-[#172B43] sm:text-xl">Face Verification</h1>
            </div>
          </div>
        </header>

        <div className="px-4 pb-5 sm:px-6 sm:pb-6">
          <div>
            <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-950 ring-1 ring-black/5">
              {cameraReady ? (
                <video ref={videoRef} autoPlay muted playsInline className="size-full -scale-x-100 object-cover" aria-label="Live face verification camera preview" />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-5 text-center text-white">
                  <LoaderCircle className="size-6 animate-spin" aria-hidden="true" />
                  <p className="text-sm">Starting camera...</p>
                </div>
              )}
              <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-md bg-slate-950/70 px-2 py-1 text-[9px] font-bold tracking-wide text-white sm:left-3 sm:top-3 sm:text-[10px]">
                <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" /> LIVE
              </span>
              {onSwitchCamera && (
                <button
                  type="button"
                  onClick={onSwitchCamera}
                  disabled={!cameraReady || busy}
                  aria-label="Switch camera"
                  title="Switch camera"
                  className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-md bg-slate-950/60 text-white transition hover:bg-slate-950/80 disabled:cursor-not-allowed disabled:opacity-50 sm:right-3 sm:top-3"
                >
                  <SwitchCamera className="size-4" aria-hidden="true" />
                </button>
              )}
              <div className="pointer-events-none absolute left-[11%] top-[14%] size-7 rounded-tl-lg border-l-[3px] border-t-[3px] border-white/90 sm:size-9" aria-hidden="true" />
              <div className="pointer-events-none absolute right-[11%] top-[14%] size-7 rounded-tr-lg border-r-[3px] border-t-[3px] border-white/90 sm:size-9" aria-hidden="true" />
              <div className="pointer-events-none absolute bottom-[14%] left-[11%] size-7 rounded-bl-lg border-b-[3px] border-l-[3px] border-white/90 sm:size-9" aria-hidden="true" />
              <div className="pointer-events-none absolute bottom-[14%] right-[11%] size-7 rounded-br-lg border-b-[3px] border-r-[3px] border-white/90 sm:size-9" aria-hidden="true" />
              <div className="pointer-events-none absolute left-1/2 top-[11%] h-[76%] w-[31%] -translate-x-1/2 rounded-[50%] border-2 border-dashed border-white/90 sm:border-[3px]" aria-hidden="true" />
            </div>

            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
              {reference ? (
                <div className="flex min-h-11 items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-sm font-medium text-emerald-800" role="status">
                  <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" /> Face registered
                </div>
              ) : (
                <Button
                  type="button"
                  disabled={!cameraReady || busy}
                  onClick={() => void capture()}
                  className="min-h-11 w-full max-w-[272px] rounded-lg bg-[#171717] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#303030]"
                >
                  {busy
                    ? <><LoaderCircle className="mr-2 size-4 animate-spin" aria-hidden="true" /> Checking face...</>
                    : <><Camera className="mr-2 size-4" aria-hidden="true" /> Capture face</>}
                </Button>
              )}
              {onStart && (
                <Button
                  type="button"
                  disabled={!reference || !canStart || isStarting}
                  onClick={onStart}
                  className="min-h-11 w-full max-w-[272px] rounded-lg bg-[#171717] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#303030] disabled:cursor-not-allowed disabled:bg-slate-400 disabled:text-white disabled:opacity-100"
                >
                  {isStarting
                    ? <><LoaderCircle className="mr-2 size-4 animate-spin" aria-hidden="true" /> Starting exam...</>
                    : "Start exam"}
                </Button>
              )}
            </div>
            {!cameraReady && onRetryCamera && (
              <Button type="button" variant="outline" className="mt-2 w-full max-w-[272px]" onClick={onRetryCamera}>
                Retry camera
              </Button>
            )}
          </div>

        </div>
        {(error || serverError) && <p className="px-5 pb-5 text-sm text-red-700 sm:px-6" role="alert">{error ?? serverError}</p>}
      </section>
    </main>
  );
}

export interface FaceMismatchViolationEvent {
  eventKey: string;
  anomalyType: "FACE_MISMATCH";
  occurredAt: string;
}

interface FaceVerificationMonitorProps {
  stream: MediaStream | null;
  reference: FaceReferenceDTO;
  intervalSeconds: number;
  faceMissingAnomalyEnabled?: boolean;
  onMismatch: (event: FaceMismatchViolationEvent) => Promise<void>;
}

type FaceVerificationAlert = "FACE_MISMATCH" | "FACE_MISSING";

export function FaceVerificationMonitor({
  stream,
  reference,
  intervalSeconds,
  faceMissingAnomalyEnabled = false,
  onMismatch,
}: FaceVerificationMonitorProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const mismatchCountRef = useRef(0);
  const episodeReportedRef = useRef(false);
  const missingSinceRef = useRef<number | null>(null);
  const alertTypeRef = useRef<FaceVerificationAlert | null>(null);
  const [popupVisible, setPopupVisible] = useState(false);
  const [alertType, setAlertType] = useState<FaceVerificationAlert>("FACE_MISMATCH");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [eventSaveError, setEventSaveError] = useState<string | null>(null);
  const [monitorReady, setMonitorReady] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    let inFlight = false;
    let timer: number | null = null;
    let lastIdentityCheckAt = 0;
    const video = videoRef.current;
    const videoTrack = stream?.getVideoTracks()[0];
    const verificationIntervalMs = Math.max(1, intervalSeconds) * 1_000;
    const detectionIntervalMs = faceMissingAnomalyEnabled
      ? verificationIntervalMs
      : Math.min(verificationIntervalMs, FACE_MISSING_POLL_MS);

    mismatchCountRef.current = 0;
    episodeReportedRef.current = false;
    missingSinceRef.current = null;
    alertTypeRef.current = null;
    setPopupVisible(false);
    setEventSaveError(null);
    setMonitorReady(false);
    setLoadError(null);
    if (!stream || !video || !videoTrack || videoTrack.readyState !== "live") {
      setLoadError("The exam camera is unavailable. Face Verification cannot continue.");
      return;
    }
    if (!reference.embedding || reference.embedding.length < 128 || reference.embedding.some((value) => !Number.isFinite(value))) {
      setLoadError("The saved face reference is invalid. Capture your face again before continuing.");
      return;
    }
    video.srcObject = stream;

    const run = async () => {
      if (!active || inFlight || !video) return;
      if (videoTrack.readyState !== "live") {
        setLoadError("The exam camera was disconnected. Face Verification cannot continue.");
        setMonitorReady(false);
        return;
      }
      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
      inFlight = true;
      try {
        const human = await getHuman();
        if (!active) return;
        const result = await detectFaces(human, video);
        if (!active) return;
        const faces = comparableFaces(result, video)
          .filter((face) => face.embedding?.length === reference.embedding.length);
        const observedAt = Date.now();
        if (faces.length === 0) {
          mismatchCountRef.current = 0;
          if (faceMissingAnomalyEnabled) {
            // FaceFocusMonitor reports the configured FACE_MISSING anomaly.
            if (alertTypeRef.current === "FACE_MISMATCH") {
              alertTypeRef.current = null;
              setPopupVisible(false);
              setEventSaveError(null);
            }
            return;
          }

          missingSinceRef.current ??= observedAt;
          if (observedAt - missingSinceRef.current < FACE_MISSING_HOLD_MS || episodeReportedRef.current) {
            return;
          }

          // When Face Focus is not configured, record camera absence as a failed
          // Face Verification check. FACE_MISMATCH is the enabled server rule.
          episodeReportedRef.current = true;
          alertTypeRef.current = "FACE_MISSING";
          setAlertType("FACE_MISSING");
          setPopupVisible(true);
          setEventSaveError(null);
          void onMismatch({ eventKey: eventKey(), anomalyType: "FACE_MISMATCH", occurredAt: new Date().toISOString() })
            .then(() => {
              if (active) setEventSaveError(null);
            })
            .catch((error: unknown) => {
              console.error("Could not save the Face Verification event.", error);
              if (active) setEventSaveError("The camera check could not be sent to monitoring. Keep your face visible and contact the examiner.");
            });
          return;
        }

        missingSinceRef.current = null;
        if (alertTypeRef.current === "FACE_MISSING") {
          alertTypeRef.current = null;
          episodeReportedRef.current = false;
          setPopupVisible(false);
          setEventSaveError(null);
        }
        if (observedAt - lastIdentityCheckAt < verificationIntervalMs) return;
        lastIdentityCheckAt = observedAt;

        const bestSimilarity = Math.max(...faces.map((face) => human.match.similarity(reference.embedding, face.embedding!)));
        if (bestSimilarity >= MATCH_THRESHOLD) {
          mismatchCountRef.current = 0;
          episodeReportedRef.current = false;
          alertTypeRef.current = null;
          setPopupVisible(false);
          setEventSaveError(null);
          return;
        }

        mismatchCountRef.current += 1;
        if (mismatchCountRef.current >= REQUIRED_MISMATCHES && !episodeReportedRef.current) {
          episodeReportedRef.current = true;
          alertTypeRef.current = "FACE_MISMATCH";
          setAlertType("FACE_MISMATCH");
          setPopupVisible(true);
          void onMismatch({ eventKey: eventKey(), anomalyType: "FACE_MISMATCH", occurredAt: new Date().toISOString() })
            .then(() => {
              if (active) setEventSaveError(null);
            })
            .catch((error: unknown) => {
              console.error("Could not save the Face Mismatch event.", error);
              if (active) setEventSaveError("The mismatch could not be sent to monitoring. Keep your face visible and contact the examiner.");
            });
        }
      } catch (error) {
        if (active) {
          setLoadError(cameraError(error));
          setMonitorReady(false);
        }
      } finally {
        inFlight = false;
      }
    };

    const initialize = async () => {
      try {
        const human = await getHuman();
        if (!active) return;
        await video.play();
        if (!active) return;
        if (videoTrack.readyState !== "live") throw new Error("The exam camera is unavailable.");
        setLoadError(null);
        setMonitorReady(true);
        void run();
        timer = window.setInterval(() => void run(), detectionIntervalMs);
        void human;
      } catch (error) {
        if (active) {
          setLoadError(cameraError(error));
          setMonitorReady(false);
        }
      }
    };
    void initialize();

    return () => {
      active = false;
      if (timer !== null) window.clearInterval(timer);
      video.srcObject = null;
    };
  }, [faceMissingAnomalyEnabled, intervalSeconds, onMismatch, reference, retryCount, stream]);

  return (
    <>
      <video ref={videoRef} autoPlay muted playsInline className="hidden" aria-hidden="true" />
      {!monitorReady && (
        <div className="fixed inset-0 z-[122] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="face-verification-gate-title">
          <section className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl sm:p-8">
            {loadError
              ? <Ban className="mx-auto size-10 text-rose-600" aria-hidden="true" />
              : <LoaderCircle className="mx-auto size-10 animate-spin text-[#19558F]" aria-hidden="true" />}
            <h2 id="face-verification-gate-title" className="mt-4 text-xl font-bold text-slate-900">
              {loadError ? "Face Verification unavailable" : "Preparing Face Verification"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {loadError ?? "Identity checks must be ready before you can continue the exam."}
            </p>
            {loadError && (
              <Button type="button" className="mt-5" onClick={() => setRetryCount((value) => value + 1)}>
                <Camera className="size-4" aria-hidden="true" /> Try again
              </Button>
            )}
          </section>
        </div>
      )}
      {popupVisible && (
        <div className="fixed inset-0 z-[121] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[5px]" role="alertdialog" aria-modal="true" aria-labelledby="face-mismatch-title">
          <section className="w-full max-w-[836px] rounded-[24px] bg-gradient-to-br from-[#ea580c] via-[#c2410c] to-[#9a3412] px-6 py-10 text-center text-white shadow-[0_28px_90px_rgba(194,65,12,0.45)] sm:px-12 sm:py-12">
            <div className="mx-auto flex size-28 items-center justify-center rounded-full border border-white/20 bg-white/10 sm:size-[142px]"><Ban className="size-16 stroke-[2.5] sm:size-[82px]" /></div>
            <p className="mt-6 text-sm font-bold tracking-[0.24em] text-white/85 sm:text-xl">
              {alertType === "FACE_MISSING" ? "CAMERA PRESENCE ALERT" : "FACE VERIFICATION ALERT"}
            </p>
            <h2 id="face-mismatch-title" className="mt-3 text-3xl font-extrabold leading-tight sm:text-5xl">
              {alertType === "FACE_MISSING" ? "Face not visible" : "Face mismatch detected"}
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-white/90 sm:text-lg">
              {alertType === "FACE_MISSING"
                ? "Uncover the camera or move your face back into the frame."
                : "Return to the camera. The detected face does not match the registered candidate."}
            </p>
            {eventSaveError && <p className="mx-auto mt-5 max-w-2xl text-sm font-semibold text-white" role="alert">{eventSaveError}</p>}
            <p className="mx-auto mt-8 w-fit rounded-md bg-white/20 px-5 py-3 text-sm font-semibold tracking-wide text-white/95 sm:text-lg">
              <ShieldCheck className="mr-2 inline size-4" />
              {eventSaveError
                ? "MONITORING ALERT NEEDS ATTENTION"
                : alertType === "FACE_MISSING" ? "CAMERA CHECK REQUIRED" : "IDENTITY CHECK REQUIRED"}
            </p>
          </section>
        </div>
      )}
    </>
  );
}
