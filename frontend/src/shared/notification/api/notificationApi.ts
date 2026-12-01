import axiosInstance from "@/shared/api/axios";
import type { LiveNotification } from "../types/notification.types";

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

export interface NotificationDto {
  id: string;
  dbId?: number;
  type: string;
  title: string;
  message: string;
  severity: LiveNotification["severity"];
  timestamp: string;
  read: boolean;
  readAt?: string;
  actionUrl?: string;
  metadata?: Record<string, unknown>;
}

export interface SecurityAlertFilterParams {
  status?: string;
  severity?: string;
  search?: string;
  page?: number;
  size?: number;
}

export interface UnblockResponse {
  message: string;
  userId?: number;
  clientKey?: string;
  status: string;
  updatedAlerts: number;
}

export const notificationApi = {
  getMyNotifications: (params?: { page?: number; size?: number; unreadOnly?: boolean }) => {
    return axiosInstance.get<PageResponse<NotificationDto> | NotificationDto[]>("/notifications", {
      params,
    });
  },

  getUnreadCount: () => {
    return axiosInstance.get<{ unreadCount: number }>("/notifications/unread-count");
  },

  markAsRead: (id: number | string) => {
    return axiosInstance.patch<NotificationDto>(`/notifications/${id}/read`);
  },

  markAllAsRead: () => {
    return axiosInstance.patch<{ message: string }>("/notifications/read-all");
  },

  deleteNotification: (id: number | string) => {
    return axiosInstance.delete<{ message: string }>(`/notifications/${id}`);
  },

  getSecurityAlerts: (params?: SecurityAlertFilterParams) => {
    return axiosInstance.get<PageResponse<NotificationDto> | NotificationDto[]>(
      "/notifications/security-alerts",
      { params }
    );
  },

  unblockUserSecurityAlerts: (userId: number) => {
    return axiosInstance.post<UnblockResponse>(`/notifications/security-alerts/unblock/${userId}`);
  },

  unblockClientKeySecurityAlerts: (clientKey: string) => {
    return axiosInstance.post<UnblockResponse>(
      `/notifications/security-alerts/unblock-key`,
      null,
      { params: { clientKey } }
    );
  },
};
