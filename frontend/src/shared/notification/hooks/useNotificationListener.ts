import { useEffect, useRef } from "react";
import { useWebSocketNotification } from "../context/WebSocketNotificationContext";
import type { LiveNotification } from "../types/notification.types";

export const useNotificationListener = (
  type: string,
  callback: (notification: LiveNotification) => void
) => {
  const { subscribeToType } = useWebSocketNotification();
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    const unsubscribe = subscribeToType(type, (notification) => {
      callbackRef.current(notification);
    });

    return unsubscribe;
  }, [type, subscribeToType]);
};
