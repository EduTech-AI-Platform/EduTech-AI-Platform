import {
  createAttemptApi,
  type AttemptApi,
} from "@/features/testmanagement/api/attempt.api";
import {
  createCandidateAttemptMonitoringApi,
  type CandidateAttemptMonitoringApi,
} from "@/features/testmanagement/api/attempt-monitoring.api";
import { guestAxios } from "@/features/testmanagement/api/guestAxios";
import type {
  CodeDeliveryDTO,
  GuestEnterResponse,
  InviteLinkPreview,
  JoinInviteLinkPayload,
} from "@/features/testmanagement/types/guest";

export type JoinOutcome =
  | { kind: "session"; session: GuestEnterResponse }
  | { kind: "code"; delivery: CodeDeliveryDTO };

export const guestExamApi = {
  enter: async (token: string): Promise<GuestEnterResponse> => {
    const response = await guestAxios.post<GuestEnterResponse>(
      "/v1/guest/enter",
      { token },
    );
    return response.data;
  },
  previewLink: async (token: string): Promise<InviteLinkPreview> => {
    const response = await guestAxios.post<InviteLinkPreview>(
      "/v1/guest/links/preview",
      { token },
    );
    return response.data;
  },
  joinLink: async (
    token: string,
    payload: JoinInviteLinkPayload,
  ): Promise<JoinOutcome> => {
    const response = await guestAxios.post<
      GuestEnterResponse | CodeDeliveryDTO
    >("/v1/guest/links/join", { token, ...payload });
    return response.status === 202
      ? { kind: "code", delivery: response.data as CodeDeliveryDTO }
      : { kind: "session", session: response.data as GuestEnterResponse };
  },
  verifyCode: async (
    token: string,
    payload: { email: string; code: string },
  ): Promise<GuestEnterResponse> => {
    const response = await guestAxios.post<GuestEnterResponse>(
      "/v1/guest/links/verify",
      { token, ...payload },
    );
    return response.data;
  },
};

export const guestAttemptApi: AttemptApi = createAttemptApi(guestAxios);
export const guestMonitoringApi: CandidateAttemptMonitoringApi =
  createCandidateAttemptMonitoringApi(guestAxios);
