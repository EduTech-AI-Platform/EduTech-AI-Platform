import axiosInstance from "@/shared/api/axios";
import type { FileFormat, PageResponse } from "@/shared/types";
import type {
  InstructorOption,
  ManagedClassStatus,
  ManagedTrainee,
  ManagedTraineeQuery,
  TeachingClass,
} from "@/features/usermanagement/types/managed-trainee";

/**
 * Spring binds repeated query params (`a=1&a=2`) to List<>, while axios' default serializer
 * produces `a[]=1`. Build URLSearchParams explicitly, like createBaseApiService does.
 */
const toParams = (values: Record<string, unknown>) => {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    if (Array.isArray(value)) {
      value
        .filter((item) => item !== undefined && item !== null && item !== "")
        .forEach((item) => params.append(key, String(item)));
      return;
    }
    params.append(key, String(value));
  });
  return params;
};

const traineeParams = (query: ManagedTraineeQuery = {}) =>
  toParams({
    page: query.page,
    size: query.size,
    sort: query.sort,
    search: query.search?.trim() || undefined,
    enrollmentStatuses: query.enrollmentStatuses,
  });

const exportParams = (format: FileFormat, query: ManagedTraineeQuery = {}) =>
  toParams({
    format,
    search: query.search?.trim() || undefined,
    enrollmentStatuses: query.enrollmentStatuses,
  });

export const managedTraineeQueryKeys = {
  myClasses: (statuses: ManagedClassStatus[]) => ["managed-trainee", "me", "classes", ...statuses] as const,
  instructors: (search: string) => ["managed-trainee", "instructors", search] as const,
  instructorClasses: (userId: number, statuses: ManagedClassStatus[]) =>
    ["managed-trainee", "instructors", userId, "classes", ...statuses] as const,
};

/** Instructor views own trainees — requires MY_TRAINEE_READ. */
export const myTraineeApi = {
  getClasses: async (classStatuses: ManagedClassStatus[] = []): Promise<TeachingClass[]> => {
    const { data } = await axiosInstance.get<TeachingClass[]>("/me/teaching-classes", {
      params: toParams({ classStatuses }),
    });
    return data;
  },

  getTrainees: async (classId: number, query?: ManagedTraineeQuery): Promise<PageResponse<ManagedTrainee>> => {
    const { data } = await axiosInstance.get<PageResponse<ManagedTrainee>>(
      `/me/teaching-classes/${classId}/trainees`,
      { params: traineeParams(query) },
    );
    return data;
  },

  /** Returns the raw axios response (blob + headers) as expected by useProTable.exportFile. */
  exportTrainees: (classId: number, format: FileFormat, query?: ManagedTraineeQuery) =>
    axiosInstance.get(`/me/teaching-classes/${classId}/trainees/export`, {
      params: exportParams(format, query),
      responseType: "blob",
    }),
};

/** Admin / manager views another instructor's trainees — requires INSTRUCTOR_TRAINEE_READ. */
export const instructorTraineeApi = {
  getInstructors: async (
    params: { search?: string; page?: number; size?: number } = {},
  ): Promise<PageResponse<InstructorOption>> => {
    const { data } = await axiosInstance.get<PageResponse<InstructorOption>>(
      "/instructor-trainees/instructors",
      { params: toParams({ ...params, search: params.search?.trim() || undefined }) },
    );
    return data;
  },

  getClasses: async (userId: number, classStatuses: ManagedClassStatus[] = []): Promise<TeachingClass[]> => {
    const { data } = await axiosInstance.get<TeachingClass[]>(
      `/instructor-trainees/instructors/${userId}/classes`,
      { params: toParams({ classStatuses }) },
    );
    return data;
  },

  getTrainees: async (
    userId: number,
    classId: number,
    query?: ManagedTraineeQuery,
  ): Promise<PageResponse<ManagedTrainee>> => {
    const { data } = await axiosInstance.get<PageResponse<ManagedTrainee>>(
      `/instructor-trainees/instructors/${userId}/classes/${classId}/trainees`,
      { params: traineeParams(query) },
    );
    return data;
  },

  exportTrainees: (userId: number, classId: number, format: FileFormat, query?: ManagedTraineeQuery) =>
    axiosInstance.get(`/instructor-trainees/instructors/${userId}/classes/${classId}/trainees/export`, {
      params: exportParams(format, query),
      responseType: "blob",
    }),
};
