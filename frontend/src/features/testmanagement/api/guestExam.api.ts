import {
  createAttemptApi,
  type AttemptApi,
} from "@/features/testmanagement/api/attempt.api";
import { guestAxios } from "@/features/testmanagement/api/guestAxios";
import type {
  GuestEnterResponse,
  InviteLinkPreview,
  JoinInviteLinkPayload,
} from "@/features/testmanagement/types/guest";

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
  ): Promise<GuestEnterResponse> => {
    const response = await guestAxios.post<GuestEnterResponse>(
      "/v1/guest/links/join",
      { token, ...payload },
    );
    return response.data;
  },
};

export const guestAttemptApi: AttemptApi = createAttemptApi(guestAxios);
