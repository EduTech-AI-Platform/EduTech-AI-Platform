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

type Session = { id: string; title: string; createdAt: number; updatedAt: number; messages: unknown[] };
type SessionApi = ReturnType<typeof useCopilot> & {
  sessions: Session[];
  activeSessionId: string;
  createSession: () => string;
  selectSession: (id: string) => void;
  deleteSession: (id: string) => void;
};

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

  it("creates user-scoped sessions, titles from the first user message, and persists only allowed data", () => {
    localStorage.clear();
    const wrapper = ({ children }: { children: React.ReactNode }) => <CopilotProvider userKey="alice@example.org">{children}</CopilotProvider>;
    const { result } = renderHook(useCopilot, { wrapper });
    const api = result.current as SessionApi;

    act(() => api.setMessages([
      { id: "u1", role: "user", content: "Create a location called North Campus", token: "never-store" },
      { id: "a1", role: "assistant", content: "Review the draft", audioBlob: "never-store" },
    ] as never));

    expect((result.current as SessionApi).sessions[0].title).toBe("Create a location called North Campus");
    const stored = JSON.parse(localStorage.getItem("copilot.chat.sessions.v1:alice%40example.org") ?? "[]") as Array<Record<string, unknown>>;
    expect(Object.keys(stored[0]).sort()).toEqual(["createdAt", "id", "messages", "title", "updatedAt"]);
    expect(JSON.stringify(stored)).not.toContain("never-store");
  });

  it("isolates sessions, supports delete, and retains at most 15 recent sessions", () => {
    localStorage.clear();
    const wrapper = ({ children }: { children: React.ReactNode }) => <CopilotProvider userKey="alice">{children}</CopilotProvider>;
    const { result } = renderHook(useCopilot, { wrapper });
    const api = result.current as SessionApi;
    const original = api.activeSessionId;

    act(() => (result.current as SessionApi).setMessages([{ id: "u1", role: "user", content: "first chat" }]));
    let other = "";
    act(() => { other = api.createSession(); });
    expect(result.current.messages).toEqual([]);
    act(() => (result.current as SessionApi).setMessages([{ id: "u2", role: "user", content: "second chat" }]));
    act(() => (result.current as SessionApi).selectSession(original));
    expect(result.current.messages.map(message => message.content)).toEqual(["first chat"]);
    act(() => (result.current as SessionApi).deleteSession(original));
    expect(result.current.messages.map(message => message.content)).toEqual(["second chat"]);

    act(() => { for (let index = 0; index < 16; index += 1) (result.current as SessionApi).createSession(); });
    expect((result.current as SessionApi).sessions).toHaveLength(15);
    expect(other).not.toBe(original);
  });

  it("does not share persisted messages between user scopes", () => {
    localStorage.clear();
    const aliceWrapper = ({ children }: { children: React.ReactNode }) => <CopilotProvider userKey="alice">{children}</CopilotProvider>;
    const alice = renderHook(useCopilot, { wrapper: aliceWrapper });
    act(() => alice.result.current.setMessages([{ id: "u1", role: "user", content: "Alice only" }]));
    alice.unmount();

    const bobWrapper = ({ children }: { children: React.ReactNode }) => <CopilotProvider userKey="bob">{children}</CopilotProvider>;
    const bob = renderHook(useCopilot, { wrapper: bobWrapper });
    expect(bob.result.current.messages).toEqual([]);
    expect(localStorage.getItem("copilot.chat.sessions.v1:alice")).toContain("Alice only");
    expect(localStorage.getItem("copilot.chat.sessions.v1:bob")).not.toContain("Alice only");
  });

  it("keeps sessions usable in memory when localStorage persistence throws", () => {
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("storage unavailable", "QuotaExceededError");
    });
    const wrapper = ({ children }: { children: React.ReactNode }) => <CopilotProvider userKey="blocked-storage">{children}</CopilotProvider>;
    const { result } = renderHook(useCopilot, { wrapper });
    act(() => result.current.setMessages([{ id: "u1", role: "user", content: "Keep this in memory" }]));
    expect(result.current.messages.map(message => message.content)).toEqual(["Keep this in memory"]);
    setItemSpy.mockRestore();
  });
});
