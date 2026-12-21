import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useVoiceFormSession } from "./useVoiceFormSession";

afterEach(() => vi.useRealTimers());

describe("useVoiceFormSession", () => {
  it("preselects Create fields and asks Edit users to choose fields", () => {
    const create = renderHook(() => useVoiceFormSession({
      mode: "create", userType: "INSTRUCTOR", currentValues: {}, onApply: () => undefined,
    }));
    act(() => create.result.current.open());
    expect(create.result.current.selectedFieldNames).toEqual(create.result.current.availableFields.map((field) => field.name));
    create.unmount();

    const edit = renderHook(() => useVoiceFormSession({
      mode: "edit", userType: "INSTRUCTOR", currentValues: {}, onApply: () => undefined,
    }));
    act(() => edit.result.current.open());
    expect(edit.result.current.selectedFieldNames).toEqual([]);
    act(() => edit.result.current.toggleFieldSelection("address"));
    expect(edit.result.current.selectedFieldNames).toEqual(["address"]);
  });

  it("blocks invalid advancement and keeps edits staged until Apply to form", () => {
    const onApply = vi.fn();
    const { result } = renderHook(() => useVoiceFormSession({
      mode: "create", userType: "STAFF", currentValues: {}, onApply,
    }));
    act(() => result.current.open());
    act(() => result.current.startSession());
    expect(result.current.activeField?.name).toBe("firstName");

    act(() => result.current.setDraftValue(""));
    let advanced = true;
    act(() => { advanced = result.current.confirmAndNext(); });
    expect(advanced).toBe(false);
    expect(result.current.fieldError).toBe("First name is required.");
    expect(result.current.activeStepIndex).toBe(0);

    act(() => result.current.setDraftValue("Mai"));
    act(() => { advanced = result.current.confirmAndNext(); });
    expect(advanced).toBe(true);
    expect(onApply).not.toHaveBeenCalled();
    expect(result.current.stagedChanges[0].nextValue).toBe("Mai");
  });

  it("appends dictated long text to existing content when append mode is selected", () => {
    const { result } = renderHook(() => useVoiceFormSession({
      mode: "edit",
      userType: "INSTRUCTOR",
      canEditSubtypeProfile: true,
      currentValues: { bio: "10 years Java" },
      onApply: () => undefined,
    }));
    act(() => result.current.open());
    act(() => result.current.startSession(["bio"]));
    expect(result.current.mergeMode).toBe("append");
    act(() => result.current.ingestFinalSpeech("and Spring Cloud", "en-US"));
    act(() => result.current.confirmAndNext());
    expect(result.current.stagedChanges[0].nextValue).toBe("10 years Java and Spring Cloud");
  });

  it("restores a confirmed draft when going back and restages the edited value", () => {
    const { result } = renderHook(() => useVoiceFormSession({
      mode: "edit",
      userType: "INSTRUCTOR",
      canEditSubtypeProfile: true,
      currentValues: { address: "Old address" },
      onApply: () => undefined,
    }));
    act(() => result.current.open());
    act(() => result.current.startSession(["address", "specialization"]));
    act(() => result.current.setDraftValue("New district"));
    act(() => result.current.confirmAndNext());
    act(() => result.current.goBack());

    expect(result.current.activeField?.name).toBe("address");
    expect(result.current.draftValue).toBe("New district");
    expect(result.current.mergeMode).toBe("append");

    act(() => result.current.setDraftValue("Updated address"));
    act(() => result.current.confirmAndNext());
    expect(result.current.stagedChanges[0].nextValue).toBe("Old address Updated address");
  });

  it("stages only summary suggestions that match evidence and the available field rules", () => {
    const { result } = renderHook(() => useVoiceFormSession({
      mode: "edit", userType: "STAFF", currentValues: {}, onApply: () => undefined,
    }));
    act(() => result.current.open());
    let count = 0;
    act(() => {
      count = result.current.stageSuggestions([
        { field: "address", value: "Hanoi", evidence: "address is Hanoi" },
        { field: "bio", value: "teaches Java", evidence: "teaches Java" },
        { field: "firstName", value: "Mai", evidence: "unrelated text" },
      ], "The address is Hanoi and the user's name is Mai.");
    });
    expect(count).toBe(1);
    expect(result.current.phase).toBe("review");
    expect(result.current.stagedChanges.map(({ field }) => field.name)).toEqual(["address"]);
    expect(result.current.stagedChanges[0].evidence).toBe("address is Hanoi");
  });

  it("shows a silence hint without advancing the active step", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useVoiceFormSession({
      mode: "create", userType: "STAFF", currentValues: {}, onApply: () => undefined,
    }));
    act(() => result.current.open());
    act(() => result.current.startSession());
    act(() => {
      result.current.setDraftValue("Mai");
      result.current.notifySpeechActivity();
    });
    act(() => vi.advanceTimersByTime(3000));
    expect(result.current.showSilenceHint).toBe(true);
    expect(result.current.activeStepIndex).toBe(0);
  });

  it("keeps confirmed changes for review after finishing early and applies only explicitly", () => {
    const onApply = vi.fn();
    const { result } = renderHook(() => useVoiceFormSession({
      mode: "create", userType: "STAFF", currentValues: {}, onApply,
    }));
    act(() => result.current.open());
    act(() => result.current.startSession());
    act(() => result.current.setDraftValue("An"));
    act(() => result.current.confirmAndNext());
    act(() => result.current.finishEarly());
    expect(result.current.phase).toBe("review");
    expect(result.current.stagedChanges).toHaveLength(1);
    expect(onApply).not.toHaveBeenCalled();
    act(() => result.current.applyChanges());
    expect(onApply).toHaveBeenCalledExactlyOnceWith({ firstName: "An" });
    expect(result.current.phase).toBe("idle");
  });

  it("treats command phrases as text on long fields unless voice commands are enabled", () => {
    const { result } = renderHook(() => useVoiceFormSession({
      mode: "edit",
      userType: "INSTRUCTOR",
      canEditSubtypeProfile: true,
      currentValues: {},
      onApply: () => undefined,
    }));
    act(() => result.current.open());
    act(() => result.current.startSession(["bio"]));
    expect(result.current.voiceCommandsEnabled).toBe(false);
    let handledAsCommand: string | null = null;
    act(() => { handledAsCommand = result.current.ingestFinalSpeech("tiếp theo", "vi-VN").handledAsCommand; });
    expect(handledAsCommand).toBeNull();
    expect(result.current.draftValue).toBe("tiếp theo");
    act(() => result.current.setVoiceCommandsEnabled(true));
    act(() => { handledAsCommand = result.current.ingestFinalSpeech("bỏ qua", "vi-VN").handledAsCommand; });
    expect(handledAsCommand).toBe("skip");
    expect(result.current.phase).toBe("review");
  });
});
