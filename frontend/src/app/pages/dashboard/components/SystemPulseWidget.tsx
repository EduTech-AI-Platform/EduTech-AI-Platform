import React from "react";
import { SecurityAlertsWidget } from "./SecurityAlertsWidget";

interface SystemPulseWidgetProps {
  totalOnline: number;
  activeCount: number;
  idleCount: number;
  isOnlineLoading: boolean;
  onOpenOnlineModal: () => void;
}

export const SystemPulseWidget: React.FC<SystemPulseWidgetProps> = ({
  totalOnline,
  activeCount,
  idleCount,
  isOnlineLoading,
  onOpenOnlineModal,
}) => {
  return (
    <div className="flex h-full flex-col gap-4 rounded-xl border border-slate-200/80 bg-white p-6 shadow-sm">
      <div className="shrink-0">
        <h3 className="mb-4 text-base font-semibold text-slate-900">
          System &amp; Reports Pulse
        </h3>

        {/* 1. Online Users (user-service) */}
        <button
          type="button"
          onClick={onOpenOnlineModal}
          className="w-full rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 text-left transition-colors hover:border-emerald-200 hover:bg-emerald-50/30"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">
              Online Users
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              user-service
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            <span className="text-xl font-bold text-slate-900">
              {isOnlineLoading ? "..." : `${totalOnline} online`}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {activeCount} active · {idleCount} idle
          </p>
        </button>
      </div>

      {/* 2. Security & System Alerts */}
      <div className="flex min-h-0 flex-1 flex-col max-h-[340px]">
        <SecurityAlertsWidget embedded />
      </div>
    </div>
  );
};
