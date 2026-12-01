import type { NotificationDto } from "@/shared/notification/api/notificationApi";
import type { LiveNotification } from "@/shared/notification/types/notification.types";

export interface SecurityViolationMeta {
  userId?: number | string;
  offenderUserId?: number | string;
  email?: string;
  offenderEmail?: string;
  ip?: string;
  clientIp?: string;
  endpoint?: string;
  count?: number;
  requestCount?: number;
  status?: "BLOCKED" | "WARNING" | "UNBLOCKED" | string;
  currentlyBlocked?: boolean;
  targetType?: "USER" | "IP" | string;
  clientKey?: string;
  storageMode?: "REDIS" | "IN_MEMORY" | string;
  cooldownSeconds?: number;
  windowSeconds?: number;
  unblockedAt?: string;
}

export interface ParsedSecurityAlert {
  id: string;
  dbId?: number;
  type: string;
  title: string;
  message: string;
  severity: LiveNotification["severity"];
  timestamp: string;
  read: boolean;
  userId: number | null;
  email: string;
  clientIp: string;
  clientKey: string;
  endpoint: string;
  requestCount: number;
  status: "BLOCKED" | "WARNING" | "UNBLOCKED";
  currentlyBlocked: boolean;
  storageMode: string;
  cooldownSeconds?: number;
  windowSeconds?: number;
  unblockedAt?: string;
  raw: LiveNotification;
}

export function parseSecurityAlert(item: LiveNotification): ParsedSecurityAlert {
  const meta = (item.metadata || {}) as SecurityViolationMeta;
  const rawUserId =
    meta.userId ??
    meta.offenderUserId ??
    (typeof meta.clientKey === "string" && meta.clientKey.startsWith("user:")
      ? meta.clientKey.slice(5)
      : undefined);
  const parsedUserId =
    rawUserId !== undefined && rawUserId !== null && !isNaN(Number(rawUserId))
      ? Number(rawUserId)
      : null;

  const email =
    meta.email ||
    meta.offenderEmail ||
    (parsedUserId !== null ? `User #${parsedUserId}` : "Guest (Not signed in)");
  const clientIp =
    meta.clientIp ||
    meta.ip ||
    (typeof meta.clientKey === "string" && meta.clientKey.startsWith("ip:")
      ? meta.clientKey.slice(3)
      : "127.0.0.1");
  const clientKey =
    meta.clientKey ||
    (parsedUserId !== null ? `user:${parsedUserId}` : `ip:${clientIp}`);
  const endpoint = meta.endpoint || "N/A";
  const requestCount = Number(meta.requestCount ?? meta.count ?? 0);

  let status: ParsedSecurityAlert["status"] = "BLOCKED";
  if (typeof meta.status === "string") {
    const upper = meta.status.toUpperCase();
    if (upper === "WARNING" || upper === "UNBLOCKED" || upper === "BLOCKED") {
      status = upper;
    }
  } else if (item.type === "ABUSE_WARNING" || item.type === "RATE_LIMIT_WARNING") {
    status = "WARNING";
  }

  return {
    id: item.id,
    dbId: item.dbId,
    type: item.type,
    title: item.title,
    message: item.message,
    severity: item.severity,
    timestamp: item.timestamp,
    read: item.read,
    userId: parsedUserId,
    email,
    clientIp,
    clientKey,
    endpoint,
    requestCount,
    status,
    currentlyBlocked: meta.currentlyBlocked !== undefined
      ? Boolean(meta.currentlyBlocked)
      : status === "BLOCKED",
    storageMode: meta.storageMode || "IN_MEMORY",
    cooldownSeconds: meta.cooldownSeconds,
    windowSeconds: meta.windowSeconds,
    unblockedAt: meta.unblockedAt,
    raw: item,
  };
}

export const mapDtoToLiveNotification = (dto: NotificationDto): LiveNotification => ({
  id: dto.id || String(dto.dbId ?? crypto.randomUUID()),
  dbId: dto.dbId,
  type: dto.type || "ABUSE_DETECTION",
  title: dto.title || "Security Alert",
  message: dto.message || "",
  severity: dto.severity || "WARNING",
  timestamp: dto.timestamp || new Date().toISOString(),
  read: Boolean(dto.read),
  readAt: dto.readAt,
  actionUrl: dto.actionUrl,
  metadata: dto.metadata,
});

export function getSecurityAlertDescription(alert: ParsedSecurityAlert): string {
  const featureLabel = getSecurityAlertFeatureLabel(alert);
  const requestLabel = alert.requestCount === 1 ? "request" : "requests";

  return `Attempted to access ${featureLabel} ${alert.requestCount} ${requestLabel}`;
}

export function getSecurityAlertFeatureLabel(alert: ParsedSecurityAlert): string {
  const features = alert.endpoint
    .split("?")[0]
    .split("/")
    .filter((segment) => segment && segment.toLowerCase() !== "api" && segment.toLowerCase() !== "v1")
    .filter((segment) => !/^\d+$/.test(segment))
    .map((segment) => segment.replace(/[-_]/g, " ").replace(/[{}:]/g, "").trim())
    .filter(Boolean);

  return features.length ? features.join(" / ") : "the system";
}
