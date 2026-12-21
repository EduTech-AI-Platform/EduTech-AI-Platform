import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { LiveNotification } from "../types/notification.types";

interface NotificationState {
  items: LiveNotification[];
  unreadCount: number;
}

const initialState: NotificationState = {
  items: [],
  unreadCount: 0,
};

const notificationSlice = createSlice({
  name: "notification",
  initialState,
  reducers: {
    setNotifications: (
      state,
      action: PayloadAction<{ items: LiveNotification[]; unreadCount?: number }>
    ) => {
      const fetched = action.payload.items;
      const merged: LiveNotification[] = [...fetched];

      for (const existing of state.items) {
        const alreadyPresent = merged.some(
          (item) =>
            item.id === existing.id ||
            (existing.dbId !== undefined && item.dbId === existing.dbId)
        );
        if (!alreadyPresent) {
          merged.unshift(existing);
        }
      }

      state.items = merged.slice(0, 100);
      if (action.payload.unreadCount !== undefined) {
        state.unreadCount = action.payload.unreadCount;
      } else {
        state.unreadCount = state.items.filter((i) => !i.read).length;
      }
    },

    addNotification: (
      state,
      action: PayloadAction<Omit<LiveNotification, "read"> & { read?: boolean }>
    ) => {
      const incoming = action.payload;
      const existingIndex = state.items.findIndex(
        (item) =>
          item.id === incoming.id ||
          (incoming.dbId !== undefined && item.dbId === incoming.dbId)
      );
      if (existingIndex !== -1) {
        if (incoming.dbId !== undefined && state.items[existingIndex].dbId === undefined) {
          state.items[existingIndex].dbId = incoming.dbId;
        }
        return;
      }

      const newItem: LiveNotification = {
        ...incoming,
        read: incoming.read ?? false,
      };

      state.items.unshift(newItem);
      if (state.items.length > 100) {
        state.items.pop();
      }

      if (!newItem.read) {
        state.unreadCount += 1;
      }
    },

    markAsRead: (state, action: PayloadAction<string>) => {
      const item = state.items.find(
        (n) => n.id === action.payload || String(n.dbId) === action.payload
      );
      if (item && !item.read) {
        item.read = true;
        state.unreadCount = Math.max(0, state.unreadCount - 1);
      }
    },

    markAllAsRead: (state) => {
      state.items.forEach((item) => {
        item.read = true;
      });
      state.unreadCount = 0;
    },

    markClientUnblocked: (
      state,
      action: PayloadAction<{ userId?: number | string; clientKey?: string }>
    ) => {
      const { userId, clientKey } = action.payload;
      const nowIso = new Date().toISOString();

      state.items.forEach((item) => {
        const meta = (item.metadata || {}) as Record<string, unknown>;
        const metaUserId = meta.userId ?? meta.offenderUserId;
        const metaClientKey = typeof meta.clientKey === "string" ? meta.clientKey : undefined;

        const matchUser =
          userId !== undefined &&
          metaUserId !== undefined &&
          String(userId) === String(metaUserId);
        const matchKey =
          clientKey !== undefined &&
          metaClientKey !== undefined &&
          clientKey.toLowerCase() === metaClientKey.toLowerCase();

        if (matchUser || matchKey) {
          const currentStatus = typeof meta.status === "string" ? meta.status.toUpperCase() : "BLOCKED";
          item.metadata = {
            ...meta,
            status: currentStatus === "WARNING" ? "WARNING" : "UNBLOCKED",
            currentlyBlocked: false,
            unblockedAt: nowIso,
          };
          if (!item.read) {
            item.read = true;
            state.unreadCount = Math.max(0, state.unreadCount - 1);
          }
        }
      });
    },

    removeNotification: (state, action: PayloadAction<string>) => {
      const index = state.items.findIndex(
        (n) => n.id === action.payload || String(n.dbId) === action.payload
      );
      if (index !== -1) {
        if (!state.items[index].read) {
          state.unreadCount = Math.max(0, state.unreadCount - 1);
        }
        state.items.splice(index, 1);
      }
    },

    clearAll: (state) => {
      state.items = [];
      state.unreadCount = 0;
    },
  },
});

export const {
  setNotifications,
  addNotification,
  markAsRead,
  markAllAsRead,
  markClientUnblocked,
  removeNotification,
  clearAll,
} = notificationSlice.actions;

export default notificationSlice.reducer;
