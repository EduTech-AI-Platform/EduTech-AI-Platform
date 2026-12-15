import { useEffect, useRef, useState } from "react";
import type { UserType } from "@/features/usermanagement/types";
import { insertDictatedText } from "@/shared/components/voice/text-insert.utils";
import type { VoiceLang } from "@/shared/hooks/useSpeechToText";
import { getUserVoiceFields, validateVoiceFieldValue } from "./user-voice-fields";
import type { UserVoiceFieldName, UserVoiceFieldSpec } from "./user-voice-fields";
import { parseVoiceCommand } from "./voice-command.utils";
import type { VoiceCommand } from "./voice-command.utils";

export type VoiceSessionPhase = "idle" | "setup" | "active" | "review";
export type VoiceMergeMode = "replace" | "append";

export interface VoiceDraftChange {
  field: UserVoiceFieldSpec;
  previousValue: string;
  nextValue: string;
  evidence?: string;
}

export interface VoiceFieldSuggestion {
  field: UserVoiceFieldName;
  value: string;
  evidence: string;
}

export interface UseVoiceFormSessionOptions {
  mode: "create" | "edit";
  userType: UserType;
  canEditSubtypeProfile?: boolean;
  currentValues: Partial<Record<UserVoiceFieldName, string>>;
  onApply: (changes: Partial<Record<UserVoiceFieldName, string>>) => void;
  silenceHintMs?: number;
}

interface FieldSelectionState {
  userType: UserType;
  names: UserVoiceFieldName[];
}

export function useVoiceFormSession({
  mode,
  userType,
  canEditSubtypeProfile,
  currentValues,
  onApply,
  silenceHintMs = 3000,
}: UseVoiceFormSessionOptions) {
  const availableFields = getUserVoiceFields({ mode, userType, canEditSubtypeProfile });
  const [selectionState, setSelectionState] = useState<FieldSelectionState>(() => ({
    userType,
    names: mode === "create" ? availableFields.map((field) => field.name) : [],
  }));
  const selectedFieldNames =
    selectionState.userType === userType
      ? selectionState.names.filter((name) => availableFields.some((field) => field.name === name))
      : mode === "create"
        ? availableFields.map((field) => field.name)
        : [];
  const [phase, setPhase] = useState<VoiceSessionPhase>("idle");
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [draftValue, setDraft] = useState("");
  const [mergeMode, setMergeModeState] = useState<VoiceMergeMode>("replace");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [showSilenceHint, setShowSilenceHint] = useState(false);
  const [voiceCommandsEnabled, setVoiceCommandsEnabledState] = useState(false);
  const [stagedValues, setStagedValues] = useState<Partial<Record<UserVoiceFieldName, string>>>({});
  const [stagedDrafts, setStagedDrafts] = useState<Partial<Record<UserVoiceFieldName, { value: string; mergeMode: VoiceMergeMode }>>>({});
  const [stagedEvidence, setStagedEvidence] = useState<Partial<Record<UserVoiceFieldName, string>>>({});
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeField =
    phase === "active"
      ? availableFields.find((field) => field.name === selectedFieldNames[activeStepIndex]) ?? null
      : null;
  const totalSteps = selectedFieldNames.length;
  const stagedChanges: VoiceDraftChange[] = selectedFieldNames.flatMap((name) => {
    if (!Object.prototype.hasOwnProperty.call(stagedValues, name)) return [];
    const field = availableFields.find((item) => item.name === name);
    if (!field) return [];
    return [{
      field,
      previousValue: currentValues[name] ?? "",
      nextValue: stagedValues[name] ?? "",
      evidence: stagedEvidence[name],
    }];
  });

  function clearSilenceTimer() {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    silenceTimerRef.current = null;
  }

  function resetStep(index: number) {
    const name = selectedFieldNames[index];
    const field = availableFields.find((item) => item.name === name);
    const existingValue = name ? currentValues[name] ?? "" : "";
    const savedDraft = name ? stagedDrafts[name] : undefined;
    setActiveStepIndex(index);
    setDraft(savedDraft?.value ?? "");
    setFieldError(null);
    setShowSilenceHint(false);
    setVoiceCommandsEnabledState(false);
    setMergeModeState(savedDraft?.mergeMode ?? (field?.inputKind === "long-text" && existingValue.trim() ? "append" : "replace"));
    clearSilenceTimer();
  }

  function open() {
    setPhase("setup");
  }

  function close() {
    clearSilenceTimer();
    setShowSilenceHint(false);
    setPhase("idle");
    setActiveStepIndex(0);
    setDraft("");
    setFieldError(null);
    setVoiceCommandsEnabledState(false);
    setStagedValues({});
    setStagedDrafts({});
    setStagedEvidence({});
  }

  function toggleFieldSelection(name: UserVoiceFieldName) {
    if (!availableFields.some((field) => field.name === name)) return;
    const selected = new Set(selectedFieldNames);
    if (selected.has(name)) selected.delete(name);
    else selected.add(name);
    setSelectionState({ userType, names: availableFields.map((field) => field.name).filter((field) => selected.has(field)) });
  }

  function setSelectedFieldNames(names: UserVoiceFieldName[]) {
    setSelectionState({
      userType,
      names: availableFields.map((field) => field.name).filter((field) => names.includes(field)),
    });
  }

  function startSession(overrideFields?: UserVoiceFieldName[]) {
    const fields = overrideFields
      ? availableFields.map((field) => field.name).filter((name) => overrideFields.includes(name))
      : selectedFieldNames;
    if (fields.length === 0) return;
    if (fields.join("|") !== selectedFieldNames.join("|")) {
      setSelectionState({ userType, names: fields });
    }
    setPhase("active");
    setDraft("");
    setStagedValues({});
    setStagedDrafts({});
    setStagedEvidence({});
    setFieldError(null);
    setShowSilenceHint(false);
    setActiveStepIndex(0);
    const firstField = availableFields.find((field) => field.name === fields[0]);
    const existingValue = fields[0] ? currentValues[fields[0]] ?? "" : "";
    setMergeModeState(firstField?.inputKind === "long-text" && existingValue.trim() ? "append" : "replace");
    setVoiceCommandsEnabledState(false);
    clearSilenceTimer();
  }

  function setDraftValue(value: string) {
    setDraft(value);
    setFieldError(null);
    notifySpeechActivity();
  }

  function setMergeMode(nextMode: VoiceMergeMode) {
    setMergeModeState(nextMode);
    setFieldError(null);
  }

  function setVoiceCommandsEnabled(enabled: boolean) {
    setVoiceCommandsEnabledState(enabled);
  }

  function notifySpeechActivity() {
    clearSilenceTimer();
    setShowSilenceHint(false);
    silenceTimerRef.current = setTimeout(() => setShowSilenceHint(true), silenceHintMs);
  }

  function getCandidateValue(): string {
    if (!activeField) return "";
    const spoken = draftValue.trim();
    const existing = currentValues[activeField.name] ?? "";
    if (mergeMode === "append" && existing.trim() && spoken) {
      return insertDictatedText(existing, spoken, null, "append").value;
    }
    return spoken;
  }

  function advance() {
    const nextIndex = activeStepIndex + 1;
    clearSilenceTimer();
    setShowSilenceHint(false);
    if (nextIndex >= selectedFieldNames.length) {
      setPhase("review");
      return;
    }
    resetStep(nextIndex);
  }

  function confirmAndNext(): boolean {
    if (!activeField) return false;
    const nextValue = getCandidateValue();
    const error = validateVoiceFieldValue(activeField.name, nextValue, userType);
    if (error) {
      setFieldError(error);
      return false;
    }
    setStagedValues((previous) => ({ ...previous, [activeField.name]: nextValue }));
    setStagedDrafts((previous) => ({ ...previous, [activeField.name]: { value: draftValue, mergeMode } }));
    setStagedEvidence((previous) => {
      const next = { ...previous };
      delete next[activeField.name];
      return next;
    });
    advance();
    return true;
  }

  function skipStep() {
    if (!activeField) return;
    advance();
  }

  function goBack() {
    if (phase !== "active" || activeStepIndex <= 0) return;
    resetStep(activeStepIndex - 1);
  }

  function retryStep() {
    if (!activeField) return;
    setDraft("");
    setFieldError(null);
    setShowSilenceHint(false);
    setVoiceCommandsEnabledState(false);
    const existingValue = currentValues[activeField.name] ?? "";
    setMergeModeState(activeField.inputKind === "long-text" && existingValue.trim() ? "append" : "replace");
    clearSilenceTimer();
  }

  function finishEarly() {
    if (activeField && draftValue.trim()) {
      const nextValue = getCandidateValue();
      const error = validateVoiceFieldValue(activeField.name, nextValue, userType);
      if (error) {
        setFieldError(error);
        return;
      }
      setStagedValues((previous) => ({ ...previous, [activeField.name]: nextValue }));
      setStagedDrafts((previous) => ({ ...previous, [activeField.name]: { value: draftValue, mergeMode } }));
      setStagedEvidence((previous) => {
        const next = { ...previous };
        delete next[activeField.name];
        return next;
      });
    }
    clearSilenceTimer();
    setShowSilenceHint(false);
    setPhase("review");
  }

  function removeStagedChange(name: UserVoiceFieldName) {
    setStagedValues((previous) => {
      const next = { ...previous };
      delete next[name];
      return next;
    });
    setStagedDrafts((previous) => {
      const next = { ...previous };
      delete next[name];
      return next;
    });
    setStagedEvidence((previous) => {
      const next = { ...previous };
      delete next[name];
      return next;
    });
  }

  function stageSuggestions(suggestions: VoiceFieldSuggestion[], transcript: string): number {
    const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().replace(/\s+/g, " ").trim();
    const normalizedTranscript = normalize(transcript);
    const validChanges = suggestions.flatMap((suggestion) => {
      const field = availableFields.find((item) => item.name === suggestion.field);
      const value = suggestion.value.trim();
      const evidence = suggestion.evidence.trim();
      if (!field || !value || !evidence || !normalizedTranscript.includes(normalize(evidence)) || !normalize(evidence).includes(normalize(value))) return [];
      const existingValue = currentValues[field.name] ?? "";
      const mergeMode: VoiceMergeMode = field.inputKind === "long-text" && existingValue.trim() ? "append" : "replace";
      const nextValue = mergeMode === "append" ? insertDictatedText(existingValue, value, null, "append").value : value;
      if (nextValue.length > field.maxLength || validateVoiceFieldValue(field.name, nextValue, userType)) return [];
      return [{ field, value, evidence, mergeMode, nextValue }];
    });
    if (validChanges.length === 0) return 0;
    setStagedValues(Object.fromEntries(validChanges.map(({ field, nextValue }) => [field.name, nextValue])) as Partial<Record<UserVoiceFieldName, string>>);
    setStagedDrafts(Object.fromEntries(validChanges.map(({ field, value, mergeMode }) => [field.name, { value, mergeMode }])) as Partial<Record<UserVoiceFieldName, { value: string; mergeMode: VoiceMergeMode }>>);
    setStagedEvidence(Object.fromEntries(validChanges.map(({ field, evidence }) => [field.name, evidence])) as Partial<Record<UserVoiceFieldName, string>>);
    setSelectionState({ userType, names: validChanges.map(({ field }) => field.name) });
    clearSilenceTimer();
    setShowSilenceHint(false);
    setPhase("review");
    return validChanges.length;
  }

  function applyChanges() {
    const changes: Partial<Record<UserVoiceFieldName, string>> = {};
    for (const change of stagedChanges) changes[change.field.name] = change.nextValue;
    onApply(changes);
    close();
  }

  function ingestFinalSpeech(utterance: string, lang: VoiceLang): { handledAsCommand: VoiceCommand | null } {
    const command = voiceCommandsEnabled ? parseVoiceCommand(utterance, lang) : null;
    if (command) {
      if (command === "next") confirmAndNext();
      else if (command === "skip") skipStep();
      else if (command === "back") goBack();
      else if (command === "retry") retryStep();
      else finishEarly();
      return { handledAsCommand: command };
    }
    const text = utterance.trim();
    if (text) setDraftValue(draftValue ? insertDictatedText(draftValue, text, null, "append").value : text);
    return { handledAsCommand: null };
  }

  useEffect(() => () => clearSilenceTimer(), []);

  return {
    phase,
    availableFields,
    selectedFieldNames,
    activeStepIndex,
    activeField,
    totalSteps,
    draftValue,
    mergeMode,
    fieldError,
    showSilenceHint,
    voiceCommandsEnabled,
    stagedChanges,
    open,
    close,
    toggleFieldSelection,
    setSelectedFieldNames,
    startSession,
    setDraftValue,
    setMergeMode,
    setVoiceCommandsEnabled,
    ingestFinalSpeech,
    notifySpeechActivity,
    confirmAndNext,
    skipStep,
    goBack,
    retryStep,
    finishEarly,
    removeStagedChange,
    stageSuggestions,
    applyChanges,
  };
}
