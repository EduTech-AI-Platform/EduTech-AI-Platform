import { useCallback, useEffect, useRef, useState } from "react";
import type { AttemptDTO, WindowProctoringStats } from "../types/attempt";
import { browserStorage } from "../utils/attemptDraft";
import type { ScreenExitEvent } from "../components/exam/ScreenExitWarning";

const AWAY_THRESHOLD_MS = 3000;
const STORAGE_PREFIX = "exam.fullscreen.";
const EMPTY_STATS: WindowProctoringStats = { warningCount: 0, totalAwayMillis: 0 };

interface TrackingState extends WindowProctoringStats {
  awaySince: number | null;
  warned: boolean;
  departure?: ScreenExitEvent;
  pendingDepartures?: ScreenExitEvent[];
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
    const validPending = value.pendingDepartures === undefined || (Array.isArray(value.pendingDepartures)
      && value.pendingDepartures.every((event) => typeof event.actionId === "string"
        && event.actionId.startsWith(`window:${attempt.id}:`)
        && Number.isFinite(Date.parse(event.occurredAt))
        && (event.reason === "TAB_SWITCH" || event.reason === "FULLSCREEN_EXIT")));
    return valid && validPending && Number.isSafeInteger(total) && total >= saved.totalAwayMillis
      && total >= value.warningCount * AWAY_THRESHOLD_MS
      && total <= Math.max(0, now - localStartedAt) ? value : fallback;
  } catch {
    return fallback;
  }
}

export function useAttemptFullscreen(attempt: AttemptDTO | null, finished: boolean, endsAt: number,
  onDeparture?: (event: ScreenExitEvent) => Promise<unknown>, suspended = false, persistState = true) {
  const enabled = !!attempt && attempt.status === "IN_PROGRESS" && !!attempt.startedAt && !!attempt.deadlineAt && !finished && !suspended;
  const [inFullscreen, setInFullscreen] = useState(!!document.fullscreenElement);
  const [warningOpen, setWarningOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<WindowProctoringStats>(EMPTY_STATS);
  const sampleRef = useRef<() => WindowProctoringStats>(() => EMPTY_STATS);
  const departureHandler = useRef(onDeparture);
  useEffect(() => { departureHandler.current = onDeparture; }, [onDeparture]);

  useEffect(() => {
    if (!enabled || !attempt || !attempt.startedAt || !attempt.deadlineAt) {
      // A monitoring pause can precede the refreshed PAUSED attempt response.
      // Close the current episode now, so resumed statistics exclude paused time.
      if (suspended && persistState && attempt?.startedAt && attempt.deadlineAt) {
        const duration = Date.parse(attempt.deadlineAt) - Date.parse(attempt.startedAt);
        const state = restore(attempt, Math.min(Date.now(), endsAt), endsAt - duration);
        if (state.awaySince !== null && state.warned) {
          state.totalAwayMillis += Math.max(0, Math.min(Date.now(), endsAt) - state.awaySince);
        }
        state.awaySince = null;
        state.warned = false;
        state.departure = undefined;
        try { browserStorage()?.setItem(STORAGE_PREFIX + attempt.id, JSON.stringify(state)); } catch { /* Keep the in-memory snapshot. */ }
        sampleRef.current = () => ({ warningCount: state.warningCount, totalAwayMillis: state.totalAwayMillis });
      } else {
        sampleRef.current = () => attempt?.windowProctoring ?? EMPTY_STATS;
      }
      return;
    }
    const now = () => Math.min(Date.now(), endsAt);
    // endsAt uses the browser clock; compare stored timestamps on that same clock.
    const duration = Date.parse(attempt.deadlineAt) - Date.parse(attempt.startedAt);
    const state = persistState ? restore(attempt, now(), endsAt - duration)
      : { ...EMPTY_STATS, awaySince: null, warned: false } as TrackingState;
    let fullscreenEntered = state.awaySince !== null || !!document.fullscreenElement;
    let focused = document.hasFocus();
    let previousStats = "";
    let thresholdTimer: number | null = null;
    let active = true;
    const delivering = new Set<string>();

    const persist = () => {
      if (!persistState) return;
      try {
        browserStorage()?.setItem(STORAGE_PREFIX + attempt.id, JSON.stringify(state));
      } catch {
        // Keep tracking in memory; the runner also sends cumulative totals to the server.
      }
    };
    const deliver = () => {
      if (!departureHandler.current) return;
      for (const event of state.pendingDepartures ?? []) {
        if (delivering.has(event.actionId)) continue;
        delivering.add(event.actionId);
        // A failed delivery remains persisted and is retried after refresh. The
        // runner owns bounded transport retries and the visible failure state.
        void Promise.resolve().then(() => departureHandler.current?.(event)).then(() => {
          state.pendingDepartures = state.pendingDepartures?.filter((pending) => pending.actionId !== event.actionId);
          if (active) persist();
          else if (persistState) {
            // A successful automatic pause can unmount/suspend this producer
            // before its request resolves. Acknowledge against the latest saved
            // state instead of replaying an already delivered pause on resume.
            try {
              const storage = browserStorage();
              const raw = storage?.getItem(STORAGE_PREFIX + attempt.id);
              if (!raw) return;
              const latest: TrackingState = JSON.parse(raw);
              latest.pendingDepartures = latest.pendingDepartures?.filter((pending) => pending.actionId !== event.actionId);
              storage?.setItem(STORAGE_PREFIX + attempt.id, JSON.stringify(latest));
            } catch { /* Server idempotency still protects a retry after storage failure. */ }
          }
        }).catch(() => {});
      }
    };
    const sample = (forceAway = false): WindowProctoringStats => {
      if (!active) return { warningCount: state.warningCount, totalAwayMillis: state.totalAwayMillis };
      const time = now();
      const fullscreen = !!document.fullscreenElement;
      setInFullscreen(fullscreen);
      if (fullscreen) fullscreenEntered = true;
      const away = forceAway || (attempt.requireFullscreen && fullscreenEntered && !fullscreen)
        || !focused || document.visibilityState === "hidden";
      if (away && state.awaySince === null && time < endsAt) {
        state.awaySince = time;
        state.departure = {
          actionId: `window:${attempt.id}:${state.warningCount + 1}`,
          occurredAt: new Date(time).toISOString(),
          reason: attempt.requireFullscreen && fullscreenEntered && !fullscreen ? "FULLSCREEN_EXIT" : "TAB_SWITCH",
        };
      }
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
        const departure = state.departure ?? {
          actionId: `window:${attempt.id}:${state.warningCount}`,
          occurredAt: new Date(state.awaySince).toISOString(),
          reason: "TAB_SWITCH" as const,
        };
        state.pendingDepartures = [...(state.pendingDepartures ?? []), departure];
        setWarningOpen(true);
      }
      if ((!away || time >= endsAt) && state.awaySince !== null) {
        if (thresholdTimer !== null) window.clearTimeout(thresholdTimer);
        thresholdTimer = null;
        if (state.warned) state.totalAwayMillis += duration;
        state.awaySince = null;
        state.warned = false;
        state.departure = undefined;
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
      deliver();
      return next;
    };
    sampleRef.current = sample;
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
      active = false;
      window.clearInterval(timer);
      if (thresholdTimer !== null) window.clearTimeout(thresholdTimer);
      document.removeEventListener("fullscreenchange", change);
      document.removeEventListener("visibilitychange", change);
      window.removeEventListener("blur", blur);
      window.removeEventListener("focus", focus);
      window.removeEventListener("pagehide", hide);
      persist();
    };
  }, [attempt, enabled, endsAt, persistState, suspended]);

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
