import axios from "@/shared/api/axios";
export interface LoginSession {
  id: number;
  createdAt: string;
  expiryDate: string;
  deviceInfo?: string;
  ipAddress?: string;
}
export const userSessionApi = {
  list: async (userId: number): Promise<LoginSession[]> => (await axios.get(`/users/${userId}/sessions`)).data,
  revoke: async (userId: number, sessionId: number | null, reason: string): Promise<void> => {
    const path = sessionId === null ? "revoke-all" : `${sessionId}/revoke`;
    await axios.post(`/users/${userId}/sessions/${path}`, { reason });
  },
};
