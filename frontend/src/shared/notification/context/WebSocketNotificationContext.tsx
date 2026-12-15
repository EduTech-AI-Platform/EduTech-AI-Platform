import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { useIdleDetector } from "@/shared/hooks/useIdleDetector";
import { Client, type IMessage, type StompSubscription } from "@stomp/stompjs";
import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "@/shared/auth/store/store";
import { addNotification, clearAll, setNotifications } from "../store/notificationSlice";
import { notificationApi, type NotificationDto } from "../api/notificationApi";
import type { LiveNotification } from "../types/notification.types";
import { toast } from "sonner";

type NotificationListener = (notification: LiveNotification) => void;
type TopicListener<T = unknown> = (data: T) => void;

interface WebSocketNotificationContextType {
  isConnected: boolean;
  subscribeToType: (type: string, listener: NotificationListener) => () => void;
  publish: (destination: string, body: unknown) => void;
  subscribeTopic: <T = unknown>(topic: string, listener: TopicListener<T>) => () => void;
}

const WebSocketNotificationContext = createContext<WebSocketNotificationContextType>({
  isConnected: false,
  subscribeToType: () => () => { },
  publish: () => { },
  subscribeTopic: () => () => { },
});

const getWebSocketUrl = () => {
  const configuredWsUrl = import.meta.env.VITE_WS_URL;
  if (typeof configuredWsUrl === "string" && configuredWsUrl.trim()) {
    return configuredWsUrl.trim();
  }
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws/notifications`;
};

const NOTIFICATION_PERMISSION_TOPICS = new Set(["SECURITY_ALERT_READ"]);

const mapDtoToNotification = (dto: NotificationDto): LiveNotification => ({
  id: dto.id || String(dto.dbId ?? crypto.randomUUID()),
  dbId: dto.dbId,
  type: dto.type || "GENERAL",
  title: dto.title || "Notification",
  message: dto.message || "",
  severity: dto.severity || "INFO",
  timestamp: dto.timestamp || new Date().toISOString(),
  read: Boolean(dto.read),
  readAt: dto.readAt,
  actionUrl: dto.actionUrl,
  metadata: dto.metadata,
});

export const WebSocketNotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isConnected, setIsConnected] = useState(false);
  const token = useSelector((state: RootState) => state.auth.token);
  const role = useSelector((state: RootState) => state.auth.role);
  const dispatch = useDispatch();
  const accessQuery = useCurrentAccess();
  const authPermissions = useSelector((state: RootState) => state.auth.permissions);
  const permissions = useMemo(() => {
    return accessQuery.data?.permissionCodes ?? authPermissions ?? [];
  }, [accessQuery.data?.permissionCodes, authPermissions]);

  const permissionsKey = useMemo(() => {
    return Array.isArray(permissions)
      ? [...permissions].filter((p) => typeof p === "string" && NOTIFICATION_PERMISSION_TOPICS.has(p.trim().toUpperCase())).sort().join(",")
      : "";
  }, [permissions]);

  const clientRef = useRef<Client | null>(null);
  const listenersRef = useRef<Map<string, Set<NotificationListener>>>(new Map());
  const topicListenersRef = useRef<Map<string, Set<TopicListener<any>>>>(new Map());
  const topicSubscriptionsRef = useRef<Map<string, StompSubscription>>(new Map());

  useEffect(() => {
    let active = true;

    if (!token) {
      dispatch(clearAll());
      return () => {
        active = false;
      };
    }

    // Clear the previous account's items, then hydrate this user's persisted notifications.
    dispatch(clearAll());
    Promise.all([
      notificationApi.getMyNotifications({ page: 0, size: 100 }),
      notificationApi.getUnreadCount(),
    ])
      .then(([notificationsResponse, unreadResponse]) => {
        if (!active) return;
        const payload = notificationsResponse.data;
        const items = Array.isArray(payload) ? payload : payload.content;

        // The reducer merges WebSocket notifications that arrived while this request was in flight.
        dispatch(setNotifications({
          items: items.map(mapDtoToNotification),
          unreadCount: unreadResponse.data.unreadCount,
        }));
      })
      .catch((error: unknown) => {
        if (active) {
          console.error("Failed to load persisted notifications:", error);
        }
      });

    return () => {
      active = false;
    };
  }, [dispatch, token]);

  const publish = (destination: string, body: unknown) => {
    if (clientRef.current?.connected) {
      clientRef.current.publish({
        destination,
        body: JSON.stringify(body),
      });
    }
  };

  useIdleDetector({
    timeoutMs: 120000,
    enabled: isConnected && !!token,
    onIdle: () => {
      publish("/app/presence.status", { status: "IDLE" });
    },
    onActive: () => {
      publish("/app/presence.status", { status: "ACTIVE" });
    },
  });

  const subscribeToType = (type: string, listener: NotificationListener) => {
    if (!listenersRef.current.has(type)) {
      listenersRef.current.set(type, new Set());
    }
    listenersRef.current.get(type)!.add(listener);

    return () => {
      const set = listenersRef.current.get(type);
      if (set) {
        set.delete(listener);
        if (set.size === 0) {
          listenersRef.current.delete(type);
        }
      }
    };
  };

  function subscribeTopic<T = unknown>(topic: string, listener: TopicListener<T>) {
    if (!topicListenersRef.current.has(topic)) {
      topicListenersRef.current.set(topic, new Set());
    }
    topicListenersRef.current.get(topic)!.add(listener);

    if (clientRef.current?.connected && !topicSubscriptionsRef.current.has(topic)) {
      const sub = clientRef.current.subscribe(topic, (msg: IMessage) => {
        try {
          const parsed = JSON.parse(msg.body);
          const listeners = topicListenersRef.current.get(topic);
          if (listeners) {
            listeners.forEach((fn) => fn(parsed));
          }
        } catch (e) {
          console.error(e);
        }
      });
      topicSubscriptionsRef.current.set(topic, sub);
    }

    return () => {
      const listeners = topicListenersRef.current.get(topic);
      if (listeners) {
        listeners.delete(listener);
        if (listeners.size === 0) {
          topicListenersRef.current.delete(topic);
          const sub = topicSubscriptionsRef.current.get(topic);
          if (sub) {
            sub.unsubscribe();
            topicSubscriptionsRef.current.delete(topic);
          }
        }
      }
    };
  };

  const notifyListeners = (notification: LiveNotification) => {
    const specificListeners = listenersRef.current.get(notification.type);
    if (specificListeners) {
      specificListeners.forEach((fn) => {
        try {
          fn(notification);
        } catch (e) {
          console.error(e);
        }
      });
    }

    const wildcardListeners = listenersRef.current.get("*");
    if (wildcardListeners) {
      wildcardListeners.forEach((fn) => {
        try {
          fn(notification);
        } catch (e) {
          console.error(e);
        }
      });
    }
  };

  const showToast = (notification: LiveNotification) => {
    const options = {
      description: notification.message,
      duration: notification.severity === "CRITICAL" ? 8000 : 5000,
    };

    switch (notification.severity) {
      case "CRITICAL":
      case "ERROR":
        toast.error(notification.title, options);
        break;
      case "WARNING":
        toast.warning(notification.title, options);
        break;
      case "SUCCESS":
        toast.success(notification.title, options);
        break;
      case "INFO":
      default:
        toast.info(notification.title, options);
        break;
    }
  };

  const handleIncomingMessage = (message: IMessage) => {
    try {
      const raw = JSON.parse(message.body);
      const notification: LiveNotification = {
        id: raw.id || crypto.randomUUID(),
        dbId: raw.dbId,
        type: raw.type || "GENERAL",
        title: raw.title || "Notification",
        message: raw.message || "",
        severity: raw.severity || "INFO",
        timestamp: raw.timestamp || new Date().toISOString(),
        read: false,
        actionUrl: raw.actionUrl,
        metadata: raw.metadata,
      };

      dispatch(addNotification(notification));
      showToast(notification);
      notifyListeners(notification);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (!token) {
      if (clientRef.current) {
        clientRef.current.deactivate();
        clientRef.current = null;
        setIsConnected(false);
      }
      return;
    }

    const client = new Client({
      brokerURL: getWebSocketUrl(),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      reconnectDelay: 10000,
      heartbeatIncoming: 25000,
      heartbeatOutgoing: 25000,

      onConnect: () => {
        setIsConnected(true);

        client.subscribe("/topic/notifications", handleIncomingMessage);
        client.subscribe("/user/queue/notifications", handleIncomingMessage);

        if (role) {
          const cleanRole = role.replace(/^ROLE_/, "").toUpperCase();
          client.subscribe(`/topic/role.${cleanRole}`, handleIncomingMessage);
        }

        if (Array.isArray(permissions)) {
          permissions.forEach((perm) => {
            if (perm && typeof perm === "string") {
              const cleanPerm = perm.trim().toUpperCase();
              if (NOTIFICATION_PERMISSION_TOPICS.has(cleanPerm)) {
                client.subscribe(`/topic/permission.${cleanPerm}`, handleIncomingMessage);
              }
            }
          });
        }

        topicSubscriptionsRef.current.clear();
        topicListenersRef.current.forEach((_, topic) => {
          const sub = client.subscribe(topic, (msg: IMessage) => {
            try {
              const parsed = JSON.parse(msg.body);
              const listeners = topicListenersRef.current.get(topic);
              if (listeners) {
                listeners.forEach((fn) => fn(parsed));
              }
            } catch (e) {
              console.error(e);
            }
          });
          topicSubscriptionsRef.current.set(topic, sub);
        });

        client.publish({
          destination: "/app/presence.status",
          body: JSON.stringify({ status: "ACTIVE" }),
        });
      },

      onDisconnect: () => {
        setIsConnected(false);
        topicSubscriptionsRef.current.clear();
      },

      onStompError: (frame) => {
        console.error("STOMP error:", frame);
      },
    });

    client.activate();
    clientRef.current = client;

    return () => {
      client.deactivate();
      clientRef.current = null;
      setIsConnected(false);
      topicSubscriptionsRef.current.clear();
    };
  }, [token, role, permissionsKey]);

  return (
    <WebSocketNotificationContext.Provider
      value={{ isConnected, subscribeToType, publish, subscribeTopic }}
    >
      {children}
    </WebSocketNotificationContext.Provider>
  );
};

export const useWebSocketNotification = () => useContext(WebSocketNotificationContext);
