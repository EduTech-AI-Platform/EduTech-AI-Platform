import { AlertTriangle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type CopyPasteAction = "COPY" | "PASTE";

export interface CopyPasteViolation {
  eventKey: string;
  eventType: CopyPasteAction;
  occurredAt: string;
}

interface CopyPasteViolationGuardProps {
  enabled: boolean;
  onViolation: (violation: CopyPasteViolation) => Promise<void>;
  successDescription?: string;
}

interface ViolationNotice extends CopyPasteViolation {
  recordingStatus: "pending" | "recorded" | "failed";
}

function createActionId() {
  return globalThis.crypto?.randomUUID?.()
    ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function CopyPasteViolationGuard({
  enabled,
  onViolation,
  successDescription = "The action was blocked and recorded.",
}: CopyPasteViolationGuardProps) {
  const [notice, setNotice] = useState<ViolationNotice | null>(null);
  const noticeQueue = useRef<ViolationNotice[]>([]);
  const requestQueue = useRef<Promise<void>>(Promise.resolve());
  const onViolationRef = useRef(onViolation);
  const mounted = useRef(false);
  const lastShortcutViolation = useRef<{ eventType: CopyPasteAction; at: number } | null>(null);
  const activeNoticeEventKey = notice?.eventKey;

  useEffect(() => {
    onViolationRef.current = onViolation;
  }, [onViolation]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!activeNoticeEventKey) return;

    const timer = window.setTimeout(() => setNotice(null), 3000);
    const blockExamInput = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const isCutShortcut = ((event.ctrlKey || event.metaKey) && key === "x")
        || (event.shiftKey && key === "delete");
      if (isCutShortcut) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("keydown", blockExamInput, true);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", blockExamInput, true);
    };
  }, [activeNoticeEventKey]);

  useEffect(() => {
    if (notice) return;
    const nextNotice = noticeQueue.current.shift();
    if (nextNotice) setNotice(nextNotice);
  }, [notice]);

  useEffect(() => {
    if (!enabled) return;

    const showNotice = (nextNotice: ViolationNotice) => {
      noticeQueue.current.push(nextNotice);
      setNotice((current) => current ?? noticeQueue.current.shift() ?? null);
    };

    const updateNoticeStatus = (
      eventKey: string,
      recordingStatus: ViolationNotice["recordingStatus"],
    ) => {
      setNotice((current) => current?.eventKey === eventKey
        ? { ...current, recordingStatus }
        : current);
      noticeQueue.current = noticeQueue.current.map((queuedNotice) => (
        queuedNotice.eventKey === eventKey
          ? { ...queuedNotice, recordingStatus }
          : queuedNotice
      ));
    };

    const recordViolation = (eventType: CopyPasteAction) => {
      const violation: CopyPasteViolation = {
        eventKey: createActionId(),
        eventType,
        occurredAt: new Date().toISOString(),
      };

      // Show the warning as soon as the clipboard action is detected.
      // Persisting the event must not delay the user's feedback.
      showNotice({ ...violation, recordingStatus: "pending" });

      requestQueue.current = requestQueue.current
        .catch(() => undefined)
        .then(async () => {
          try {
            await onViolationRef.current(violation);
            if (mounted.current) updateNoticeStatus(violation.eventKey, "recorded");
          } catch {
            if (mounted.current) updateNoticeStatus(violation.eventKey, "failed");
          }
        });
    };

    const handleClipboardAction = (event: ClipboardEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();

      const eventType = event.type === "copy" ? "COPY" : "PASTE";
      const shortcut = lastShortcutViolation.current;
      if (shortcut?.eventType === eventType && Date.now() - shortcut.at < 100) {
        lastShortcutViolation.current = null;
        return;
      }
      recordViolation(eventType);
    };

    const handleClipboardShortcut = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const code = event.code.toLowerCase();
      const usesClipboardShortcut = event.ctrlKey || event.metaKey;
      const isCopyShortcut = usesClipboardShortcut
        && (key === "c" || code === "keyc" || ((key === "insert" || code === "insert") && !event.shiftKey));
      const isPasteShortcut = (usesClipboardShortcut && (key === "v" || code === "keyv"))
        || ((key === "insert" || code === "insert") && event.shiftKey);
      const eventType: CopyPasteAction | null = isCopyShortcut
        ? "COPY"
        : isPasteShortcut ? "PASTE" : null;
      if (!eventType) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      lastShortcutViolation.current = { eventType, at: Date.now() };
      recordViolation(eventType);
    };

    window.addEventListener("copy", handleClipboardAction, true);
    window.addEventListener("paste", handleClipboardAction, true);
    window.addEventListener("keydown", handleClipboardShortcut, true);

    return () => {
      window.removeEventListener("copy", handleClipboardAction, true);
      window.removeEventListener("paste", handleClipboardAction, true);
      window.removeEventListener("keydown", handleClipboardShortcut, true);
    };
  }, [enabled]);

  if (!notice) return null;

  const title = notice.eventType === "COPY"
    ? "Copying exam content is not allowed."
    : "Pasting content into the exam is not allowed.";

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[5px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="copy-paste-violation-title"
      aria-describedby="copy-paste-violation-description"
    >
      <section className="max-h-[calc(100dvh-2rem)] w-full max-w-[880px] overflow-y-auto rounded-[24px] bg-gradient-to-br from-[#facc15] via-[#eab308] to-[#ca8a04] px-6 py-9 text-center text-[#422006] shadow-[0_28px_90px_rgba(133,77,14,0.5)] sm:px-12 sm:py-12">
        <div className="mx-auto flex size-28 items-center justify-center rounded-full border border-[#422006]/20 bg-[#422006]/10 shadow-inner shadow-white/30 sm:size-[142px]">
          <AlertTriangle className="size-16 stroke-[2.5] text-[#422006] sm:size-[82px]" aria-hidden="true" />
        </div>
        <p className="mt-5 text-sm font-bold tracking-[0.24em] text-[#422006]/85 sm:mt-6 sm:text-xl">
          VIOLATION WARNING
        </p>
        <h2 id="copy-paste-violation-title" className="mt-3 text-3xl font-extrabold leading-tight sm:text-5xl">
          {title}
        </h2>
        <p id="copy-paste-violation-description" className="mt-7 text-sm text-[#422006]/90 sm:mt-9 sm:text-lg">
          {notice.recordingStatus === "pending"
            ? "The action was blocked. Recording the violation."
            : notice.recordingStatus === "recorded"
              ? successDescription
              : "The action was blocked, but the violation could not be recorded."}
        </p>
      </section>
    </div>
  );
}
