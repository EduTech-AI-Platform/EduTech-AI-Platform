export interface AttemptOptionDTO {
  id: string;
  content: string;
}

export interface AttemptCodingTemplateDTO {
  language: string;
  starterCode: string;
}

export interface AttemptCodingSampleDTO {
  input: string;
  expectedOutput: string;
}

export interface AttemptCodingDTO {
  inputDescription?: string | null;
  outputDescription?: string | null;
  constraints?: string | null;
  timeLimitMs: number;
  memoryLimitMb: number;
  templates: AttemptCodingTemplateDTO[];
  samples: AttemptCodingSampleDTO[];
}

export interface AttemptQuestionDTO {
  id: string;
  orderIndex: number;
  type: string;
  quizType?: string | null;
  content: string;
  points: number;
  minWords?: number | null;
  maxWords?: number | null;
  options?: AttemptOptionDTO[] | null;
  coding?: AttemptCodingDTO | null;
}

export interface AttemptSavedAnswerDTO {
  questionId: string;
  selectedOptionIds: string[];
  text?: string | null;
  language?: string | null;
}

export interface AttemptSubmissionFileDTO {
  id: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  confirmedAt: string;
}

export interface AttemptFileSubmissionDTO {
  maxFileSizeBytes: number;
  allowedExtensions: string[];
  description?: string | null;
  file: AttemptSubmissionFileDTO | null;
  locked: boolean;
}

export interface AttemptFileUploadRequest {
  filename: string;
  contentType: string;
  sizeBytes: number;
}

export interface AttemptFileUploadResponse {
  uploadId: string;
  uploadUrl: string;
  headers: Record<string, string>;
  expiresAt: string;
}

export interface AttemptDTO {
  id: string;
  assessmentId: string;
  assessmentTitle: string;
  attemptNumber: number;
  status: "PREPARING" | "IN_PROGRESS" | "PAUSED" | "SUBMITTED" | string;
  faceVerificationRequired?: boolean;
  startedAt: string | null;
  deadlineAt: string | null;
  submittedAt?: string | null;
  submitReason?: "USER" | "TIMEOUT" | "DISQUALIFIED" | null;
  remainingSeconds: number;
  questions: AttemptQuestionDTO[];
  answers: AttemptSavedAnswerDTO[];
  windowProctoring?: WindowProctoringStats;
  requireFullscreen?: boolean;
  reportAvailable?: boolean;
  fileSubmission?: AttemptFileSubmissionDTO | null;
}

export interface WindowProctoringStats {
  warningCount: number;
  totalAwayMillis: number;
}

export interface AttemptSaveResult {
  savedAt: string;
  remainingSeconds: number;
  answeredCount: number;
}

export interface AttemptCodeRunRequest {
  language: string;
  code: string;
  customInput?: string | null;
}

export interface AttemptCodeSampleRunDTO {
  position: number;
  verdict: string;
  elapsedMillis: number;
  errorMessage?: string | null;
  actualOutput?: string | null;
}

export interface AttemptCodeCustomRunDTO {
  verdict: string;
  elapsedMillis: number;
  errorMessage?: string | null;
  output: string;
}

export interface AttemptCodeRunDTO {
  state: string;
  compilerMessage?: string | null;
  samples: AttemptCodeSampleRunDTO[];
  custom?: AttemptCodeCustomRunDTO | null;
}

export interface AttemptAnswerInput {
  questionId: string;
  selectedOptionIds: string[];
  text: string | null;
  language?: string | null;
}

export interface FaceReferenceDTO {
  attemptId: string;
  embedding: number[];
  modelVersion: string;
  capturedAt: string;
}

export interface FaceVerificationSettingsDTO {
  required: boolean;
  cameraRequired: boolean;
  fullscreenRequired: boolean;
  intervalSeconds: number;
  monitoringEnabled?: boolean;
  copyPastePreventionEnabled?: boolean;
}
