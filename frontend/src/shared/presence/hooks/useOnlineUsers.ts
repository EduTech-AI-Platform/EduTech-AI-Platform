import { useCallback, useEffect, useMemo, useState } from "react";
import { useWebSocketNotification } from "@/shared/notification/context/WebSocketNotificationContext";
import { presenceApi } from "../api/presence.api";
import type { UserPresence } from "../types/presence.types";

export function useOnlineUsers() {
  const [users, setUsers] = useState<UserPresence[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { isConnected, subscribeTopic } = useWebSocketNotification();

  const fetchUsers = useCallback(async () => {
    try {
      const data = await presenceApi.getOnlineUsers();
      if (Array.isArray(data)) {
        setUsers(data);
      }
    } catch {
      /* ignore transient fetch failure */
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers, isConnected]);

  useEffect(() => {
    const handleFocus = () => {
      fetchUsers();
    };
    window.addEventListener("focus", handleFocus);
    const interval = setInterval(fetchUsers, 30000);

    return () => {
      window.removeEventListener("focus", handleFocus);
      clearInterval(interval);
    };
  }, [fetchUsers]);

  useEffect(() => {
    const unsubscribe = subscribeTopic<UserPresence[]>("/topic/presence", (updatedUsers) => {
      if (Array.isArray(updatedUsers)) {
        setUsers(updatedUsers);
      }
    });

    return unsubscribe;
  }, [subscribeTopic]);

  const activeCount = useMemo(
    () => users.filter((u) => u.status === "ACTIVE").length,
    [users]
  );
  const idleCount = useMemo(
    () => users.filter((u) => u.status === "IDLE").length,
    [users]
  );
  const totalOnline = users.length;

  return {
    users,
    totalOnline,
    activeCount,
    idleCount,
    isLoading,
    isConnected,
    refetch: fetchUsers,
  };
}
