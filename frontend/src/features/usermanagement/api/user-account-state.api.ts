import axios from "@/shared/api/axios";
import type { UserStatus } from "@/features/usermanagement/types/user";

export type AccountAction = "suspend" | "deactivate" | "reactivate";
export interface AccountStateRequest { expectedStatus: UserStatus; reason: string; }
export const userAccountStateApi = {
  transition: async (id: number, action: AccountAction, request: AccountStateRequest): Promise<void> => {
    await axios.post(`/users/${id}/${action}`, request);
  },
};
