import { Eye, ShieldAlert, X } from "lucide-react";
import type { PauseReviewView } from "@/features/testmanagement/components/exam/PauseReviewPage";

export type ViolationPreviewStage = "EXAM" | "PAUSE_NOTICE" | PauseReviewView;

interface ViolationPreviewControlsProps {
  stage: ViolationPreviewStage | null;
  copyPastePreventionEnabled: boolean;
  antiCheatSetupRequired: boolean;
  fullscreenError?: string | null;
  onStart: () => void;
  onSetupAntiCheat: () => void;
  onSimulateTabSwitch: () => void;
  onSimulateCopyPaste: () => void;
  onChange: (stage: ViolationPreviewStage) => void;
  onClose: () => void;
}

const stages: Array<{ value: ViolationPreviewStage; label: string }> = [
  { value: "EXAM", label: "Exam preview" },
  { value: "PAUSE_NOTICE", label: "Pause notice" },
  { value: "WAITING", label: "Awaiting review" },
  { value: "APPROVED", label: "Approved" },
  { value: "CANCELLED", label: "Canceled" },
];

export function ViolationPreviewControls({
  stage,
  copyPastePreventionEnabled,
  antiCheatSetupRequired,
  fullscreenError,
  onStart,
  onSetupAntiCheat,
  onSimulateCopyPaste,
  onChange,
  onClose,
}: ViolationPreviewControlsProps) {
  if (stage === "PAUSE_NOTICE") return null;

  if (stage === null) {
    return (
      <section className="border-b border-indigo-200 bg-indigo-50 px-4 py-3 text-slate-900">
        <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center justify-between gap-3 px-2 lg:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-700 shadow-sm">
              <Eye className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold">Creator preview</p>
            </div>
          </div>
          <button
            type="button"
            onClick={antiCheatSetupRequired ? onSetupAntiCheat : onStart}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#18365D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#102A4B]"
          >
            <ShieldAlert className="size-4" aria-hidden="true" />
            {antiCheatSetupRequired ? "Enable Anti-Cheat" : "Test Anti-Cheat"}
          </button>
        </div>
        {fullscreenError && (
          <p className="mx-auto mt-2 w-full max-w-[1480px] px-2 text-sm text-red-700 lg:px-5" role="alert">
            {fullscreenError}
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="border-b border-indigo-200 bg-indigo-50 px-4 py-3 text-slate-900" aria-label="Preview only controls">
      <div className="mx-auto flex w-full max-w-[1480px] items-center gap-2 overflow-x-auto px-2 lg:px-5">
        <span className="shrink-0 whitespace-nowrap rounded-full border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-indigo-800">
          Preview only
        </span>
        {stage === "EXAM" && (
          <>
            {copyPastePreventionEnabled && (
              <button
                type="button"
                onClick={onSimulateCopyPaste}
                title="Show the local COPY/PASTE warning"
                className="min-h-8 shrink-0 whitespace-nowrap rounded-md border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 transition hover:bg-red-50"
              >
                Simulate copy/paste
              </button>
            )}
          </>
        )}
        <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap" role="group" aria-label="Student violation preview state">
          {stages.map((item) => (
            <button
              type="button"
              key={item.value}
              onClick={() => onChange(item.value)}
              aria-pressed={stage === item.value}
              className={`min-h-8 shrink-0 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium transition ${stage === item.value
                ? "border-indigo-700 bg-indigo-700 text-white"
                : "border-indigo-200 bg-white text-indigo-900 hover:bg-indigo-100"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-medium text-slate-600 transition hover:bg-white hover:text-slate-900"
        >
          <X className="size-3.5" aria-hidden="true" />
          Exit preview
        </button>
      </div>
      {fullscreenError && (
        <p className="mx-auto mt-2 w-full max-w-[1480px] px-2 text-sm text-red-700 lg:px-5" role="alert">
          {fullscreenError}
        </p>
      )}
    </section>
  );
}
