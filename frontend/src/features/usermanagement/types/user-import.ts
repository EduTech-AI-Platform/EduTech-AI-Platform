export type UserImportBatchStatus = "PREVIEWED" | "QUEUED" | "PROCESSING" | "COMPLETED";
export type UserImportRowStatus = "VALID" | "INVALID" | "IMPORTED" | "FAILED";
import type { InvitationEmailStatus } from "./user";

export interface UserImportError {
  field: string;
  message: string;
}

export interface UserImportRow {
  id: number;
  rowNumber: number;
  email?: string;
  status: UserImportRowStatus;
  errors: UserImportError[];
  userId?: number | null;
  invitationEmailStatus?: InvitationEmailStatus | null;
  departmentCodes?: string[];
  /** As entered in the file; blank cells arrive as TRAINEE. Invalid rows keep the typed value. */
  userType?: string;
}

export interface UserImportBatch {
  id: number;
  originalFilename: string;
  actor: string;
  status: UserImportBatchStatus;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  processedRows: number;
  importedRows: number;
  failedRows: number;
  createdAt: string;
  confirmedAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  rows: UserImportRow[];
}
