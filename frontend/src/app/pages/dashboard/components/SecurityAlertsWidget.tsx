import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { ShieldAlert, Unlock, RefreshCw, ExternalLink, ShieldCheck, AlertTriangle, Ban } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { useNotifications } from "@/shared/notification/hooks/useNotifications";
import { notificationApi, type NotificationDto } from "@/shared/notification/api/notificationApi";
import { markClientUnblocked } from "@/shared/notification/store/notificationSlice";
import { userAccountStateApi } from "@/features/usermanagement/api/user-account-state.api";
import { userApi } from "@/features/usermanagement/api/user.api";
import {
    parseSecurityAlert,
    mapDtoToLiveNotification,
    getSecurityAlertDescription,
    type ParsedSecurityAlert,
    type SecurityViolationMeta,
} from "../security-alert.utils";
import type { LiveNotification } from "@/shared/notification/types/notification.types";
import { Button } from "@/shared/components/ui/button";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { toast } from "sonner";

interface SecurityAlertsWidgetProps {
    embedded?: boolean;
}

export const SecurityAlertsWidget: React.FC<SecurityAlertsWidgetProps> = ({ embedded = false }) => {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { notifications } = useNotifications();
    const [apiAlerts, setApiAlerts] = useState<LiveNotification[]>([]);
    const [isFetching, setIsFetching] = useState<boolean>(false);
    const [loadingKeys, setLoadingKeys] = useState<Record<string, boolean>>({});
    const [suspendedKeys, setSuspendedKeys] = useState<Record<string, boolean>>({});
    const [suspendedUserIds, setSuspendedUserIds] = useState<Record<number, boolean>>({});

    const fetchAlerts = useCallback(async () => {
        setIsFetching(true);
        try {
            const res = await notificationApi.getSecurityAlerts({ page: 0, size: 50 });
            const payload = res.data;
            const list: NotificationDto[] = Array.isArray(payload)
                ? payload
                : Array.isArray(payload?.content)
                ? payload.content
                : [];
            setApiAlerts(list.map(mapDtoToLiveNotification));
        } catch (error) {
            console.error("Failed to fetch security alerts in widget:", error);
        } finally {
            setIsFetching(false);
        }
    }, []);

    useEffect(() => {
        fetchAlerts();
    }, [fetchAlerts]);

    const securityAlerts: ParsedSecurityAlert[] = useMemo(() => {
        const map = new Map<string, LiveNotification>();

        for (const item of apiAlerts) {
            const key = item.dbId !== undefined ? `db:${item.dbId}` : `id:${item.id}`;
            map.set(key, item);
        }

        for (const item of notifications) {
            if (
                item.type === "ABUSE_DETECTION" ||
                item.type === "ABUSE_WARNING" ||
                (item.metadata && (item.metadata.clientKey || item.metadata.endpoint))
            ) {
                if (item.type === "SECURITY_ALERT" || item.type === "RATE_LIMIT_WARNING") {
                    continue;
                }
                const key = item.dbId !== undefined ? `db:${item.dbId}` : `id:${item.id}`;
                const existing = map.get(key);
                if (!existing) {
                    map.set(key, item);
                } else {
                    const existingMeta = (existing.metadata || {}) as SecurityViolationMeta;
                    const reduxMeta = (item.metadata || {}) as SecurityViolationMeta;
                    if (reduxMeta.status === "UNBLOCKED" && existingMeta.status !== "UNBLOCKED") {
                        map.set(key, item);
                    }
                }
            }
        }

        return Array.from(map.values())
            .map(parseSecurityAlert)
            .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }, [apiAlerts, notifications]);

    const securityAlertUserIds = useMemo(
        () => Array.from(new Set(securityAlerts.map((alert) => alert.userId).filter((id): id is number => id !== null))),
        [securityAlerts]
    );

    useEffect(() => {
        let active = true;
        const userIds = securityAlertUserIds;
        if (!userIds.length) return;

        const loadSuspendedStatuses = async () => {
            await Promise.all(userIds.map(async (id) => {
                try {
                    const user = await userApi.getById(String(id));
                    if (active) {
                        setSuspendedUserIds((prev) => ({ ...prev, [id]: user?.status === "SUSPENDED" }));
                    }
                } catch (error: unknown) {
                    console.error(`Failed to load account status for user ${id}:`, error);
                }
            }));
        };

        void loadSuspendedStatuses();
        return () => {
            active = false;
        };
    }, [securityAlertUserIds]);

    const handleUnlockUser = async (alert: ParsedSecurityAlert) => {
        const loadingKey = alert.clientKey || alert.id;
        setLoadingKeys((prev) => ({ ...prev, [loadingKey]: true }));
        try {
            if (alert.userId !== null) {
                await notificationApi.unblockUserSecurityAlerts(alert.userId);
            } else {
                await notificationApi.unblockClientKeySecurityAlerts(alert.clientKey);
            }

            dispatch(
                markClientUnblocked({
                    userId: alert.userId ?? undefined,
                    clientKey: alert.clientKey,
                })
            );

            const nowIso = new Date().toISOString();
            setApiAlerts((prev) =>
                prev.map((item) => {
                    const m = (item.metadata || {}) as SecurityViolationMeta;
                    const matchUser = alert.userId !== null && (m.userId === alert.userId || m.offenderUserId === alert.userId);
                    const matchKey = alert.clientKey && (m.clientKey === alert.clientKey || item.id === alert.id);

                    if (matchUser || matchKey) {
                        return {
                            ...item,
                            metadata: {
                                ...m,
                                status: "UNBLOCKED",
                                currentlyBlocked: false,
                                unblockedAt: nowIso,
                            },
                        };
                    }
                    return item;
                })
            );

            toast.success(
                alert.userId !== null
                    ? `Unblocked ${alert.email} (ID: #${alert.userId}) and cleared the cooldown.`
                    : `Cleared the cooldown for IP address ${alert.clientIp}.`
            );
        } catch (error) {
            console.error("Failed to unblock user:", error);
            toast.error("Could not unblock the account.");
        } finally {
            setLoadingKeys((prev) => ({ ...prev, [loadingKey]: false }));
        }
    };

    const handleSuspendUser = async (alert: ParsedSecurityAlert) => {
        const loadingKey = alert.clientKey || alert.id;
        setLoadingKeys((prev) => ({ ...prev, [loadingKey]: true }));
        try {
            if (alert.userId !== null) {
                try {
                    await userAccountStateApi.transition(alert.userId, "suspend", {
                        expectedStatus: "ACTIVE",
                        reason: `Security warning: ${alert.title} - ${alert.endpoint} (${alert.requestCount} reqs)`,
                    });
                } catch (error: unknown) {
                    if (!axios.isAxiosError(error) || error.response?.status !== 409) {
                        throw error;
                    }
                    await userAccountStateApi.transition(alert.userId, "suspend", {
                        expectedStatus: "LOCKED",
                        reason: `Security warning: ${alert.title} - ${alert.endpoint} (${alert.requestCount} reqs)`,
                    });
                }
                setSuspendedKeys((prev) => ({ ...prev, [loadingKey]: true }));
                setSuspendedUserIds((prev) => ({ ...prev, [alert.userId!]: true }));
                toast.success(`Account ${alert.email} has been suspended.`);
            } else {
                toast.error("This alert is associated with an IP address and has no user account to suspend.");
            }
        } catch (error: unknown) {
            console.error("Failed to suspend user:", error);
            toast.error(getApiErrorMessage(error, "Could not suspend the account."));
        } finally {
            setLoadingKeys((prev) => ({ ...prev, [loadingKey]: false }));
        }
    };

    const handleUnsuspendUser = async (alert: ParsedSecurityAlert) => {
        const loadingKey = alert.clientKey || alert.id;
        setLoadingKeys((prev) => ({ ...prev, [loadingKey]: true }));
        try {
            if (alert.userId !== null) {
                await userAccountStateApi.transition(alert.userId, "reactivate", {
                    expectedStatus: "SUSPENDED",
                    reason: `Unsuspend from security alert: ${alert.title}`,
                });
                let cooldownCleared = true;
                try {
                    await notificationApi.unblockUserSecurityAlerts(alert.userId);
                } catch (error: unknown) {
                    cooldownCleared = false;
                    console.error(`Account reactivated but rate-limit cooldown could not be cleared for user ${alert.userId}:`, error);
                }

                const nowIso = new Date().toISOString();
                setApiAlerts((prev) =>
                    prev.map((item) => {
                        const m = (item.metadata || {}) as SecurityViolationMeta;
                        const matchUser = alert.userId !== null && (m.userId === alert.userId || m.offenderUserId === alert.userId);
                        const matchKey = alert.clientKey && (m.clientKey === alert.clientKey || item.id === alert.id);

                        if (matchUser || matchKey) {
                            return {
                                ...item,
                                metadata: {
                                    ...m,
                                    status: "UNBLOCKED",
                                    currentlyBlocked: false,
                                    unblockedAt: nowIso,
                                },
                            };
                        }
                        return item;
                    })
                );

                setSuspendedKeys((prev) => ({ ...prev, [loadingKey]: false }));
                setSuspendedUserIds((prev) => ({ ...prev, [alert.userId!]: false }));
                if (cooldownCleared) {
                    toast.success(`Account ${alert.email} has been reactivated.`);
                } else {
                    toast.warning(`Account ${alert.email} was reactivated, but its rate-limit cooldown could not be cleared.`);
                }
            } else {
                toast.error("This alert has no user ID, so there is no account to reactivate.");
            }
        } catch (error: unknown) {
            console.error("Failed to reactivate user:", error);
            toast.error(getApiErrorMessage(error, "Could not reactivate the account."));
        } finally {
            setLoadingKeys((prev) => ({ ...prev, [loadingKey]: false }));
        }
    };

    return (
        <div
            className={
                embedded
                    ? "flex min-h-[280px] flex-1 flex-col rounded-xl border border-slate-200/80 bg-slate-50/40 p-4"
                    : "flex h-[420px] flex-col rounded-xl border border-gray-100 bg-white p-5 shadow-sm lg:h-[470px]"
            }
        >
            <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <ShieldAlert className="text-amber-500 size-5 shrink-0" />
                    <h3 className={embedded ? "text-sm font-bold text-gray-800" : "text-lg font-bold text-gray-800"}>
                        Security & System Alerts
                    </h3>
                    <span className="text-xs bg-amber-100 text-amber-700 font-semibold px-2 py-0.5 rounded-full">
                        {securityAlerts.length}
                    </span>
                </div>

                <div className="flex items-center gap-1">
                    <Button
                        size="icon"
                        variant="ghost"
                        onClick={fetchAlerts}
                        disabled={isFetching}
                        className="h-8 w-8 text-gray-400 hover:text-gray-600 rounded-full"
                        title="Refresh alerts"
                    >
                        <RefreshCw className={`size-3.5 ${isFetching ? "animate-spin" : ""}`} />
                    </Button>
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate("/security-alerts")}
                        className="text-xs text-blue-600 hover:text-blue-800 hover:bg-blue-50 font-semibold"
                    >
                        View all alerts <ExternalLink className="size-3.5 ml-1" />
                    </Button>
                </div>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
                {securityAlerts.length === 0 ? (
                    <p className="text-sm text-gray-400 py-6 text-center">
                        No recent security alerts.
                    </p>
                ) : (
                    securityAlerts.slice(0, 5).map((alert) => {
                        const loadingKey = alert.clientKey || alert.id;
                        const isLoading = Boolean(loadingKeys[loadingKey]);
                        const isSuspended = Boolean(suspendedKeys[loadingKey] || (alert.userId !== null && suspendedUserIds[alert.userId]));

                        return (
                            <div
                                key={alert.id}
                                className={`p-3 rounded-lg border-l-4 flex items-center justify-between gap-4 text-sm ${
                                    alert.status === "UNBLOCKED"
                                        ? "bg-emerald-50/50 border-emerald-500"
                                        : alert.status === "WARNING"
                                        ? "bg-amber-50/50 border-amber-500"
                                        : "bg-red-50/50 border-red-500"
                                }`}
                            >
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2">
                                        <span className="font-semibold text-gray-900 truncate">
                                            {alert.title}
                                        </span>
                                        {alert.status === "UNBLOCKED" ? (
                                            <span className="inline-flex items-center gap-0.5 text-[10px] bg-emerald-100 text-emerald-700 font-semibold px-1.5 py-0.5 rounded">
                                                <ShieldCheck className="size-3" /> Unblocked
                                            </span>
                                        ) : alert.status === "WARNING" ? (
                                            <span className="inline-flex items-center gap-0.5 text-[10px] bg-amber-100 text-amber-800 font-semibold px-1.5 py-0.5 rounded">
                                                <AlertTriangle className="size-3" /> Warning
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-0.5 text-[10px] bg-red-100 text-red-700 font-semibold px-1.5 py-0.5 rounded">
                                                <ShieldAlert className="size-3" /> Blocked
                                            </span>
                                        )}
                                    </div>

                                    <div className="text-xs text-gray-600 mt-1 flex flex-wrap items-center gap-1.5">
                                        <span className="font-medium text-gray-700">{getSecurityAlertDescription(alert)}</span>
                                    </div>
                                    <span className="mt-1 block text-[11px] text-gray-400">IP: {alert.clientIp}</span>

                                    <span className="text-[11px] text-gray-400 mt-1 block">
                                        {alert.timestamp
                                            ? new Date(alert.timestamp).toLocaleTimeString([], {
                                                  hour: "2-digit",
                                                  minute: "2-digit",
                                              })
                                            : ""}
                                    </span>
                                </div>

                                <div className="shrink-0">
                                    {alert.status === "UNBLOCKED" ? (
                                        <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                                            <ShieldCheck className="size-3.5" /> Cooldown Cleared
                                        </span>
                                    ) : isSuspended ? (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={isLoading}
                                            onClick={() => handleUnsuspendUser(alert)}
                                            className="border-emerald-500 text-emerald-700 hover:bg-emerald-50 text-xs shrink-0"
                                        >
                                            {isLoading ? (
                                                <RefreshCw className="size-3.5 animate-spin mr-1" />
                                            ) : (
                                                <Unlock className="size-3.5 mr-1" />
                                            )}
                                            Reactivate
                                        </Button>
                                    ) : alert.status === "WARNING" ? (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={isLoading}
                                            onClick={() => handleSuspendUser(alert)}
                                            className="border-red-500 text-red-700 hover:bg-red-50 text-xs shrink-0"
                                        >
                                            {isLoading ? (
                                                <RefreshCw className="size-3.5 animate-spin mr-1" />
                                            ) : (
                                                <Ban className="size-3.5 mr-1" />
                                            )}
                                            Suspend
                                        </Button>
                                    ) : (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={isLoading}
                                            onClick={() => handleUnlockUser(alert)}
                                            className="border-amber-500 text-amber-700 hover:bg-amber-50 text-xs shrink-0"
                                        >
                                            {isLoading ? (
                                                <RefreshCw className="size-3.5 animate-spin mr-1" />
                                            ) : (
                                                <Unlock className="size-3.5 mr-1" />
                                            )}
                                            Unblock
                                        </Button>
                                    )}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
};
