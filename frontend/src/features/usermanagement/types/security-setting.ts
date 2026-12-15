export interface SecuritySettingDTO {
  id?: string | number;
  rateLimitEnabled: boolean;
  rateLimitWindowSeconds: number;
  rateLimitWarningThreshold: number;
  rateLimitBlockThreshold: number;
  rateLimitCooldownSeconds: number;
  rateLimitWarningCooldownSeconds: number;
  maxFailedLoginAttempts: number;
  lockoutDurationMinutes: number;
}

