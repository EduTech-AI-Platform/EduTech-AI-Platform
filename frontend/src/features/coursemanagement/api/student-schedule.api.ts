import axiosInstance from "@/shared/api/axios";
import type { StudentSchedule, StudentScheduleClasses, StudentScheduleItem } from "../types/student-schedule.types";

export const studentScheduleApi = {
  classes: async (signal?: AbortSignal) => {
    const { data } = await axiosInstance.get<StudentScheduleClasses>("/v1/me/training-classes", { signal });
    return data;
  },
  schedule: async (from: string, to: string, classId?: number, signal?: AbortSignal) => {
    const { data } = await axiosInstance.get<StudentSchedule>("/v1/me/schedule", { params: { from, to, classId }, signal });
    return data;
  },
  next: async (classId?: number, signal?: AbortSignal) => {
    const { data } = await axiosInstance.get<{ item: StudentScheduleItem | null }>("/v1/me/schedule/next", { params: { classId }, signal });
    return data.item;
  },
};
