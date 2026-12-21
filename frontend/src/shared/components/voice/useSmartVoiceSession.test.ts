import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useSmartVoiceSession } from "./useSmartVoiceSession";
import type { VoiceFieldSpec } from "./voice-field.types";

type Field = "firstName" | "dateOfBirth" | "gpa" | "experienceYears" | "academicStatus" | "departmentIds";
const fields: VoiceFieldSpec<Field>[] = [
  { name: "firstName", label: "Name", prompt: "Name", inputKind: "short-text", defaultMergeMode: "replace", maxLength: 12, required: true },
  { name: "dateOfBirth", label: "Birth date", prompt: "Birth date", inputKind: "date", defaultMergeMode: "replace" },
  { name: "gpa", label: "GPA", prompt: "GPA", inputKind: "number", defaultMergeMode: "replace", min: 0, max: 4 },
  { name: "experienceYears", label: "Experience", prompt: "Experience", inputKind: "number", defaultMergeMode: "replace", min: 0, integer: true },
  { name: "academicStatus", label: "Status", prompt: "Status", inputKind: "enum", defaultMergeMode: "replace", options: [{ id: "ACTIVE", label: "Active" }] },
  { name: "departmentIds", label: "Department", prompt: "Department", inputKind: "multi-catalog", defaultMergeMode: "replace", options: [{ id: 1, label: "Engineering" }, { id: 2, label: "Training" }] },
];

afterEach(() => vi.useRealTimers());

describe("useSmartVoiceSession", () => {
  it("validates typed suggestions, grounds evidence and canonicalizes only scoped catalog IDs", () => {
    const { result } = renderHook(() => useSmartVoiceSession({ mode: "create", fields, currentValues: {}, onApply: vi.fn() }));
    let count = 0;
    act(() => {
      count = result.current.stageSuggestions({
        transcript: "Name is Trần An, birth date May 20, GPA 3.5, status active, Engineering department",
        suggestions: [
          { field: "firstName", value: "Tran An", evidence: "Name  is Trần An", confidence: "high" },
          { field: "firstName", value: "Another Name", evidence: "Name is Trần An" },
          { field: "dateOfBirth", value: "2099-01-01", evidence: "birth date May 20" },
          { field: "dateOfBirth", value: "2001-05-20", evidence: "birth date May 20" },
          { field: "dateOfBirth", value: "2001-02-29", evidence: "birth date May 20" },
          { field: "gpa", value: "3.5", evidence: "GPA 3.5" },
          { field: "gpa", value: "4.5", evidence: "GPA 3.5" },
          { field: "academicStatus", value: "ACTIVE", evidence: "status active" },
          { field: "departmentIds", values: ["1", 1, 999], evidence: "Engineering department", displayLabel: "Untrusted label" },
          { field: "firstName", value: "Fallback", evidence: "Fallback" },
        ],
      }, "Name is Fallback");
    });
    expect(count).toBe(5);
    expect(result.current.stagedChanges.map(({ nextValue }) => nextValue)).toEqual(["Tran An", "2001-05-20", "3.5", "ACTIVE", [1]]);
    expect(result.current.stagedChanges[0]).toMatchObject({ confidence: "high", evidence: "Name  is Trần An" });
    expect(result.current.stagedChanges[3].nextDisplay).toBe("Active");
    expect(result.current.stagedChanges[4].nextDisplay).toBe("Engineering");
  });

  it.each([
    { field: "dateOfBirth", value: "2099-01-01" },
    { field: "dateOfBirth", value: "2001-02-29" },
    { field: "gpa", value: "-0.5" },
    { field: "gpa", value: "4.5" },
    { field: "experienceYears", value: "2.5" },
    { field: "academicStatus", value: "UNKNOWN" },
  ] satisfies Array<{ field: Field; value: string }>)("rejects an invalid $field value of $value", ({ field, value }) => {
    const { result } = renderHook(() => useSmartVoiceSession({ mode: "create", fields, currentValues: {}, onApply: vi.fn() }));
    act(() => {
      expect(result.current.stageSuggestions({ suggestions: [{ field, value, evidence: value }] }, value)).toBe(0);
    });
    expect(result.current.stagedChanges).toEqual([]);
  });

  it("treats an inherited property name as dictation even when voice commands are enabled", () => {
    const { result } = renderHook(() => useSmartVoiceSession({ mode: "create", fields, currentValues: {}, onApply: vi.fn() }));
    act(() => result.current.startSession());
    act(() => result.current.setVoiceCommandsEnabled(true));
    act(() => expect(result.current.ingestFinalSpeech("constructor", "en-US")).toEqual({ handledAsCommand: null }));
    expect(result.current.draftValue).toBe("constructor");
    expect(result.current.phase).toBe("active");
    expect(result.current.stagedChanges).toEqual([]);
  });

  it("resolves a clarification through validated user input and drops stale fields and IDs", () => {
    const onApply = vi.fn();
    const { result, rerender } = renderHook(({ specs }) => useSmartVoiceSession({ mode: "edit", fields: specs, currentValues: {}, onApply }), {
      initialProps: { specs: fields },
    });
    act(() => result.current.stageSuggestions({
      suggestions: [],
      clarifications: [{ field: "departmentIds", reason: "ambiguous", message: "Choose department", candidateOptions: [{ id: "2", label: "Wrong label" }, { id: 999, label: "Unknown" }] }],
    }, ""));
    expect(result.current.phase).toBe("review");
    expect(result.current.clarifications[0].candidateOptions).toEqual([{ id: 2, label: "Training" }]);
    act(() => expect(result.current.resolveClarification("departmentIds", [999])).toBe(false));
    act(() => expect(result.current.resolveClarification("departmentIds", ["2"])).toBe(true));
    expect(result.current.clarifications).toEqual([]);
    expect(result.current.stagedChanges[0]).toMatchObject({ nextValue: [2], nextDisplay: "Training" });
    rerender({
      specs: fields.map((field) => field.name === "departmentIds" ? { ...field, options: [{ id: 1, label: "Engineering" }] } : field),
    });
    expect(result.current.stagedChanges).toEqual([]);
    act(() => result.current.applyChanges());
    expect(onApply).not.toHaveBeenCalled();
    rerender({ specs: fields.filter(({ name }) => name !== "departmentIds") });
    act(() => result.current.jumpToField("departmentIds"));
    expect(result.current.activeField).toBeNull();
  });

  it("checks merged text limits and custom validation against fallback transcript evidence", () => {
    const notes: VoiceFieldSpec<"notes"> = {
      name: "notes",
      label: "Notes",
      prompt: "Notes",
      inputKind: "long-text",
      defaultMergeMode: "append",
      maxLength: 14,
      validate: (value) => value === "Existing bad" ? "Invalid notes." : null,
    };
    const { result } = renderHook(() => useSmartVoiceSession({
      mode: "edit", fields: [notes], currentValues: { notes: "Existing" }, onApply: vi.fn(),
    }));
    act(() => {
      expect(result.current.stageSuggestions({
        suggestions: [{ field: "notes", value: "too long", evidence: "too long" }, { field: "notes", value: "bad", evidence: "bad" }],
      }, "too long or bad")).toBe(0);
    });
    act(() => {
      expect(result.current.stageSuggestions({
        transcript: " ",
        suggestions: [{ field: "notes", value: "good", evidence: "good" }],
      }, "good")).toBe(1);
    });
    expect(result.current.stagedChanges[0]).toMatchObject({ previousValue: "Existing", nextValue: "Existing good" });
  });

  it("restores confirmed drafts, hints on silence, jumps to a field and finishes in review", () => {
    vi.useFakeTimers();
    const onApply = vi.fn();
    const { result } = renderHook(() => useSmartVoiceSession({ mode: "create", fields, currentValues: {}, onApply }));
    act(() => result.current.startSession());
    act(() => result.current.setDraftValue("Mai"));
    act(() => result.current.confirmAndNext());
    act(() => result.current.goBack());
    expect(result.current.draftValue).toBe("Mai");
    act(() => result.current.notifySpeechActivity());
    act(() => vi.advanceTimersByTime(3000));
    expect(result.current.showSilenceHint).toBe(true);
    expect(result.current.activeStepIndex).toBe(0);
    act(() => result.current.jumpToField("gpa"));
    expect(result.current.activeField?.name).toBe("gpa");
    expect(result.current.showSilenceHint).toBe(false);
    act(() => result.current.setDraftValue("3.5"));
    act(() => result.current.finishEarly());
    expect(result.current.phase).toBe("review");
    expect(onApply).not.toHaveBeenCalled();
    act(() => result.current.applyChanges());
    expect(onApply).toHaveBeenCalledExactlyOnceWith({ firstName: "Mai", gpa: "3.5" });
  });
});

it("accepts experience 80 and rejects 81 using the user registry", async () => {
  const {getSmartUserVoiceFields} = await import("@/features/usermanagement/components/voice/user-voice-fields");
  const fields = getSmartUserVoiceFields({mode:"create",userType:"INSTRUCTOR"});
  const {result} = renderHook(() => useSmartVoiceSession({mode:"create",fields,currentValues:{},onApply:vi.fn()}));
  for (const value of ["80","81"]) {
    let count = 0;
    act(() => {count = result.current.stageSuggestions({suggestions:[{field:"experienceYears",value,evidence:value}]},value);});
    expect(count).toBe(value === "80" ? 1 : 0);
  }
});
