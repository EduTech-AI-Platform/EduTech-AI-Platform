import axiosInstance from "@/shared/api/axios";
import { createBaseApiService } from "@/shared/api/base-service.api";
import type { PageResponse } from "@/shared/types/common/pageable";
import type {
  TraineeProfile,
  TraineeSaveRequest,
  TrainingHistoryItem,
  TraineeFilterDTO,
} from "../types/trainee.types";

const baseTraineeService = createBaseApiService<TraineeProfile, TraineeFilterDTO>({
  path: "/users",
});

export const traineeQueryKeys = {
  all: ["trainees"] as const,
  list: (params?: TraineeFilterDTO) => ["trainees", "list", params] as const,
  profile: (traineeId: number) => ["trainees", "profile", traineeId] as const,
  history: (traineeId: number) => ["trainees", "history", traineeId] as const,
};

export const traineeApi = {
  ...baseTraineeService,

  // 1. Get Trainee Profile (S036, S037)
  getTraineeProfile: async (traineeId: number): Promise<TraineeProfile> => {
    const res = await axiosInstance.get<TraineeProfile>(`/users/${traineeId}`);
    return res.data;
  },

  // 2. Create Trainee (S039)
  createTrainee: async (data: TraineeSaveRequest): Promise<TraineeProfile> => {
    const res = await axiosInstance.post<TraineeProfile>("/users", data);
    return res.data;
  },

  // 3. Update Trainee (S039)
  updateTrainee: async (
    traineeId: number,
    data: TraineeSaveRequest
  ): Promise<TraineeProfile> => {
    const res = await axiosInstance.put<TraineeProfile>(`/users/${traineeId}`, data);
    return res.data;
  },

  // 4. Get Trainee Training History (S038)
  getTraineeTrainingHistory: async (
    traineeId: number
  ): Promise<TrainingHistoryItem[]> => {
    try {
      const res = await axiosInstance.get<TrainingHistoryItem[]>(
        `/v1/training-classes/by-trainee/${traineeId}`
      );
      return res.data;
    } catch (_err) {
      // Fallback: If backend exposes enrollment query by traineeId
      const fallbackRes = await axiosInstance.get<PageResponse<any>>("/v1/enrollment", {
        params: { traineeId, size: 50 },
      });
      const items = fallbackRes.data?.content || [];
      return items.map((item: any) => ({
        id: item.id,
        enrollmentId: item.id,
        trainingClassId: item.trainingClassId,
        trainingClassCode: item.trainingClassCode || item.classCode || "—",
        trainingClassName: item.trainingClassName || item.className || "—",
        status: item.status,
        enrolledDate: item.enrolledDate,
        endedDate: item.endedDate,
        statusReason: item.statusReason,
      }));
    }
  },

  // 5. Get Trainees with Search & Filters (S019)
  getTrainees: async (
    params?: TraineeFilterDTO
  ): Promise<PageResponse<TraineeProfile>> => {
    const res = await axiosInstance.get<PageResponse<TraineeProfile>>("/users", {
      params,
    });
    return res.data;
  },
};
