import { useEffect } from "react";
import { connectMonitoringAlerts } from "@/features/testmanagement/api/monitoring-stomp";
import type { MonitoringAlertMessage } from "@/features/testmanagement/types/monitoring-session";

export function useMonitoringAlerts({
  token,
  monitoringIds,
  enabled,
  onAlert,
  onConnectionChange,
}: {
  token: string | null | undefined;
  monitoringIds: string[];
  enabled: boolean;
  onAlert: (message: MonitoringAlertMessage) => void;
  onConnectionChange?: (connected: boolean) => void;
}) {
  const monitoringIdsKey = [...new Set(monitoringIds)].sort().join(",");

  useEffect(() => {
    if (!enabled || !token || !monitoringIdsKey) return;

    let disposed = false;
    let retryTimer: number | undefined;
    let retryAttempt = 0;
    let client: ReturnType<typeof connectMonitoringAlerts> | undefined;

    const connect = () => {
      if (disposed) return;
      client = connectMonitoringAlerts({
        token,
        monitoringIds: monitoringIdsKey.split(","),
        onAlert,
        onConnect: () => {
          retryAttempt = 0;
          onConnectionChange?.(true);
        },
        onClose: () => {
          onConnectionChange?.(false);
          if (disposed) return;
          retryAttempt += 1;
          const delay = Math.min(30_000, 1_000 * (2 ** Math.min(retryAttempt, 5)));
          retryTimer = window.setTimeout(connect, delay);
        },
      });
    };

    connect();
    return () => {
      disposed = true;
      onConnectionChange?.(false);
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      client?.disconnect();
    };
  }, [enabled, monitoringIdsKey, onAlert, onConnectionChange, token]);
}
