export interface ValidationErrorResponse {
  message: string;
  status?: number;
  errors?: Record<string, string[]>;
  data?: Record<string, string[]>;
}