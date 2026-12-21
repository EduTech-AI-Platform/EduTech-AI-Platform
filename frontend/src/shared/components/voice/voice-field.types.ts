export type VoiceFieldKind = "short-text" | "long-text" | "date" | "number" | "enum" | "multi-catalog";
export type VoiceMergeMode = "replace" | "append";
export type VoiceFieldValue = string | Array<string | number>;
export type VoiceConfidence = "high" | "medium";

export interface VoiceCatalogOption {
  id: string | number;
  label: string;
}

export interface VoiceFieldSpec<TName extends string = string> {
  name: TName;
  label: string;
  prompt: string;
  inputKind: VoiceFieldKind;
  defaultMergeMode: VoiceMergeMode;
  maxLength?: number;
  required?: boolean;
  min?: number;
  max?: number;
  integer?: boolean;
  options?: readonly VoiceCatalogOption[];
  validate?: (value: VoiceFieldValue) => string | null;
}

export interface VoiceFieldSuggestion<TName extends string = string> {
  field: TName;
  value?: string;
  values?: Array<string | number>;
  displayLabel?: string;
  evidence: string;
  confidence?: VoiceConfidence;
}

export interface VoiceClarification<TName extends string = string> {
  field: TName;
  reason: "missing-required" | "ambiguous";
  message: string;
  candidateOptions?: readonly VoiceCatalogOption[];
}

export interface VoiceDraftChange<TName extends string = string> {
  field: VoiceFieldSpec<TName>;
  previousValue: VoiceFieldValue;
  previousDisplay: string;
  nextValue: VoiceFieldValue;
  nextDisplay: string;
  evidence?: string;
  confidence?: VoiceConfidence;
}

export interface SmartExtractResult<TName extends string = string> {
  transcript?: string;
  suggestions: VoiceFieldSuggestion<TName>[];
  clarifications?: VoiceClarification<TName>[];
}
