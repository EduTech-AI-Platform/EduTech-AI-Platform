import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "@/shared/auth/store/store";
import {
  clearAll as clearAllAction,
  markAllAsRead as markAllAsReadAction,
  markAsRead as markAsReadAction,
  removeNotification as removeNotificationAction,
} from "../store/notificationSlice";
import { useWebSocketNotification } from "../context/WebSocketNotificationContext";
import { notificationApi } from "../api/notificationApi";

export const useNotifications = () => {
  const dispatch = useDispatch();
  const notifications = useSelector((state: RootState) => state.notification.items);
  const unreadCount = useSelector((state: RootState) => state.notification.unreadCount);
  const { isConnected } = useWebSocketNotification();

  const markAsRead = (id: string) => {
    const target = notifications.find((n) => n.id === id || String(n.dbId) === id);
    dispatch(markAsReadAction(id));
    if (target?.dbId) {
      notificationApi.markAsRead(target.dbId).catch((err) => {
        console.error("Failed to mark notification as read:", err);
      });
    }
  };

  const markAllAsRead = () => {
    dispatch(markAllAsReadAction());
    notificationApi.markAllAsRead().catch((err) => {
      console.error("Failed to mark all notifications as read:", err);
    });
  };

  const removeNotification = (id: string) => {
    const target = notifications.find((n) => n.id === id || String(n.dbId) === id);
    dispatch(removeNotificationAction(id));
    if (target?.dbId) {
      notificationApi.deleteNotification(target.dbId).catch((err) => {
        console.error("Failed to delete notification:", err);
      });
    }
  };

  const clearAll = () => {
    dispatch(clearAllAction());
  };

  return {
    notifications,
    unreadCount,
    isConnected,
    markAsRead,
    markAllAsRead,
    removeNotification,
    clearAll,
  };
};
