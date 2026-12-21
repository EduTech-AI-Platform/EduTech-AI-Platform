import axiosInstance from "@/shared/api/axios";
import type { UserImportBatch } from "@/features/usermanagement/types/user-import";

export const userImportApi = {
  preview: async (file: File, departmentId?: number): Promise<UserImportBatch> => {
    const form = new FormData();
    form.append("file", file);
    if (departmentId !== undefined) form.append("departmentId", String(departmentId));
    const response = await axiosInstance.post<UserImportBatch>("/users/import/preview", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },
  confirm: async (batchId: number): Promise<UserImportBatch> => {
    const response = await axiosInstance.post<UserImportBatch>(`/users/import/batches/${batchId}/confirm`);
    return response.data;
  },
  getBatch: async (batchId: number): Promise<UserImportBatch> => {
    const response = await axiosInstance.get<UserImportBatch>(`/users/import/batches/${batchId}`);
    return response.data;
  },
  getRecent: async (): Promise<UserImportBatch[]> => {
    const response = await axiosInstance.get<UserImportBatch[]>("/users/import/batches");
    return response.data;
  },
  getOptions: async () => {
    const response = await axiosInstance.get<{
      global: boolean;
      departments: { id: number; code: string; name: string }[];
      maxRows?: number;
      maxFileBytes?: number;
    }>("/users/import/options");
    return response.data;
  },

  downloadTemplate: async (): Promise<Blob> => {
    const response = await axiosInstance.get("/users/import/template", {
      responseType: "blob",
    });
    return response.data;
  },
  downloadErrors: async (batchId: number): Promise<Blob> => {
    const response = await axiosInstance.get(`/users/import/batches/${batchId}/errors`, {
      responseType: "blob",
    });
    return response.data;
  },
};
