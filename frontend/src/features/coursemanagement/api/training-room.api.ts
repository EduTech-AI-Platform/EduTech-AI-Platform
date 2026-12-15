import axiosInstance from "@/shared/api/axios";
import type { TrainingRoomOption, TrainingRoomDTO } from "../types/training-room.types";

export const trainingRoomQueryKeys = {
  all: ["training-rooms"] as const,
  active: ["training-rooms", "active"] as const,
};

export const trainingRoomApi = {
  getActiveRooms: async (): Promise<TrainingRoomOption[]> => {
    try {
      const response = await axiosInstance.get<TrainingRoomOption[]>("/v1/training-rooms/active");
      const list = response.data || [];
      if (Array.isArray(list) && list.length > 0) {
        return list
          .filter((r) => r && r.id != null)
          .map((r) => ({
            id: Number(r.id),
            code: r.code || `ROOM_${r.id}`,
            name: r.name || `Room #${r.id}`,
            building: r.building,
            capacity: r.capacity,
          }));
      }
      const fallbackRes = await axiosInstance.get<{ content: TrainingRoomDTO[] }>("/v1/training-rooms", {
        params: { size: 100 },
      });
      const fallbackList = fallbackRes.data?.content || [];
      return fallbackList
        .filter((r) => r && r.isActive !== false && r.id != null)
        .map((r) => ({
          id: Number(r.id),
          code: r.code || `ROOM_${r.id}`,
          name: r.name || `Room #${r.id}`,
          building: r.building,
          capacity: r.capacity,
        }));
    } catch {
      return [];
    }
  },

  getAll: async (): Promise<TrainingRoomDTO[]> => {
    const response = await axiosInstance.get<{ content: TrainingRoomDTO[] }>("/v1/training-rooms", {
      params: { size: 100 },
    });
    return response.data.content || [];
  },
};

