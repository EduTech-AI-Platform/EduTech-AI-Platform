import { useCallback, useEffect, useRef, useState } from "react";
import type { AttemptDTO, WindowProctoringStats } from "../types/attempt";
import { browserStorage } from "../utils/attemptDraft";

const AWAY_THRESHOLD_MS = 3000;
const STORAGE_PREFIX = "exam.fullscreen.";
const EMPTY_STATS: WindowProctoringStats = { warningCount: 0, totalAwayMillis: 0 };

interface TrackingState extends WindowProctoringStats {
  awaySince: number | null;
  warned: boolean;
}

function restore(attempt: AttemptDTO, now: number, localStartedAt: number): TrackingState {
  const saved = attempt.windowProctoring ?? EMPTY_STATS;
  const fallback = { ...saved, awaySince: null, warned: false };
  try {
    const raw = browserStorage()?.getItem(STORAGE_PREFIX + attempt.id);
    if (!raw) return fallback;
    const value: TrackingState = JSON.parse(raw);
    const valid = Number.isSafeInteger(value.warningCount) && value.warningCount >= saved.warningCount
      && Number.isSafeInteger(value.totalAwayMillis) && value.totalAwayMillis >= 0
      && typeof value.warned === "boolean"
      && (value.awaySince === null || (Number.isSafeInteger(value.awaySince)
        && value.awaySince >= localStartedAt && value.awaySince <= now));
    const total = value.totalAwayMillis + (value.warned && value.awaySince !== null ? now - value.awaySince : 0);
    return valid && Number.isSafeInteger(total) && total >= saved.totalAwayMillis
      && total >= value.warningCount * AWAY_THRESHOLD_MS
      && total <= Math.max(0, now - localStartedAt) ? value : fallback;
  } catch {
    return fallback;
  }
}

export function useAttemptFullscreen(attempt: AttemptDTO | null, finished: boolean, endsAt: number) {
  const enabled = !!attempt && attempt.status === "IN_PROGRESS" && !!attempt.startedAt && !!attempt.deadlineAt && !finished;
  const [inFullscreen, setInFullscreen] = useState(!!document.fullscreenElement);
  const [warningOpen, setWarningOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<WindowProctoringStats>(EMPTY_STATS);
  const sampleRef = useRef<() => WindowProctoringStats>(() => EMPTY_STATS);

  useEffect(() => {
    if (!enabled || !attempt || !attempt.startedAt || !attempt.deadlineAt) return;
    const now = () => Math.min(Date.now(), endsAt);
    // endsAt uses the browser clock; compare stored timestamps on that same clock.
    const duration = Date.parse(attempt.deadlineAt) - Date.parse(attempt.startedAt);
    const state = restore(attempt, now(), endsAt - duration);
    let fullscreenEntered = state.awaySince !== null || !!document.fullscreenElement;
    let focused = document.hasFocus();
    let previousStats = "";
    let thresholdTimer: number | null = null;

    const persist = () => {
      try {
        browserStorage()?.setItem(STORAGE_PREFIX + attempt.id, JSON.stringify(state));
      } catch {
        // Keep tracking in memory; the runner also sends cumulative totals to the server.
      }
    };
    const sample = (forceAway = false): WindowProctoringStats => {
      const time = now();
      const fullscreen = !!document.fullscreenElement;
      setInFullscreen(fullscreen);
      if (fullscreen) fullscreenEntered = true;
      const away = forceAway || (attempt.requireFullscreen && fullscreenEntered && !fullscreen)
        || !focused || document.visibilityState === "hidden";
      if (away && state.awaySince === null && time < endsAt) state.awaySince = time;
      const duration = state.awaySince === null ? 0 : Math.max(0, time - state.awaySince);
      if (away && time < endsAt && !state.warned && duration < AWAY_THRESHOLD_MS && thresholdTimer === null) {
        thresholdTimer = window.setTimeout(() => {
          thresholdTimer = null;
          sample();
        }, AWAY_THRESHOLD_MS - duration);
      }
      if (state.awaySince !== null && duration >= AWAY_THRESHOLD_MS && !state.warned) {
        state.warningCount++;
        state.warned = true;
        setWarningOpen(true);
      }
      if ((!away || time >= endsAt) && state.awaySince !== null) {
        if (thresholdTimer !== null) window.clearTimeout(thresholdTimer);
        thresholdTimer = null;
        if (state.warned) state.totalAwayMillis += duration;
        state.awaySince = null;
        state.warned = false;
      }
      const next = {
        warningCount: state.warningCount,
        totalAwayMillis: state.totalAwayMillis + (state.warned ? duration : 0),
      };
      const signature = JSON.stringify(next);
      if (signature !== previousStats) {
        previousStats = signature;
        setStats(next);
      }
      persist();
      return next;
    };
    sampleRef.current = sample;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Restore per-attempt state before subscribing to browser events.
    setWarningOpen(false);
    setError(null);
    const change = () => { sample(); };
    const blur = () => { focused = false; sample(); };
    const focus = () => { focused = true; sample(); };
    const hide = () => { sample(true); };
    document.addEventListener("fullscreenchange", change);
    document.addEventListener("visibilitychange", change);
    window.addEventListener("blur", blur);
    window.addEventListener("focus", focus);
    window.addEventListener("pagehide", hide);
    // Use timestamps, since browsers can delay timers in a background tab.
    const timer = window.setInterval(change, 1000);
    sample();
    return () => {
      window.clearInterval(timer);
      if (thresholdTimer !== null) window.clearTimeout(thresholdTimer);
      document.removeEventListener("fullscreenchange", change);
      document.removeEventListener("visibilitychange", change);
      window.removeEventListener("blur", blur);
      window.removeEventListener("focus", focus);
      window.removeEventListener("pagehide", hide);
      persist();
    };
  }, [attempt, enabled, endsAt]);

  useEffect(() => {
    if (!finished || !attempt) return;
    try {
      browserStorage()?.removeItem(STORAGE_PREFIX + attempt.id);
    } catch {
      // A completed attempt already has its final statistics on the server.
    }
    if (attempt.requireFullscreen && document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
  }, [finished, attempt]);

  const enterFullscreen = async () => {
    setError(null);
    try {
      if (!document.documentElement.requestFullscreen) {
        throw new Error("Fullscreen is unavailable. Open the exam in a browser that supports fullscreen.");
      }
      await document.documentElement.requestFullscreen();
      setInFullscreen(!!document.fullscreenElement);
      setWarningOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not enter fullscreen. Please try again.");
    }
  };
  const snapshot = useCallback(() => sampleRef.current(), []);
  return { enabled, needsFullscreen: enabled && !!attempt?.requireFullscreen && !inFullscreen, stats, warningOpen,
    dismissWarning: () => setWarningOpen(false), error, enterFullscreen, snapshot };
}
