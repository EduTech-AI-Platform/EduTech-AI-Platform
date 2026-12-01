import axiosInstance from "@/shared/api/axios";
import type {
  CalendarActivateRequest,
  CalendarActivationPreviewResponse,
  CalendarBlockResponse,
  CalendarDetailResponse,
  CalendarOverviewChartResponse,
  CalendarRecalculatePreviewRequest,
  CalendarSaveAsNewRequest,
  CalendarSaveDraftRequest,
  CalendarVersionSummaryResponse,
} from "../types/calendar.types";
import type { TopicActivitySummaryDTO } from "../types/topic-activity.types";
import { topicActivityApi } from "./topic-activity.api";

export interface ClassStaffResponse {
  id: number;
  trainingClassId: number;
  userId: number;
  userCode?: string;
  userEmail?: string;
  userFullName?: string;
  roleId?: number;
  roleCode?: string;
  roleName?: string;
}

export interface SlotPatternOption {
  id: number;
  code: string;
  name: string;
  displayOption?: string;
}

export interface SlotSectionOption {
  id: number;
  slotPatternId?: number;
  /** MONDAY ... SUNDAY */
  dayOfWeek: string;
  sectionNo: number;
  /** HH:mm:ss */
  startTime: string;
  endTime: string;
  durationMinutes?: number;
}

export interface OccupiedRoomSlot {
  roomId?: number;
  roomCode?: string;
  roomName?: string;
  venue?: string;
  date: string;
  slotSectionId?: number;
  fromTime?: string;
  toTime?: string;
  classId?: number;
  classCode?: string;
  className?: string;
  activityName?: string;
}

export const calendarQueryKeys = {
  all: ["calendars"] as const,
  versions: (classId: number) => ["calendars", "class", classId, "versions"] as const,
  detail: (versionId: number) => ["calendars", "detail", versionId] as const,
  activationPreview: (versionId: number) => ["calendars", "activation-preview", versionId] as const,
  overviewChart: (versionId: number) => ["calendars", "overview-chart", versionId] as const,
  slotPatterns: ["calendars", "slot-patterns"] as const,
  slotSections: (patternId: number) => ["calendars", "slot-sections", patternId] as const,
  classStaffs: (classId: number) => ["calendars", "class-staffs", classId] as const,
  trainingFormats: ["calendars", "training-formats"] as const,
  occupiedRooms: (versionId: number) => ["calendars", "occupied-rooms", versionId] as const,
};

export const calendarApi = {
  getVersions: async (classId: number): Promise<CalendarVersionSummaryResponse[]> => {
    const { data } = await axiosInstance.get<CalendarVersionSummaryResponse[]>(
      `/training-classes/${classId}/calendars`
    );
    return data;
  },

  generateInitial: async (classId: number): Promise<CalendarDetailResponse> => {
    const { data } = await axiosInstance.post<CalendarDetailResponse>(
      `/training-classes/${classId}/calendars/generate`
    );
    return data;
  },

  getDetail: async (versionId: number): Promise<CalendarDetailResponse> => {
    const { data } = await axiosInstance.get<CalendarDetailResponse>(
      `/calendars/${versionId}`
    );
    return data;
  },

  getCalendarDetail: async (versionId: number): Promise<CalendarDetailResponse> => {
    const { data } = await axiosInstance.get<CalendarDetailResponse>(
      `/calendars/${versionId}`
    );
    return data;
  },

  previewRecalculate: async (
    versionId: number,
    payload: CalendarRecalculatePreviewRequest
  ): Promise<CalendarDetailResponse> => {
    const { data } = await axiosInstance.post<CalendarDetailResponse>(
      `/calendars/${versionId}/recalculate-preview`,
      payload
    );
    return data;
  },

  saveDraft: async (
    versionId: number,
    payload: CalendarSaveDraftRequest
  ): Promise<CalendarDetailResponse> => {
    console.log(`[API PUT /api/calendars/${versionId}] Payload:`, payload);
    const { data } = await axiosInstance.put<CalendarDetailResponse>(
      `/calendars/${versionId}`,
      payload
    );
    return data;
  },

  saveAsNew: async (
    versionId: number,
    payload: CalendarSaveAsNewRequest
  ): Promise<CalendarDetailResponse> => {
    console.log(`[API POST /api/calendars/${versionId}/save-as-new] Payload:`, payload);
    const { data } = await axiosInstance.post<CalendarDetailResponse>(
      `/calendars/${versionId}/save-as-new`,
      payload
    );
    return data;
  },

  activate: async (
    versionId: number,
    payload?: CalendarActivateRequest
  ): Promise<CalendarDetailResponse> => {
    const { data } = await axiosInstance.post<CalendarDetailResponse>(
      `/calendars/${versionId}/activate`,
      payload || {}
    );
    return data;
  },

  getActivationPreview: async (
    versionId: number
  ): Promise<CalendarActivationPreviewResponse> => {
    const { data } = await axiosInstance.get<CalendarActivationPreviewResponse>(
      `/calendars/${versionId}/activation-preview`
    );
    return data;
  },

  getOverviewChart: async (versionId: number): Promise<CalendarOverviewChartResponse> => {
    const { data } = await axiosInstance.get<CalendarOverviewChartResponse>(
      `/calendars/${versionId}/overview-chart`
    );
    return data;
  },

  getOccupiedRooms: async (versionId: number): Promise<OccupiedRoomSlot[]> => {
    const { data } = await axiosInstance.get<OccupiedRoomSlot[]>(
      `/calendars/${versionId}/occupied-rooms`
    );
    return data;
  },

  exportCalendar: async (versionId: number, type: "standard" | "detailed" = "detailed"): Promise<Blob> => {
    const response = await axiosInstance.get(`/calendars/${versionId}/export`, {
      params: { type },
      responseType: "blob",
    });
    return response.data;
  },

  getSlotPatterns: async (): Promise<SlotPatternOption[]> => {
    try {
      const { data } = await axiosInstance.get<{ content: SlotPatternOption[] }>("/slot-patterns", {
        params: { size: 100 },
      });
      return data.content || (data as unknown as SlotPatternOption[]) || [];
    } catch {
      return [];
    }
  },

  /** Sections (day of week + section no + time range) of one slot pattern. */
  getSlotSections: async (patternId: number): Promise<SlotSectionOption[]> => {
    const { data } = await axiosInstance.get<{ slotSections?: SlotSectionOption[] }>(
      `/slot-patterns/${patternId}`
    );
    return data.slotSections || [];
  },

  getClassStaffs: async (classId: number): Promise<ClassStaffResponse[]> => {
    const { data } = await axiosInstance.get<ClassStaffResponse[]>(
      `/training-classes/${classId}/staffs`
    );
    return data;
  },

  /** Original activities of a topic session (used by "Extract Activities"). */
  getTopicSessionActivities: async (sessionId: number): Promise<TopicActivitySummaryDTO[]> => {
    const res = await topicActivityApi.getPage(
      { page: 0, size: 100, sort: "orderNo,asc" },
      undefined,
      { sessionId, isActive: true }
    );
    return [...res.content].sort((a, b) => a.orderNo - b.orderNo);
  },

  /** Get block template from Topic syllabus for "Add topic with syllabus" */
  getTopicBlockTemplate: async (
    topicId: number,
    slotPatternId?: number,
    combine = false
  ): Promise<CalendarBlockResponse> => {
    const { data } = await axiosInstance.get<CalendarBlockResponse>(
      "/calendars/topic-block-template",
      {
        params: { topicId, slotPatternId, combine },
      }
    );
    return data;
  },

  /** Reload all topic blocks and days directly from the latest Topic syllabus */
  reloadFromSyllabus: async (versionId: number): Promise<CalendarDetailResponse> => {
    const { data } = await axiosInstance.post<CalendarDetailResponse>(
      `/calendars/${versionId}/reload-from-syllabus`
    );
    return data;
  },
};
