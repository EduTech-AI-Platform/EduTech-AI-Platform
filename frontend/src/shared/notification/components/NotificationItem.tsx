import React from "react";
import type { LiveNotification } from "../types/notification.types";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Flame,
  Info,
  X,
} from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { useNavigate } from "react-router-dom";

interface NotificationItemProps {
  notification: LiveNotification;
  onMarkAsRead: (id: string) => void;
  onRemove: (id: string) => void;
  onCloseDropdown?: () => void;
}

const formatTimeAgo = (isoString: string) => {
  try {
    const date = new Date(isoString);
    const now = new Date();
    const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
    if (diffSec < 60) return "Just now";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return `${Math.floor(diffSec / 86400)}d ago`;
  } catch {
    return isoString;
  }
};

const getSeverityIcon = (severity: LiveNotification["severity"]) => {
  switch (severity) {
    case "CRITICAL":
      return <Flame className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />;
    case "ERROR":
      return <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />;
    case "WARNING":
      return <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />;
    case "SUCCESS":
      return <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />;
    case "INFO":
    default:
      return <Info className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />;
  }
};

export const NotificationItem: React.FC<NotificationItemProps> = ({
  notification,
  onMarkAsRead,
  onRemove,
  onCloseDropdown,
}) => {
  const navigate = useNavigate();

  const handleClick = () => {
    if (!notification.read) {
      onMarkAsRead(notification.id);
    }
    if (notification.actionUrl) {
      if (notification.actionUrl.startsWith("http")) {
        window.open(notification.actionUrl, "_blank");
      } else {
        navigate(notification.actionUrl);
      }
      onCloseDropdown?.();
    }
  };

  return (
    <div
      onClick={handleClick}
      className={cn(
        "group relative flex items-start gap-3 p-3 rounded-lg border transition-all text-left",
        notification.actionUrl ? "cursor-pointer hover:border-primary/40 hover:bg-muted/50" : "hover:bg-muted/30",
        notification.read
          ? "bg-background/50 border-border/40 opacity-75"
          : "bg-muted/20 border-border shadow-xs"
      )}
    >
      {getSeverityIcon(notification.severity)}

      <div className="flex-1 min-w-0 pr-6">
        <div className="flex items-center gap-2">
          <p
            className={cn(
              "text-xs truncate",
              notification.read ? "font-medium text-foreground/80" : "font-semibold text-foreground"
            )}
          >
            {notification.title}
          </p>
          {!notification.read && (
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500 shrink-0" />
          )}
        </div>

        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
          {notification.message}
        </p>

        <div className="flex items-center gap-2 mt-1.5">
          <span className="text-[10px] text-muted-foreground/70">
            {formatTimeAgo(notification.timestamp)}
          </span>

          {notification.actionUrl && (
            <span className="inline-flex items-center gap-0.5 text-[10px] text-primary hover:underline">
              View <ExternalLink className="h-2.5 w-2.5" />
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRemove(notification.id);
        }}
        className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
