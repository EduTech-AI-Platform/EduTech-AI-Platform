import axiosInstance from "@/shared/api/axios";

export type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "LEAVE";

export interface Slot {
  date: string;
  sectionNo: number;
  fromTime: string;
  toTime: string;
}

export interface Cell {
  date: string;
  sectionNo: number;
  status: AttendanceStatus | null;
  note: string | null;
  applicable: boolean;
}

export interface Row {
  enrollmentId: number;
  traineeCode: string | null;
  traineeName: string | null;
  enrollmentStatus: string | null;
  cells: Cell[];
}

export interface ClassAttendanceResponse {
  classId: number;
  classCode: string;
  calendarVersion: string;
  slots: Slot[];
  rows: Row[];
}

export interface UpdateItem {
  enrollmentId: number;
  date: string;
  sectionNo: number;
  status: AttendanceStatus | null;
  note?: string | null;
}

export interface MyClassOption {
  classId: number;
  classCode: string;
  className: string;
  status: string;
}

export interface MyAttendanceSummary {
  totalSlots: number;
  applicableSlots: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  leaveCount: number;
  unrecordedCount: number;
  attendanceRate: number;
}

export interface MySessionAttendance {
  date: string;
  sectionNo: number;
  fromTime: string | null;
  toTime: string | null;
  status: AttendanceStatus | null;
  note: string | null;
  applicable: boolean;
}

export interface MyAttendanceResponse {
  classId: number | null;
  classCode: string | null;
  className: string | null;
  calendarVersion: string | null;
  availableClasses: MyClassOption[];
  summary: MyAttendanceSummary | null;
  sessions: MySessionAttendance[];
}

export const attendanceQueryKeys = {
  all: ["attendance"] as const,
  matrix: (classId: number) => ["attendance", "class", classId] as const,
  myAttendance: (classId?: number) => ["attendance", "me", classId ?? "default"] as const,
};

export const attendanceApi = {
  getClassAttendance: async (classId: number): Promise<ClassAttendanceResponse> => {
    const { data } = await axiosInstance.get<ClassAttendanceResponse>(
      `/v1/training-classes/${classId}/attendance`
    );
    return data;
  },

  saveClassAttendance: async (
    classId: number,
    items: UpdateItem[]
  ): Promise<ClassAttendanceResponse> => {
    const { data } = await axiosInstance.put<ClassAttendanceResponse>(
      `/v1/training-classes/${classId}/attendance`,
      items
    );
    return data;
  },

  getMyAttendance: async (classId?: number): Promise<MyAttendanceResponse> => {
    const { data } = await axiosInstance.get<MyAttendanceResponse>("/v1/me/attendance", {
      params: classId ? { classId } : undefined,
    });
    return data;
  },
};
