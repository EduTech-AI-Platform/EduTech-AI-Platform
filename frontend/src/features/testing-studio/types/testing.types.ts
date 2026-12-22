export type TestType = "PLAYWRIGHT" | "K6";
export type TestJobStatus = "WAITING_APPROVAL" | "RUNNING" | "PASSED" | "FAILED";
export type ExecutionMode = "LOCAL" | "DOCKER";

export interface PlaywrightRunRequest {
  baseUrl: string;
  scriptContent: string;
  executionMode?: ExecutionMode;
}

export interface PlaywrightRunResponse {
  status: "PASSED" | "FAILED";
  durationMs: number;
  logs: string;
}

export interface GeneratePlaywrightRequest {
  baseUrl: string;
  serviceName?: string;
  targetRoutes?: string;
  businessRules: string;
  inspectLiveUi?: boolean;
}

export interface GeneratePlaywrightResponse {
  jobId: number;
  scriptContent: string;
  testCases: string[];
  model: string;
  liveUiInspected: boolean;
}

export interface GenerateK6Request {
  baseUrl: string;
  serviceName?: string;
  curlCommand?: string;
  httpMethod?: string;
  endpointPath?: string;
  headersJson?: string;
  bodyJson?: string;
  vus?: number;
  durationSeconds?: number;
}

export interface GenerateK6Response {
  jobId: number;
  scriptContent: string;
  vus: number;
  durationSeconds: number;
  model: string;
}

export interface K6RunRequest {
  baseUrl: string;
  scriptContent: string;
  vus?: number;
  durationSeconds?: number;
  executionMode?: ExecutionMode;
}

export interface K6RunResponse {
  status: "PASSED" | "FAILED";
  durationMs: number;
  vus: number;
  durationSeconds: number;
  p95Ms: number | null;
  rps: number | null;
  errorRate: number | null;
  summaryJson: string | null;
  logs: string;
}

export interface ApproveJobRequest {
  editedScript?: string;
  executionMode?: ExecutionMode;
  vus?: number;
  durationSeconds?: number;
}

export interface TestJobSummaryResponse {
  id: number;
  testType: TestType;
  serviceName: string | null;
  baseUrl: string;
  status: TestJobStatus;
  createdByEmail: string;
  approvedByEmail: string | null;
  createdAt: string;
  approvedAt: string | null;
}

export interface TestJobResultItem {
  id: number;
  status: string;
  durationMs: number;
  p95Ms: number | null;
  rps: number | null;
  errorRate: number | null;
  executionMode: ExecutionMode;
  logs: string;
  summaryJson: string | null;
  createdAt: string;
}

export interface TestJobAuditItem {
  id: number;
  action: string;
  actorEmail: string;
  actorRole: string;
  details: string | null;
  createdAt: string;
}

export interface TestJobDetailResponse {
  id: number;
  testType: TestType;
  serviceName: string | null;
  baseUrl: string;
  targetRoutes: string | null;
  businessRules: string | null;
  curlCommand: string | null;
  vus: number | null;
  durationSeconds: number | null;
  status: TestJobStatus;
  createdByEmail: string;
  createdByRole: string;
  approvedByEmail: string | null;
  approvedAt: string | null;
  createdAt: string;
  aiDraftScript: string | null;
  editedScript: string | null;
  model: string | null;
  results: TestJobResultItem[];
  auditLogs: TestJobAuditItem[];
}
