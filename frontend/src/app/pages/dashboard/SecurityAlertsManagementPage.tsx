import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Unlock,
  RefreshCw,
  Search,
  Eye,
  AlertTriangle,
  Clock,
  User,
  Globe,
  Activity,
  X,
  ArrowLeft,
  Ban,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { useNotifications } from "@/shared/notification/hooks/useNotifications";
import {
  notificationApi,
  type NotificationDto,
} from "@/shared/notification/api/notificationApi";
import { markClientUnblocked } from "@/shared/notification/store/notificationSlice";
import { userAccountStateApi } from "@/features/usermanagement/api/user-account-state.api";
import { userApi } from "@/features/usermanagement/api/user.api";
import type { LiveNotification } from "@/shared/notification/types/notification.types";
import { Button } from "@/shared/components/ui/button";
import { toast } from "sonner";
import {
  mapDtoToLiveNotification,
  getSecurityAlertFeatureLabel,
  parseSecurityAlert,
  type ParsedSecurityAlert,
  type SecurityViolationMeta,
} from "./security-alert.utils";

export const SecurityAlertsManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { notifications: reduxNotifications } = useNotifications();

  const [apiAlerts, setApiAlerts] = useState<LiveNotification[]>([]);
  const [isFetching, setIsFetching] = useState<boolean>(false);
  const [unblockingKeys, setUnblockingKeys] = useState<Record<string, boolean>>({});
  const [suspendingKeys, setSuspendingKeys] = useState<Record<string, boolean>>({});
  const [suspendedKeys, setSuspendedKeys] = useState<Record<string, boolean>>({});
  const [suspendedUserIds, setSuspendedUserIds] = useState<Record<number, boolean>>({});
  const [statusFilter, setStatusFilter] = useState<"ALL" | "BLOCKED" | "WARNING" | "UNBLOCKED">("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);

  const fetchSecurityAlerts = useCallback(async () => {
    setIsFetching(true);
    try {
      const res = await notificationApi.getSecurityAlerts({ page: 0, size: 100 });
      const payload = res.data;
      const list: NotificationDto[] = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.content)
        ? payload.content
        : [];
      setApiAlerts(list.map(mapDtoToLiveNotification));
    } catch (error) {
      console.error("Failed to fetch security alerts:", error);
    } finally {
      setIsFetching(false);
    }
  }, []);

  useEffect(() => {
    fetchSecurityAlerts();
  }, [fetchSecurityAlerts]);

  // Merge API alerts + real-time Redux notifications (ABUSE_DETECTION / ABUSE_WARNING)
  const mergedAlerts = useMemo(() => {
    const map = new Map<string, LiveNotification>();

    for (const item of apiAlerts) {
      const key = item.dbId !== undefined ? `db:${item.dbId}` : `id:${item.id}`;
      map.set(key, item);
    }

    for (const item of reduxNotifications) {
      if (
        item.type === "ABUSE_DETECTION" ||
        item.type === "ABUSE_WARNING" ||
        (item.metadata && (item.metadata.clientKey || item.metadata.endpoint))
      ) {
        // Skip duplicate personal notification if an admin alert exists
        if (item.type === "SECURITY_ALERT" || item.type === "RATE_LIMIT_WARNING") {
          continue;
        }
        const key = item.dbId !== undefined ? `db:${item.dbId}` : `id:${item.id}`;
        const existing = map.get(key);
        if (!existing) {
          map.set(key, item);
        } else {
          // Prefer updated status if unblocked in Redux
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
  }, [apiAlerts, reduxNotifications]);

  useEffect(() => {
    const userIds = Array.from(new Set(mergedAlerts.map((a) => a.userId).filter((id): id is number => id !== null)));
    if (!userIds.length) return;

    userIds.forEach(async (id) => {
      try {
        const user = await userApi.getById(String(id));
        if (user?.status === "SUSPENDED") {
          setSuspendedUserIds((prev) => ({ ...prev, [id]: true }));
        } else if (user?.status === "ACTIVE") {
          setSuspendedUserIds((prev) => ({ ...prev, [id]: false }));
        }
      } catch (error: any) {
        console.error("Failed to fetch user information:", error);
      }
    });
  }, [mergedAlerts.length]);

  const stats = useMemo(() => {
    let blocked = 0;
    let warning = 0;
    let unblocked = 0;

    for (const item of mergedAlerts) {
      if (item.status === "UNBLOCKED") unblocked++;
      else if (item.status === "WARNING") warning++;
      else blocked++;
    }

    return {
      total: mergedAlerts.length,
      blocked,
      warning,
      unblocked,
    };
  }, [mergedAlerts]);

  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedAlerts.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.email.toLowerCase().includes(q) ||
        (item.userId !== null && String(item.userId).includes(q)) ||
        item.clientIp.toLowerCase().includes(q) ||
        item.endpoint.toLowerCase().includes(q) ||
        item.clientKey.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    });
  }, [mergedAlerts, statusFilter, searchQuery]);

  const selectedAlert = useMemo(() => {
    if (!selectedAlertId) return null;
    return mergedAlerts.find((a) => a.id === selectedAlertId) || null;
  }, [mergedAlerts, selectedAlertId]);

  const offenderHistory = useMemo(() => {
    if (!selectedAlert) return [];
    return mergedAlerts.filter(
      (a) =>
        (selectedAlert.userId !== null && a.userId === selectedAlert.userId) ||
        a.clientKey === selectedAlert.clientKey
    );
  }, [mergedAlerts, selectedAlert]);

  const handleSuspend = async (alert: ParsedSecurityAlert) => {
    const loadingKey = alert.clientKey || alert.id;
    setSuspendingKeys((prev) => ({ ...prev, [loadingKey]: true }));
    try {
      if (alert.userId !== null) {
        try {
          await userAccountStateApi.transition(alert.userId, "suspend", {
            expectedStatus: "ACTIVE",
            reason: `Security warning: ${alert.title} - ${alert.endpoint} (${alert.requestCount} reqs)`,
          });
        } catch (err: any) {
          if (err?.response?.status === 409) {
            await userAccountStateApi.transition(alert.userId, "suspend", {
              expectedStatus: "LOCKED",
              reason: `Security warning: ${alert.title} - ${alert.endpoint} (${alert.requestCount} reqs)`,
            });
          } else {
            throw err;
          }
        }
        setSuspendedKeys((prev) => ({ ...prev, [loadingKey]: true }));
        setSuspendedUserIds((prev) => ({ ...prev, [alert.userId!]: true }));
        toast.success(`Account ${alert.email} has been suspended.`);
      } else {
        toast.error("This alert is associated with an IP address and has no user ID to suspend.");
      }
    } catch (error: any) {
      console.error("Failed to suspend user:", error);
      const msg = error?.response?.data?.message || "An error occurred while suspending the account.";
      toast.error(msg);
    } finally {
      setSuspendingKeys((prev) => ({ ...prev, [loadingKey]: false }));
    }
  };

  const handleUnsuspend = async (alert: ParsedSecurityAlert) => {
    const loadingKey = alert.clientKey || alert.id;
    setSuspendingKeys((prev) => ({ ...prev, [loadingKey]: true }));
    try {
      if (alert.userId !== null) {
        await userAccountStateApi.transition(alert.userId, "reactivate", {
          expectedStatus: "SUSPENDED",
          reason: `Unsuspend from security alert: ${alert.title}`,
        });
        try {
          await notificationApi.unblockUserSecurityAlerts(alert.userId);
        } catch(error: any) {
          console.error("Failed to unblock user security alerts:", error);
        }
        setSuspendedKeys((prev) => ({ ...prev, [loadingKey]: false }));
        setSuspendedUserIds((prev) => ({ ...prev, [alert.userId!]: false }));
        toast.success(`Account ${alert.email} has been reactivated.`);
      } else {
        toast.error("This alert has no user ID to reactivate.");
      }
    } catch (error: any) {
      console.error("Failed to reactivate user:", error);
      const msg = error?.response?.data?.message || "An error occurred while reactivating the account.";
      toast.error(msg);
    } finally {
      setSuspendingKeys((prev) => ({ ...prev, [loadingKey]: false }));
    }
  };

  const handleUnblock = async (alert: ParsedSecurityAlert) => {
    const loadingKey = alert.clientKey || alert.id;
    setUnblockingKeys((prev) => ({ ...prev, [loadingKey]: true }));
    try {
      if (alert.userId !== null) {
        await notificationApi.unblockUserSecurityAlerts(alert.userId);
      } else {
        await notificationApi.unblockClientKeySecurityAlerts(alert.clientKey);
      }

      const nowIso = new Date().toISOString();
      dispatch(
        markClientUnblocked({
          userId: alert.userId ?? undefined,
          clientKey: alert.clientKey,
        })
      );

      setApiAlerts((prev) =>
        prev.map((item) => {
          const meta = (item.metadata || {}) as SecurityViolationMeta;
          const itemUserId = meta.userId ?? meta.offenderUserId;
          const matchUser =
            alert.userId !== null &&
            itemUserId !== undefined &&
            String(itemUserId) === String(alert.userId);
          const matchKey =
            typeof meta.clientKey === "string" &&
            meta.clientKey.toLowerCase() === alert.clientKey.toLowerCase();

          if (matchUser || matchKey) {
            const currentStatus =
              typeof meta.status === "string" ? meta.status.toUpperCase() : "BLOCKED";
            return {
              ...item,
              read: true,
              metadata: {
                ...meta,
                status: currentStatus === "WARNING" ? "WARNING" : "UNBLOCKED",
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
      console.error("Failed to unblock:", error);
      toast.error("An error occurred while unblocking or clearing the cooldown.");
    } finally {
      setUnblockingKeys((prev) => ({ ...prev, [loadingKey]: false }));
    }
  };

  const renderStatusBadge = (alert: ParsedSecurityAlert) => {
    if (alert.status === "UNBLOCKED") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
          <ShieldCheck className="size-3.5" /> Unblocked
        </span>
      );
    }
    if (alert.status === "WARNING") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
          <AlertTriangle className="size-3.5" /> Warning
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
        <ShieldAlert className="size-3.5" /> Blocked
      </span>
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-xl shadow-sm border border-gray-100">
        <div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/dashboard")}
              className="text-gray-500 hover:text-gray-800 -ml-2"
            >
              <ArrowLeft className="size-4 mr-1" /> Dashboard
            </Button>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2.5 mt-1">
            <ShieldAlert className="size-7 text-red-600" />
            Centralized Security & Violation Monitoring
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Monitor users and IP addresses exceeding rate limits in real time, investigate API abuse, and quickly clear cooldowns.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchSecurityAlerts}
            disabled={isFetching}
            className="gap-1.5"
          >
            <RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh data
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase">Total security events</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stats.total}</p>
          </div>
          <div className="p-3 rounded-lg bg-blue-50 text-blue-600">
            <Activity className="size-6" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-red-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-red-600 uppercase">Blocked</p>
            <p className="text-2xl font-bold text-red-700 mt-1">{stats.blocked}</p>
          </div>
          <div className="p-3 rounded-lg bg-red-50 text-red-600">
            <ShieldAlert className="size-6" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-amber-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-amber-600 uppercase">Warnings</p>
            <p className="text-2xl font-bold text-amber-700 mt-1">{stats.warning}</p>
          </div>
          <div className="p-3 rounded-lg bg-amber-50 text-amber-600">
            <AlertTriangle className="size-6" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-emerald-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-emerald-600 uppercase">Unblocked</p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">{stats.unblocked}</p>
          </div>
          <div className="p-3 rounded-lg bg-emerald-50 text-emerald-600">
            <ShieldCheck className="size-6" />
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="size-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by user ID, email, client IP, or API endpoint..."
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "ALL", label: `All (${stats.total})` },
              { key: "BLOCKED", label: `Blocked (${stats.blocked})` },
              { key: "WARNING", label: `Warnings (${stats.warning})` },
              { key: "UNBLOCKED", label: `Unblocked (${stats.unblocked})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                statusFilter === tab.key
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Centralized Table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                <th className="py-3.5 px-4">Offender (User / Email)</th>
                <th className="py-3.5 px-4">IP Address (Client IP)</th>
                <th className="py-3.5 px-4">Affected feature</th>
                <th className="py-3.5 px-4">Request Count</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Time</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {filteredAlerts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    No security violations match the current filters.
                  </td>
                </tr>
              ) : (
                filteredAlerts.map((alert) => {
                  const loadingKey = alert.clientKey || alert.id;
                  const isUnblocking = Boolean(unblockingKeys[loadingKey]);

                  return (
                    <tr
                      key={alert.id}
                      className="hover:bg-gray-50/80 transition-colors"
                    >
                      {/* Offender */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-gray-900 flex items-center gap-1.5">
                          <User className="size-3.5 text-blue-600 shrink-0" />
                          <span>{alert.email}</span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          {alert.userId !== null ? (
                            <span className="inline-block rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-blue-700 border border-blue-200">
                              User ID: #{alert.userId}
                            </span>
                          ) : (
                            <span className="inline-block rounded bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium text-gray-600">
                              Anonymous IP
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Client IP */}
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 font-mono text-xs bg-gray-100 text-gray-800 px-2 py-1 rounded border border-gray-200">
                          <Globe className="size-3 text-gray-500" />
                          {alert.clientIp}
                        </span>
                      </td>

                      {/* Affected feature */}
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-semibold text-indigo-700">
                          {getSecurityAlertFeatureLabel(alert)}
                        </div>
                        <div className="text-[11px] text-gray-500 mt-1">
                          {alert.title}
                        </div>
                      </td>

                      {/* Count & Storage */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-gray-900">
                          {alert.requestCount > 0 ? `${alert.requestCount} requests` : "Rate limit exceeded"}
                        </div>
                        {/* <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 mt-1">
                          <Server className="size-2.5" />
                          {alert.storageMode}
                        </span> */}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        {renderStatusBadge(alert)}
                      </td>

                      {/* Time */}
                      <td className="py-3.5 px-4 text-xs text-gray-500 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <Clock className="size-3 text-gray-400" />
                          {alert.timestamp
                            ? new Date(alert.timestamp).toLocaleString("en-US")
                            : "N/A"}
                        </div>
                        {alert.unblockedAt && (
                          <div className="text-[11px] text-emerald-600 mt-0.5">
                            Unblocked at: {new Date(alert.unblockedAt).toLocaleTimeString("en-US")}
                          </div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedAlertId(alert.id)}
                            className="text-xs border-gray-200 text-gray-700 hover:bg-gray-100"
                          >
                            <Eye className="size-3.5 mr-1" />
                            View details
                          </Button>

                          {alert.status === "UNBLOCKED" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled
                              className="text-xs border-emerald-200 bg-emerald-50 text-emerald-700"
                            >
                              <ShieldCheck className="size-3.5 mr-1" />
                              Unblocked
                            </Button>
                          ) : (suspendedKeys[alert.clientKey || alert.id] || (alert.userId !== null && suspendedUserIds[alert.userId])) ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={Boolean(suspendingKeys[alert.clientKey || alert.id])}
                              onClick={() => handleUnsuspend(alert)}
                              className="text-xs border-emerald-500 text-emerald-700 hover:bg-emerald-50"
                            >
                              {suspendingKeys[alert.clientKey || alert.id] ? (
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
                              disabled={Boolean(suspendingKeys[alert.clientKey || alert.id])}
                              onClick={() => handleSuspend(alert)}
                              className="text-xs border-red-500 text-red-700 hover:bg-red-50"
                            >
                              {suspendingKeys[alert.clientKey || alert.id] ? (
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
                              disabled={isUnblocking}
                              onClick={() => handleUnblock(alert)}
                              className="text-xs border-amber-500 text-amber-700 hover:bg-amber-50"
                            >
                              {isUnblocking ? (
                                <RefreshCw className="size-3.5 animate-spin mr-1" />
                              ) : (
                                <Unlock className="size-3.5 mr-1" />
                              )}
                              Quick unblock
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Violation Detail Modal */}
      {selectedAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="size-5 text-red-600" />
                <h2 className="text-lg font-bold text-gray-900">
                  Security Violation Details & Subject History
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAlertId(null)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-200/60"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 text-sm">
              {/* Status & Summary Banner */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <div className="text-xs text-gray-500">Current status</div>
                  <div className="mt-1">{renderStatusBadge(selectedAlert)}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-gray-500">Occurred at</div>
                  <div className="font-semibold text-gray-800 mt-0.5">
                    {new Date(selectedAlert.timestamp).toLocaleString("en-US")}
                  </div>
                </div>
              </div>

              {/* Grid Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-lg border border-gray-200 bg-white">
                  <p className="text-xs text-gray-500">Offender (Email)</p>
                  <p className="font-bold text-gray-900 mt-0.5 break-all">
                    {selectedAlert.email}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-gray-200 bg-white">
                  <p className="text-xs text-gray-500">User ID / Identifier</p>
                  <p className="font-bold text-blue-700 mt-0.5">
                    {selectedAlert.userId !== null
                      ? `#${selectedAlert.userId} (${selectedAlert.clientKey})`
                      : `Guest - ${selectedAlert.clientKey}`}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-gray-200 bg-white">
                  <p className="text-xs text-gray-500">IP Address (Client IP)</p>
                  <p className="font-mono font-semibold text-gray-900 mt-0.5">
                    {selectedAlert.clientIp}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-gray-200 bg-white">
                  <p className="text-xs text-gray-500">Request Count & Storage</p>
                  <p className="font-bold text-red-600 mt-0.5">
                    {/* {selectedAlert.requestCount} requests ({selectedAlert.storageMode}) */}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-gray-200 bg-white sm:col-span-2">
                  <p className="text-xs text-gray-500">Affected feature</p>
                  <p className="font-semibold text-gray-900 mt-0.5 capitalize">
                    {getSecurityAlertFeatureLabel(selectedAlert)}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-gray-200 bg-white sm:col-span-2">
                  <p className="text-xs text-gray-500">System message</p>
                  <p className="text-gray-800 mt-0.5">{selectedAlert.message}</p>
                </div>
              </div>

              {/* Offender Violation History */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5">
                  Violation history for this subject ({offenderHistory.length} events)
                </h3>
                <div className="border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-48 overflow-y-auto">
                  {offenderHistory.map((h) => (
                    <div
                      key={h.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-indigo-700">
                          {getSecurityAlertFeatureLabel(h)}
                        </span>
                        <span className="text-gray-500 ml-2">
                          ({h.requestCount} reqs)
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {renderStatusBadge(h)}
                        <span className="text-gray-400">
                          {new Date(h.timestamp).toLocaleTimeString("en-US")}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex items-center justify-end gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedAlertId(null)}
              >
                Close
              </Button>
              {selectedAlert.status !== "UNBLOCKED" && (
                (suspendedKeys[selectedAlert.clientKey || selectedAlert.id] || (selectedAlert.userId !== null && suspendedUserIds[selectedAlert.userId])) ? (
                  <Button
                    size="sm"
                    disabled={Boolean(suspendingKeys[selectedAlert.clientKey || selectedAlert.id])}
                    onClick={() => handleUnsuspend(selectedAlert)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    {suspendingKeys[selectedAlert.clientKey || selectedAlert.id] ? (
                      <RefreshCw className="size-4 mr-1.5 animate-spin" />
                    ) : (
                      <Unlock className="size-4 mr-1.5" />
                    )}
                    Reactivate account
                  </Button>
                ) : selectedAlert.status === "WARNING" ? (
                  <Button
                    size="sm"
                    disabled={Boolean(suspendingKeys[selectedAlert.clientKey || selectedAlert.id])}
                    onClick={() => handleSuspend(selectedAlert)}
                    className="bg-red-600 hover:bg-red-700 text-white"
                  >
                    {suspendingKeys[selectedAlert.clientKey || selectedAlert.id] ? (
                      <RefreshCw className="size-4 mr-1.5 animate-spin" />
                    ) : (
                      <Ban className="size-4 mr-1.5" />
                    )}
                    Suspend account
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={Boolean(unblockingKeys[selectedAlert.clientKey || selectedAlert.id])}
                    onClick={() => handleUnblock(selectedAlert)}
                    className="bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    <Unlock className="size-4 mr-1.5" />
                    Quick unblock (Clear cooldown)
                  </Button>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SecurityAlertsManagementPage;
