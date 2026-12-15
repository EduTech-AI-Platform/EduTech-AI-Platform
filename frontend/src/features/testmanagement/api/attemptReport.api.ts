import axiosInstance from "@/shared/api/axios";
import { guestAxios } from "./guestAxios";
import type { AttemptReportDTO } from "../types/attemptReport";

export async function getAttemptReport(attemptId: string, guest: boolean): Promise<AttemptReportDTO> {
  const client = guest ? guestAxios : axiosInstance;
  return (await client.get<AttemptReportDTO>(`/v1/attempts/${attemptId}/report`)).data;
}
