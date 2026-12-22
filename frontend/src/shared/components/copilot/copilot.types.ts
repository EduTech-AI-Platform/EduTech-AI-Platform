export type CopilotActionId = string;

export type CopilotOpenMode = "page" | "modal" | "search" | "navigate";

export interface CopilotExecuteContext {
  readonly hasGlobalPermission: (code: string) => boolean;
  /** Recheck after async lookups and immediately before sending a write. */
  readonly isActive: () => boolean;
}

export interface CopilotActionDefinition {
  readonly id: CopilotActionId;
  readonly label: string;
  readonly requiredPermission: string;
  readonly targetRoute: string;
  readonly openMode: CopilotOpenMode;
  readonly domain: string;
  readonly starterPrompt: string;
  readonly fieldLabels?: Record<string, string>;
  readonly requiredFieldLabels?: readonly string[];
  readonly supportsBatch?: boolean;
  readonly invalidateQueryKeys?: readonly (readonly string[])[];
  readonly executeCreate?: (fields: Record<string, unknown>, context: CopilotExecuteContext) => Promise<void>;
}

export interface CopilotChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface CopilotAudioPlanMetadata {
  currentRoute: string;
  allowedActionIds: readonly CopilotActionId[];
  history: readonly CopilotChatTurn[];
}

export interface CopilotTextPlanRequest extends CopilotAudioPlanMetadata {
  message: string;
}

export interface CopilotQueryOption {
  title: string;
  example: string;
}

export interface CopilotQueryResult {
  title: string;
  format: "METRIC" | "TABLE" | "RANKING";
  columns: string[];
  rows: string[][];
  scoped: boolean;
  truncated: boolean;
}

export interface CopilotPlanItem {
  fields: Record<string, unknown>;
  missingFields: string[];
  warnings: string[];
}

export interface CopilotPlanResponse extends CopilotPlanItem {
  status: "READY" | "NEED_CLARIFICATION" | "UNSUPPORTED" | "ANSWER";
  result?: CopilotQueryResult | null;
  actionId: CopilotActionId | null;
  targetRoute: string | null;
  openMode: CopilotOpenMode | null;
  transcript: string;
  assistantMessage: string;
  items?: CopilotPlanItem[];
  omittedItemCount?: number;
}

export interface CopilotMessage extends CopilotChatTurn {
  id: string;
  plan?: CopilotPlanResponse;
}

export interface CopilotPendingDraft {
  id: string;
  actionId: CopilotActionId;
  targetRoute: string;
  openMode: CopilotOpenMode;
  fields: Record<string, unknown>;
  createdAt: number;
}
