/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useSyncExternalStore,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import type { CopilotActionId, CopilotMessage, CopilotPendingDraft } from "./copilot.types";
import { getAuthStorageItem } from "@/shared/auth/auth-storage";
import { store } from "@/shared/auth/store/store";
import { getAuthStorageItem } from "@/shared/auth/auth-storage";
import { store } from "@/shared/auth/store/store";

const DRAFT_TTL_MS = 60_000;
const MAX_SESSIONS = 15;
const MAX_SESSION_TITLE_LENGTH = 60;
const SESSION_STORAGE_PREFIX = "copilot.chat.sessions.v1:";
const EMPTY_MESSAGES: CopilotMessage[] = [];

export interface CopilotChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: CopilotMessage[];
}
const MAX_SESSIONS = 15;
const MAX_SESSION_TITLE_LENGTH = 60;
const SESSION_STORAGE_PREFIX = "copilot.chat.sessions.v1:";
const EMPTY_MESSAGES: CopilotMessage[] = [];

export interface CopilotChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: CopilotMessage[];
}

interface CopilotContextValue {
  open: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
  messages: CopilotMessage[];
  setMessages: Dispatch<SetStateAction<CopilotMessage[]>>;
  pendingDraft: CopilotPendingDraft | null;
  setPendingDraft: (draft: CopilotPendingDraft | null) => void;
  consumeDraft: (actionId: CopilotActionId) => CopilotPendingDraft | null;
  clearMessages: () => void;
  sessions: CopilotChatSession[];
  activeSessionId: string;
  createSession: () => string;
  selectSession: (id: string) => void;
  deleteSession: (id: string) => void;
  registerSessionChangeHandler: (handler: () => void) => () => void;
  sessions: CopilotChatSession[];
  activeSessionId: string;
  createSession: () => string;
  selectSession: (id: string) => void;
  deleteSession: (id: string) => void;
  registerSessionChangeHandler: (handler: () => void) => () => void;
}

const CopilotContext = createContext<CopilotContextValue | null>(null);

function cleanMessage(message: CopilotMessage): CopilotMessage {
  const plan = message.plan;
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    ...(plan ? { plan: {
      status: plan.status,
      actionId: plan.actionId,
      targetRoute: plan.targetRoute,
      openMode: plan.openMode,
      transcript: plan.transcript,
      assistantMessage: plan.assistantMessage,
      fields: plan.fields,
      missingFields: plan.missingFields,
      warnings: plan.warnings,
      ...(plan.items ? { items: plan.items } : {}),
      ...(plan.omittedItemCount === undefined ? {} : { omittedItemCount: plan.omittedItemCount }),
      ...(plan.result ? { result: plan.result } : {}),
    } } : {}),
  };
}

function readSessions(userKey: string): CopilotChatSession[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(`${SESSION_STORAGE_PREFIX}${encodeURIComponent(userKey)}`) ?? "null");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is CopilotChatSession => Boolean(item && typeof item === "object"
      && typeof item.id === "string" && typeof item.title === "string"
      && Number.isFinite(item.createdAt) && Number.isFinite(item.updatedAt) && Array.isArray(item.messages)))
      .map(item => ({
        id: item.id,
        title: item.title.slice(0, MAX_SESSION_TITLE_LENGTH),
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        messages: item.messages.filter((message: unknown): message is CopilotMessage => Boolean(message && typeof message === "object"
          && typeof (message as CopilotMessage).id === "string"
          && ((message as CopilotMessage).role === "user" || (message as CopilotMessage).role === "assistant")
          && typeof (message as CopilotMessage).content === "string"))
          .map((message: CopilotMessage) => cleanMessage(message)),
      }))
      .sort((left, right) => right.updatedAt - left.updatedAt)
      .slice(0, MAX_SESSIONS);
  } catch {
    return [];
  }
}

function makeSession(): CopilotChatSession {
  const now = Date.now();
  return { id: crypto.randomUUID(), title: "New chat", createdAt: now, updatedAt: now, messages: [] };
}

export function CopilotProvider({ children, userKey }: { children: ReactNode; userKey?: string }) {
  const authEmail = useSyncExternalStore(store.subscribe, () => store.getState().auth.email);
  const scopedUserKey = (userKey ?? authEmail ?? getAuthStorageItem("email") ?? "anonymous").trim().toLowerCase() || "anonymous";
  return <ScopedCopilotProvider key={scopedUserKey} userKey={scopedUserKey}>{children}</ScopedCopilotProvider>;
}

function ScopedCopilotProvider({ children, userKey }: { children: ReactNode; userKey: string }) {
  const [open, setOpen] = useState(false);
  const scopedUserKey = userKey;
  const [sessions, setSessions] = useState<CopilotChatSession[]>(() => {
    const stored = readSessions(scopedUserKey);
    return stored.length ? stored : [makeSession()];
  });
  const [selectedSessionId, setActiveSessionId] = useState(() => readSessions(scopedUserKey)[0]?.id ?? "");
  const scopedUserKey = userKey;
  const [sessions, setSessions] = useState<CopilotChatSession[]>(() => {
    const stored = readSessions(scopedUserKey);
    return stored.length ? stored : [makeSession()];
  });
  const [selectedSessionId, setActiveSessionId] = useState(() => readSessions(scopedUserKey)[0]?.id ?? "");
  const [pendingDraft, setPendingDraftState] = useState<CopilotPendingDraft | null>(null);
  const pendingDraftRef = useRef<CopilotPendingDraft | null>(null);
  const sessionChangeHandlers = useRef(new Set<() => void>());

  const activeSession = sessions.find(session => session.id === selectedSessionId) ?? sessions[0];
  const activeSessionId = activeSession?.id ?? "";
  const messages = activeSession?.messages ?? EMPTY_MESSAGES;

  useEffect(() => {
    const payload = sessions.slice(0, MAX_SESSIONS).map(session => ({
      id: session.id,
      title: session.title,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      messages: session.messages.map(cleanMessage),
    }));
    try {
      localStorage.setItem(`${SESSION_STORAGE_PREFIX}${encodeURIComponent(scopedUserKey)}`, JSON.stringify(payload));
    } catch {
      // Session state remains usable in memory when browser storage is blocked or full.
    }
  }, [sessions, scopedUserKey]);

  const registerSessionChangeHandler = useCallback((handler: () => void) => {
    sessionChangeHandlers.current.add(handler);
    return () => { sessionChangeHandlers.current.delete(handler); };
  }, []);

  const cancelSessionWork = useCallback(() => {
    sessionChangeHandlers.current.forEach(handler => handler());
    setPendingDraftState(null);
    pendingDraftRef.current = null;
  }, []);

  const setMessages = useCallback<Dispatch<SetStateAction<CopilotMessage[]>>>((next) => {
    setSessions(previous => previous.map(session => {
      if (session.id !== activeSessionId) return session;
      const updatedMessages = typeof next === "function" ? next(session.messages) : next;
      const firstUserMessage = updatedMessages.find(message => message.role === "user")?.content.trim();
      const title = session.title === "New chat" && firstUserMessage
        ? (firstUserMessage.length > MAX_SESSION_TITLE_LENGTH ? `${firstUserMessage.slice(0, MAX_SESSION_TITLE_LENGTH - 1).trimEnd()}…` : firstUserMessage)
        : session.title;
      return { ...session, title, updatedAt: Date.now(), messages: updatedMessages.map(cleanMessage) };
    }).sort((left, right) => right.updatedAt - left.updatedAt).slice(0, MAX_SESSIONS));
  }, [activeSessionId]);

  const createSession = useCallback(() => {
    cancelSessionWork();
    const session = makeSession();
    setSessions(previous => [session, ...previous].sort((left, right) => right.updatedAt - left.updatedAt).slice(0, MAX_SESSIONS));
    setActiveSessionId(session.id);
    return session.id;
  }, [cancelSessionWork]);

  const selectSession = useCallback((id: string) => {
    if (id === activeSessionId || !sessions.some(session => session.id === id)) return;
    cancelSessionWork();
    setActiveSessionId(id);
  }, [activeSessionId, sessions, cancelSessionWork]);

  const deleteSession = useCallback((id: string) => {
    const wasActive = id === activeSessionId;
    if (wasActive) cancelSessionWork();
    const remaining = sessions.filter(session => session.id !== id);
    if (!remaining.length) {
      const replacement = makeSession();
      setSessions([replacement]);
      setActiveSessionId(replacement.id);
      return;
    }
    setSessions(remaining);
    if (wasActive) setActiveSessionId(remaining[0].id);
  }, [activeSessionId, sessions, cancelSessionWork]);
  const sessionChangeHandlers = useRef(new Set<() => void>());

  const activeSession = sessions.find(session => session.id === selectedSessionId) ?? sessions[0];
  const activeSessionId = activeSession?.id ?? "";
  const messages = activeSession?.messages ?? EMPTY_MESSAGES;

  useEffect(() => {
    const payload = sessions.slice(0, MAX_SESSIONS).map(session => ({
      id: session.id,
      title: session.title,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      messages: session.messages.map(cleanMessage),
    }));
    try {
      localStorage.setItem(`${SESSION_STORAGE_PREFIX}${encodeURIComponent(scopedUserKey)}`, JSON.stringify(payload));
    } catch {
      // Session state remains usable in memory when browser storage is blocked or full.
    }
  }, [sessions, scopedUserKey]);

  const registerSessionChangeHandler = useCallback((handler: () => void) => {
    sessionChangeHandlers.current.add(handler);
    return () => { sessionChangeHandlers.current.delete(handler); };
  }, []);

  const cancelSessionWork = useCallback(() => {
    sessionChangeHandlers.current.forEach(handler => handler());
    setPendingDraftState(null);
    pendingDraftRef.current = null;
  }, []);

  const setMessages = useCallback<Dispatch<SetStateAction<CopilotMessage[]>>>((next) => {
    setSessions(previous => previous.map(session => {
      if (session.id !== activeSessionId) return session;
      const updatedMessages = typeof next === "function" ? next(session.messages) : next;
      const firstUserMessage = updatedMessages.find(message => message.role === "user")?.content.trim();
      const title = session.title === "New chat" && firstUserMessage
        ? (firstUserMessage.length > MAX_SESSION_TITLE_LENGTH ? `${firstUserMessage.slice(0, MAX_SESSION_TITLE_LENGTH - 1).trimEnd()}…` : firstUserMessage)
        : session.title;
      return { ...session, title, updatedAt: Date.now(), messages: updatedMessages.map(cleanMessage) };
    }).sort((left, right) => right.updatedAt - left.updatedAt).slice(0, MAX_SESSIONS));
  }, [activeSessionId]);

  const createSession = useCallback(() => {
    cancelSessionWork();
    const session = makeSession();
    setSessions(previous => [session, ...previous].sort((left, right) => right.updatedAt - left.updatedAt).slice(0, MAX_SESSIONS));
    setActiveSessionId(session.id);
    return session.id;
  }, [cancelSessionWork]);

  const selectSession = useCallback((id: string) => {
    if (id === activeSessionId || !sessions.some(session => session.id === id)) return;
    cancelSessionWork();
    setActiveSessionId(id);
  }, [activeSessionId, sessions, cancelSessionWork]);

  const deleteSession = useCallback((id: string) => {
    const wasActive = id === activeSessionId;
    if (wasActive) cancelSessionWork();
    const remaining = sessions.filter(session => session.id !== id);
    if (!remaining.length) {
      const replacement = makeSession();
      setSessions([replacement]);
      setActiveSessionId(replacement.id);
      return;
    }
    setSessions(remaining);
    if (wasActive) setActiveSessionId(remaining[0].id);
  }, [activeSessionId, sessions, cancelSessionWork]);

  const setPendingDraft = useCallback((draft: CopilotPendingDraft | null) => {
    // Consumers share this value immediately, even when React batches state updates.
    pendingDraftRef.current = draft;
    setPendingDraftState(draft);
  }, []);

  const consumeDraft = useCallback((actionId: CopilotActionId) => {
    const draft = pendingDraftRef.current;
    if (draft?.actionId !== actionId) return null;

    setPendingDraft(null);
    return Date.now() - draft.createdAt <= DRAFT_TTL_MS ? draft : null;
  }, [setPendingDraft]);

  const clearMessages = useCallback(() => setMessages([]), [setMessages]);
  const clearMessages = useCallback(() => setMessages([]), [setMessages]);

  const value = useMemo<CopilotContextValue>(() => ({
    open,
    setOpen,
    messages,
    setMessages,
    pendingDraft,
    setPendingDraft,
    consumeDraft,
    clearMessages,
    sessions,
    activeSessionId: activeSession?.id ?? activeSessionId,
    createSession,
    selectSession,
    deleteSession,
    registerSessionChangeHandler,
  }), [open, setOpen, messages, setMessages, pendingDraft, setPendingDraft, consumeDraft, clearMessages, sessions, activeSession,
    activeSessionId, createSession, selectSession, deleteSession, registerSessionChangeHandler]);
    sessions,
    activeSessionId: activeSession?.id ?? activeSessionId,
    createSession,
    selectSession,
    deleteSession,
    registerSessionChangeHandler,
  }), [open, setOpen, messages, setMessages, pendingDraft, setPendingDraft, consumeDraft, clearMessages, sessions, activeSession,
    activeSessionId, createSession, selectSession, deleteSession, registerSessionChangeHandler]);

  return <CopilotContext.Provider value={value}>{children}</CopilotContext.Provider>;
}

export function useCopilot(): CopilotContextValue {
  const context = useContext(CopilotContext);
  if (!context) throw new Error("useCopilot must be used within a CopilotProvider.");
  return context;
}

export function useConsumeCopilotDraft(
  actionId: CopilotActionId,
  onDraft: (draft: CopilotPendingDraft) => void,
  enabled = true,
): void {
  const context = useContext(CopilotContext);
  const pendingDraftId = context?.pendingDraft?.id;
  const pendingActionId = context?.pendingDraft?.actionId;
  const consumeDraft = context?.consumeDraft;
  const onDraftRef = useRef(onDraft);

  useEffect(() => { onDraftRef.current = onDraft; }, [onDraft]);

  useEffect(() => {
    if (!enabled || pendingDraftId === undefined || pendingActionId !== actionId) return;
    const draft = consumeDraft?.(actionId);
    if (draft) onDraftRef.current(draft);
  }, [pendingDraftId, pendingActionId, actionId, consumeDraft, enabled]);
}
