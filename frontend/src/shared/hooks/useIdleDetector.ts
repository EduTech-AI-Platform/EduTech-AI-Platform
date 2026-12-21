import { useEffect, useRef, useState } from "react";

interface UseIdleDetectorOptions {
  timeoutMs?: number;
  onIdle?: () => void;
  onActive?: () => void;
  enabled?: boolean;
}

export function useIdleDetector({
  timeoutMs = 120000,
  onIdle,
  onActive,
  enabled = true,
}: UseIdleDetectorOptions = {}) {
  const [isIdle, setIsIdle] = useState(false);
  const isIdleRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastActivityRef = useRef<number>(0);

  const onIdleRef = useRef(onIdle);
  const onActiveRef = useRef(onActive);

  useEffect(() => {
    onIdleRef.current = onIdle;
    onActiveRef.current = onActive;
  }, [onIdle, onActive]);

  useEffect(() => {
    lastActivityRef.current = Date.now();
    if (!enabled) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setIsIdle(false);
      isIdleRef.current = false;
      return;
    }

    const setIdleTimer = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        isIdleRef.current = true;
        setIsIdle(true);
        onIdleRef.current?.();
      }, timeoutMs);
    };

    const handleUserActivity = () => {
      const now = Date.now();
      if (now - lastActivityRef.current < 500) {
        return;
      }
      lastActivityRef.current = now;

      if (isIdleRef.current) {
        isIdleRef.current = false;
        setIsIdle(false);
        onActiveRef.current?.();
      }

      setIdleTimer();
    };

    setIdleTimer();

    const events: Array<keyof WindowEventMap> = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
    ];

    events.forEach((event) => {
      window.addEventListener(event, handleUserActivity, { passive: true });
    });

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      events.forEach((event) => {
        window.removeEventListener(event, handleUserActivity);
      });
    };
  }, [enabled, timeoutMs]);

  return { isIdle };
}

