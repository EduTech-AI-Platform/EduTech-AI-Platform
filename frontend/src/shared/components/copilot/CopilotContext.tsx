/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import type { CopilotActionId, CopilotMessage, CopilotPendingDraft } from "./copilot.types";

const DRAFT_TTL_MS = 60_000;

interface CopilotContextValue {
  open: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
  messages: CopilotMessage[];
  setMessages: Dispatch<SetStateAction<CopilotMessage[]>>;
  pendingDraft: CopilotPendingDraft | null;
  setPendingDraft: (draft: CopilotPendingDraft | null) => void;
  consumeDraft: (actionId: CopilotActionId) => CopilotPendingDraft | null;
  clearMessages: () => void;
}

const CopilotContext = createContext<CopilotContextValue | null>(null);

export function CopilotProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [pendingDraft, setPendingDraftState] = useState<CopilotPendingDraft | null>(null);
  const pendingDraftRef = useRef<CopilotPendingDraft | null>(null);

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

  const clearMessages = useCallback(() => setMessages([]), []);

  const value = useMemo<CopilotContextValue>(() => ({
    open,
    setOpen,
    messages,
    setMessages,
    pendingDraft,
    setPendingDraft,
    consumeDraft,
    clearMessages,
  }), [open, messages, pendingDraft, setPendingDraft, consumeDraft, clearMessages]);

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
