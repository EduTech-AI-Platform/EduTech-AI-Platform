export interface UserPresence {
  userId: number;
  email: string;
  fullName: string;
  status: "ACTIVE" | "IDLE";
  lastActiveAt?: string;
  connectedAt?: string;
}

