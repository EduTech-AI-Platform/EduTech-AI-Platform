import { useEffect, useRef, useState } from "react";
import type { VoiceLang } from "@/shared/hooks/useSpeechToText";
import { insertDictatedText } from "./text-insert.utils";
import { parseVoiceCommand } from "./voice-command.utils";
import type { VoiceCommand } from "./voice-command.utils";
import type {
  SmartExtractResult,
  VoiceClarification,
  VoiceConfidence,
  VoiceDraftChange,
  VoiceFieldSpec,
  VoiceFieldValue,
  VoiceMergeMode,
} from "./voice-field.types";

export type VoiceSessionPhase = "idle" | "setup" | "active" | "review";

export interface UseSmartVoiceSessionOptions<TName extends string> {
  mode: "create" | "edit";
  fields: readonly VoiceFieldSpec<TName>[];
  currentValues: Partial<Record<TName, VoiceFieldValue>>;
  onApply: (changes: Partial<Record<TName, VoiceFieldValue>>) => void;
  silenceHintMs?: number;
}

interface StagedChange {
  value: VoiceFieldValue;
  draft: VoiceFieldValue;
  mergeMode: VoiceMergeMode;
  evidence?: string;
  confidence?: VoiceConfidence;
}

function normalizeEvidence(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/đ/g, "d").replace(/\s+/g, " ").trim();
}

function matchOption(field: VoiceFieldSpec, value: string | number) {
  return field.options?.find(({ id }) => String(id) === String(value));
}

function emptyValue(field: VoiceFieldSpec): VoiceFieldValue {
  return field.inputKind === "multi-catalog" ? [] : "";
}

function formatValue(field: VoiceFieldSpec, value: VoiceFieldValue): string {
  if (Array.isArray(value)) {
    return value.map((id) => matchOption(field, id)?.label).filter(Boolean).join(", ");
  }
  return field.inputKind === "enum" ? matchOption(field, value)?.label ?? value : value;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || !date.toISOString().startsWith(value)) return false;
  const now = new Date();
  const calendarDay = new Date(0);
  calendarDay.setUTCFullYear(now.getFullYear(), now.getMonth(), now.getDate());
  return date <= calendarDay;
}

function validateValue(field: VoiceFieldSpec, value: VoiceFieldValue): string | null {
  const isCatalog = field.inputKind === "multi-catalog";
  if (isCatalog !== Array.isArray(value)) return `${field.label} has an invalid value.`;
  if (!value.length) {
    return field.required ? `${field.label} is required.` : field.validate?.(value) ?? null;
  }
  if (Array.isArray(value)) {
    if (value.some((id) => !matchOption(field, id))) return `Choose a valid option for ${field.label}.`;
    return field.validate?.(value) ?? null;
  }
  if (field.maxLength !== undefined && value.length > field.maxLength) {
    return `${field.label} must be at most ${field.maxLength} characters.`;
  }
  if (field.inputKind === "date" && !isValidDate(value)) return `Enter a valid date for ${field.label}.`;
  if (field.inputKind === "number") {
    const numeric = Number(value);
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) || !Number.isFinite(numeric) ||
      (field.min !== undefined && numeric < field.min) ||
      (field.max !== undefined && numeric > field.max) ||
      (field.integer && !Number.isInteger(numeric))) return `Enter a valid number for ${field.label}.`;
  }
  if (field.inputKind === "enum" && !matchOption(field, value)) return `Choose a valid option for ${field.label}.`;
  return field.validate?.(value) ?? null;
}

function canonicalIds(field: VoiceFieldSpec, values: Array<string | number>): Array<string | number> {
  const ids = values.flatMap((value) => {
    const option = matchOption(field, value);
    return option ? [option.id] : [];
  });
  return [...new Set(ids)];
}

function mergeValue(field: VoiceFieldSpec, existing: VoiceFieldValue, draft: VoiceFieldValue, mergeMode: VoiceMergeMode): VoiceFieldValue {
  if (Array.isArray(draft)) return canonicalIds(field, draft);
  if (field.inputKind === "long-text" && mergeMode === "append" && typeof existing === "string" && existing.trim() && draft.trim()) {
    return insertDictatedText(existing, draft, null, "append").value;
  }
  return draft.trim();
}

export function useSmartVoiceSession<TName extends string>({
  mode,
  fields: availableFields,
  currentValues,
  onApply,
  silenceHintMs = 3000,
}: UseSmartVoiceSessionOptions<TName>) {
  const [selection, setSelection] = useState<{ mode: typeof mode; names: TName[] } | null>(null);
  const selectedFieldNames = availableFields.map(({ name }) => name).filter((name) =>
    selection?.mode === mode ? selection.names.includes(name) : mode === "create",
  );
  const [phase, setPhase] = useState<VoiceSessionPhase>("idle");
  const [activeName, setActiveName] = useState<TName | null>(null);
  const [draftValue, setDraft] = useState<VoiceFieldValue>("");
  const [mergeMode, setMergeModeState] = useState<VoiceMergeMode>("replace");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [showSilenceHint, setShowSilenceHint] = useState(false);
  const [voiceCommandsEnabled, setVoiceCommandsEnabled] = useState(false);
  const [staged, setStaged] = useState(new Map<TName, StagedChange>());
  const [storedClarifications, setClarifications] = useState<VoiceClarification<TName>[]>([]);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeStepIndex = activeName === null ? 0 : Math.max(0, selectedFieldNames.indexOf(activeName));
  const activeField = phase === "active" && activeName !== null && selectedFieldNames.includes(activeName)
    ? availableFields.find(({ name }) => name === activeName) ?? null
    : null;
  const stagedChanges = availableFields.flatMap((field): VoiceDraftChange<TName>[] => {
    const change = staged.get(field.name);
    if (!change || validateValue(field, change.value)) return [];
    const previousValue = currentValues[field.name] ?? emptyValue(field);
    const nextValue = Array.isArray(change.value) ? canonicalIds(field, change.value) : change.value;
    return [{
      field,
      previousValue,
      previousDisplay: formatValue(field, previousValue),
      nextValue,
      nextDisplay: formatValue(field, nextValue),
      evidence: change.evidence,
      confidence: change.confidence,
    }];
  });
  const clarifications = storedClarifications.flatMap((clarification) => {
    const field = availableFields.find(({ name }) => name === clarification.field);
    if (!field) return [];
    const candidateOptions = clarification.candidateOptions && field.options?.filter(({ id }) =>
      clarification.candidateOptions?.some((option) => String(option.id) === String(id)),
    );
    return [{ ...clarification, candidateOptions }];
  });

  function clearSilenceTimer() {
    if (silenceTimerRef.current !== null) clearTimeout(silenceTimerRef.current);
    silenceTimerRef.current = null;
  }

  function resetStep(field?: VoiceFieldSpec<TName>, saved?: StagedChange) {
    const validDraft = field && saved && !validateValue(field, saved.value) ? saved : undefined;
    setActiveName(field?.name ?? null);
    setDraft(validDraft?.draft ?? (field ? emptyValue(field) : ""));
    setMergeModeState(validDraft?.mergeMode ?? field?.defaultMergeMode ?? "replace");
    setFieldError(null);
    setVoiceCommandsEnabled(false);
    setShowSilenceHint(false);
    clearSilenceTimer();
  }

  function open() {
    setPhase("setup");
  }

  function close() {
    resetStep();
    setPhase("idle");
    setStaged(new Map());
    setClarifications([]);
  }

  function setSelectedFieldNames(names: TName[]) {
    setSelection({ mode, names: availableFields.map(({ name }) => name).filter((name) => names.includes(name)) });
  }

  function toggleFieldSelection(name: TName) {
    setSelectedFieldNames(selectedFieldNames.includes(name)
      ? selectedFieldNames.filter((selected) => selected !== name)
      : [...selectedFieldNames, name]);
  }

  function startSession(overrideFields?: TName[]) {
    const selected = overrideFields ?? selectedFieldNames;
    const firstField = availableFields.find(({ name }) => selected.includes(name));
    if (!firstField) return;
    if (overrideFields) setSelectedFieldNames(overrideFields);
    resetStep(firstField);
    setStaged(new Map());
    setClarifications([]);
    setPhase("active");
  }

  function jumpToField(name: TName) {
    const field = availableFields.find((item) => item.name === name);
    if (!field) return;
    if (!selectedFieldNames.includes(name)) setSelectedFieldNames([...selectedFieldNames, name]);
    resetStep(field, staged.get(name));
    setPhase("active");
  }

  function notifySpeechActivity() {
    clearSilenceTimer();
    setShowSilenceHint(false);
    silenceTimerRef.current = setTimeout(() => setShowSilenceHint(true), silenceHintMs);
  }

  function setDraftValue(value: VoiceFieldValue) {
    setDraft(Array.isArray(value) ? [...value] : value);
    setFieldError(null);
    notifySpeechActivity();
  }

  function setMergeMode(nextMode: VoiceMergeMode) {
    setMergeModeState(nextMode);
    setFieldError(null);
  }

  function review() {
    clearSilenceTimer();
    setShowSilenceHint(false);
    setPhase("review");
  }

  function advance() {
    const next = availableFields.find(({ name }) => name === selectedFieldNames[activeStepIndex + 1]);
    if (!next) {
      review();
      return;
    }
    resetStep(next, staged.get(next.name));
  }

  function stageChange(name: TName, change: StagedChange) {
    setStaged((previous) => new Map(previous).set(name, change));
    setClarifications((previous) => previous.filter(({ field }) => field !== name));
  }

  function confirmDraft(field: VoiceFieldSpec<TName>): boolean {
    const existing = currentValues[field.name] ?? emptyValue(field);
    const value = mergeValue(field, existing, draftValue, mergeMode);
    const error = Array.isArray(draftValue) && draftValue.some((id) => !matchOption(field, id))
      ? `Choose a valid option for ${field.label}.`
      : validateValue(field, value);
    if (error) {
      setFieldError(error);
      return false;
    }
    stageChange(field.name, { value, draft: draftValue, mergeMode });
    return true;
  }

  function confirmAndNext(): boolean {
    if (!activeField || !confirmDraft(activeField)) return false;
    advance();
    return true;
  }

  function skipStep() {
    if (activeField) advance();
  }

  function goBack() {
    if (!activeField || activeStepIndex === 0) return;
    const previous = availableFields.find(({ name }) => name === selectedFieldNames[activeStepIndex - 1]);
    if (previous) resetStep(previous, staged.get(previous.name));
  }

  function retryStep() {
    if (activeField) resetStep(activeField);
  }

  function finishEarly() {
    const hasDraft = Array.isArray(draftValue) ? !!draftValue.length : !!draftValue.trim();
    if (activeField && hasDraft && !confirmDraft(activeField)) return;
    review();
  }

  function removeStagedChange(name: TName) {
    setStaged((previous) => {
      const next = new Map(previous);
      next.delete(name);
      return next;
    });
  }

  function stageSuggestions(result: SmartExtractResult<TName>, fallbackTranscript: string): number {
    const transcript = normalizeEvidence(result.transcript?.trim() || fallbackTranscript);
    const changes = new Map<TName, StagedChange>();
    for (const suggestion of result.suggestions) {
      const field = availableFields.find(({ name }) => name === suggestion.field);
      const evidence = suggestion.evidence.trim();
      const normalizedEvidence = normalizeEvidence(evidence);
      if (!field || !normalizedEvidence || !transcript.includes(normalizedEvidence)) continue;
      const draft = field.inputKind === "multi-catalog"
        ? canonicalIds(field, suggestion.values ?? [])
        : suggestion.value?.trim() ?? "";
      if (!draft.length) continue;
      if (field.inputKind === "short-text" || field.inputKind === "long-text") {
        const normalizedDraft = typeof draft === "string" ? normalizeEvidence(draft) : "";
        if (!normalizedDraft || !normalizedEvidence.includes(normalizedDraft)) continue;
      }
      const existing = currentValues[field.name] ?? emptyValue(field);
      const value = mergeValue(field, existing, draft, field.defaultMergeMode);
      if (validateValue(field, value)) continue;
      changes.set(field.name, { value, draft, mergeMode: field.defaultMergeMode, evidence, confidence: suggestion.confidence });
    }
    const nextClarifications = (result.clarifications ?? []).filter(({ field }) =>
      availableFields.some(({ name }) => name === field),
    );
    if (changes.size || nextClarifications.length) {
      setStaged(changes);
      setClarifications(nextClarifications);
      setSelectedFieldNames([...new Set([...changes.keys(), ...nextClarifications.map(({ field }) => field)])]);
      review();
    }
    return changes.size;
  }

  function resolveClarification(name: TName, draft: VoiceFieldValue): boolean {
    const field = availableFields.find((item) => item.name === name);
    if (!field || !clarifications.some((item) => item.field === name)) return false;
    const trimmed = typeof draft === "string" ? draft.trim() : draft;
    if (!trimmed.length || (Array.isArray(trimmed) && trimmed.some((id) => !matchOption(field, id)))) return false;
    const existing = currentValues[name] ?? emptyValue(field);
    const value = mergeValue(field, existing, trimmed, field.defaultMergeMode);
    if (validateValue(field, value)) return false;
    stageChange(name, { value, draft: Array.isArray(trimmed) ? [...trimmed] : trimmed, mergeMode: field.defaultMergeMode });
    return true;
  }

  function applyChanges() {
    if (phase !== "review" || !stagedChanges.length) return;
    onApply(Object.fromEntries(stagedChanges.map(({ field, nextValue }) => [field.name, nextValue])) as Partial<Record<TName, VoiceFieldValue>>);
    close();
  }

  function ingestFinalSpeech(utterance: string, lang: VoiceLang): { handledAsCommand: VoiceCommand | null } {
    if (!activeField) return { handledAsCommand: null };
    const command = voiceCommandsEnabled ? parseVoiceCommand(utterance, lang) : null;
    if (command) {
      if (command === "next") confirmAndNext();
      else if (command === "skip") skipStep();
      else if (command === "back") goBack();
      else if (command === "retry") retryStep();
      else if (command === "finish") finishEarly();
    } else if (typeof draftValue === "string" && utterance.trim()) {
      setDraftValue(insertDictatedText(draftValue, utterance, null, "append").value);
    }
    return { handledAsCommand: command };
  }

  useEffect(() => () => clearSilenceTimer(), []);

  return {
    phase, availableFields, selectedFieldNames, activeStepIndex, activeField,
    totalSteps: selectedFieldNames.length,
    draftValue, mergeMode, fieldError, showSilenceHint, voiceCommandsEnabled, stagedChanges, clarifications,
    open, close, toggleFieldSelection, setSelectedFieldNames, startSession, setDraftValue,
    setMergeMode, setVoiceCommandsEnabled, ingestFinalSpeech, notifySpeechActivity,
    confirmAndNext, skipStep, goBack, retryStep, finishEarly, removeStagedChange,
    stageSuggestions, resolveClarification, jumpToField, applyChanges,
  };
}
