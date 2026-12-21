import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopilotProvider, useConsumeCopilotDraft, useCopilot } from "./CopilotContext";
import type { CopilotPendingDraft } from "./copilot.types";

function makeDraft(id: string): CopilotPendingDraft {
  return {
    id,
    actionId: "CREATE_SKILL",
    targetRoute: "/skills",
    openMode: "modal",
    fields: { code: "K8S", name: "Kubernetes" },
    createdAt: Date.now(),
  };
}

afterEach(() => vi.useRealTimers());

describe("Copilot draft context", () => {
  it("delivers the pending draft once and clears it atomically", () => {
    const draft = makeDraft("first");
    const { result } = renderHook(useCopilot, { wrapper: CopilotProvider });

    act(() => {
      const { consumeDraft, setPendingDraft } = result.current;
      setPendingDraft(draft);

      expect(consumeDraft("CREATE_USER")).toBeNull();
      expect(consumeDraft("CREATE_SKILL")).toEqual(draft);
      expect(consumeDraft("CREATE_SKILL")).toBeNull();
    });

    expect(result.current.pendingDraft).toBeNull();
  });

  it("ignores pending drafts older than 60,000 ms", () => {
    vi.useFakeTimers();
    const { result } = renderHook(useCopilot, { wrapper: CopilotProvider });

    act(() => {
      result.current.setPendingDraft(makeDraft("expired"));
    });
    vi.advanceTimersByTime(60_001);

    act(() => {
      expect(result.current.consumeDraft("CREATE_SKILL")).toBeNull();
    });

    expect(result.current.pendingDraft).toBeNull();
  });

  it("consumes a new draft when the matching consumer remains mounted on the same route", () => {
    const onDraft = vi.fn();
    const { result } = renderHook(() => {
      useConsumeCopilotDraft("CREATE_SKILL", onDraft);
      return useCopilot();
    }, { wrapper: CopilotProvider });
    const firstDraft = makeDraft("first");
    const secondDraft = makeDraft("second");

    act(() => {
      result.current.setPendingDraft(firstDraft);
    });

    expect(onDraft).toHaveBeenCalledExactlyOnceWith(firstDraft);
    expect(result.current.pendingDraft).toBeNull();

    act(() => {
      result.current.setPendingDraft(secondDraft);
    });

    expect(onDraft).toHaveBeenCalledTimes(2);
    expect(onDraft).toHaveBeenNthCalledWith(2, secondDraft);
    expect(result.current.pendingDraft).toBeNull();
  });

  it("holds a matching draft while disabled, then consumes it exactly once when enabled", () => {
    const onDraft = vi.fn();
    const { result, rerender } = renderHook(({ enabled }) => {
      useConsumeCopilotDraft("CREATE_SKILL", onDraft, enabled);
      return useCopilot();
    }, { wrapper: CopilotProvider, initialProps: { enabled: false } });
    const draft = makeDraft("held");

    act(() => result.current.setPendingDraft(draft));
    expect(result.current.pendingDraft).toEqual(draft);
    expect(onDraft).not.toHaveBeenCalled();

    rerender({ enabled: true });
    expect(onDraft).toHaveBeenCalledExactlyOnceWith(draft);
    expect(result.current.pendingDraft).toBeNull();

    rerender({ enabled: true });
    expect(onDraft).toHaveBeenCalledOnce();
  });
});
