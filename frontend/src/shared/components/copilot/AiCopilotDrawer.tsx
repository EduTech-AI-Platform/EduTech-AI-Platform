import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { History, Maximize2, Mic, Minimize2, Send, Sparkles, Square, SquarePen, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { History, Maximize2, Mic, Minimize2, Send, Sparkles, Square, SquarePen, Trash2, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle,
} from "@/shared/components/ui/sheet";
import { Textarea } from "@/shared/components/ui/textarea";
import { useAudioRecorder } from "@/shared/hooks/useAudioRecorder";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { COPILOT_DIALOG_ID, COPILOT_TRIGGER_ID } from "./AiCopilotButton";
import { useCopilot } from "./CopilotContext";
import { getAllowedCopilotActions } from "./copilot-actions";
import { formatAssistantReply, formatFieldValue, getFieldLabel } from "./copilot-display";
import { copilotApi } from "./copilot.api";
import { CopilotResult } from "./CopilotResult";
import type {
  CopilotActionDefinition, CopilotAudioPlanMetadata, CopilotMessage, CopilotPlanItem, CopilotPlanResponse, CopilotQueryOption,
} from "./copilot.types";

const MAX_PROMPT_LENGTH = 2000;
const MAX_HISTORY_TURNS = 6;
const VOICE_DURATION_KEY = "copilot.voice.maxDurationSeconds";
const VOICE_DURATIONS = [15, 30, 60, 120] as const;
const VOICE_DURATION_KEY = "copilot.voice.maxDurationSeconds";
const VOICE_DURATIONS = [15, 30, 60, 120] as const;
const RECORDING_BAR_STYLES = [
  "h-1.5 [animation-delay:-300ms]",
  "h-3 [animation-delay:-100ms]",
  "h-2.5 [animation-delay:-200ms]",
  "h-2",
];
type RecordingStopIntent = "plan" | "transcribe";
type RecordingStopIntent = "plan" | "transcribe";

function formatRecordingTime(seconds: number): string {
  const wholeSeconds = Math.floor(seconds);
  const minutes = String(Math.floor(wholeSeconds / 60)).padStart(2, "0");
  const remainder = String(wholeSeconds % 60).padStart(2, "0");
  return `${minutes}:${remainder}`;
}

function newMessage(role: CopilotMessage["role"], content: string, plan?: CopilotPlanResponse): CopilotMessage {
  return { id: crypto.randomUUID(), role, content, plan };
}

function getActionForPlan(
  plan: CopilotPlanResponse,
  allowedActions: readonly CopilotActionDefinition[],
  canNavigate: (route: string) => boolean,
): CopilotActionDefinition | undefined {
  const action = allowedActions.find(({ id }) => id === plan.actionId);
  const route = plan.targetRoute;
  if (plan.status !== "READY" || !action || !route || action.openMode !== plan.openMode) return;
  if (action.openMode === "navigate") {
    // Navigation plans carry a dynamic internal pathname from the server.
    return /^\/(?!\/)[\w/-]*$/.test(route) && canNavigate(route) ? action : undefined;
  }
  return route === action.targetRoute ? action : undefined;
}

type ItemStatus = "selected" | "excluded" | "creating" | "created" | "failed" | "unconfirmed";
type Review = Partial<Record<number, ItemStatus>>;

function isReadOnly(status?: ItemStatus) {
  return status === "created" || status === "unconfirmed";
}

function isUnconfirmed(error: unknown) {
  if (!isAxiosError(error)) return false;
  const status = error.response?.status;
  return !status || status === 408 || status >= 500;
}

function reviewItems(plan: CopilotPlanResponse, action: CopilotActionDefinition): CopilotPlanItem[] {
  const items = action.supportsBatch && plan.items && plan.items.length > 1 ? plan.items : [plan];
  return items.map(item => ({
    missingFields: action.id === "CREATE_USER"
      && String(item.fields.userType ?? "").toUpperCase() === "STAFF"
      && !(Array.isArray(item.fields.roleIds) && item.fields.roleIds.length > 0)
      ? [...new Set([...item.missingFields, "roleIds"])]
      : item.missingFields,
    warnings: item.warnings,
    fields: Object.fromEntries(Object.entries(item.fields).filter(([key]) =>
      !["id", "password", "confirmPassword", "targetRoute"].includes(key))),
  }));
}

function ProposedFields({ item, action }: { item: CopilotPlanItem; action: CopilotActionDefinition }) {
  const fields = Object.entries(item.fields);
  return (
    <>
    <>
      {fields.length > 0 && (
        <table aria-label="Proposed fields" className="w-full table-fixed text-left text-sm">
          <tbody className="divide-y">
            {fields.map(([name, value]) => (
              <tr key={name}>
                <th scope="row" className="w-1/3 py-1 pr-2 align-top font-medium wrap-anywhere">{getFieldLabel(action, name)}</th>
                <td className="py-1 align-top wrap-anywhere">
                  {formatFieldValue(name, value)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {item.missingFields.length > 0 && (
      {item.missingFields.length > 0 && (
        <p className="text-sm text-muted-foreground wrap-anywhere">
          Still needed in form: {item.missingFields.map((key) => getFieldLabel(action, key)).join(", ")}
          Still needed in form: {item.missingFields.map((key) => getFieldLabel(action, key)).join(", ")}
        </p>
      )}
      {item.warnings.length > 0 && (
      {item.warnings.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Some unverified details were skipped — please review in the form.
        </p>
      )}
    </>
  );
}

function ItemProgress({ status }: { status?: ItemStatus }) {
  if (status === "creating") return <Badge variant="secondary">Creating…</Badge>;
  if (status === "created") return <Badge>Created</Badge>;
  if (status === "unconfirmed") {
    return <p className="text-sm text-destructive">Could not confirm creation. Check the list before creating this item again.</p>;
  }
  if (status === "failed") {
    return <p className="text-sm text-destructive">Could not create. Check the details in the form or retry.</p>;
  }
  return null;
}

function ActionConfirmation({
  action, items, review, busy, hasBatchWarning, omittedItemCount, onConfirm, onSelect, onCreate,
}: {
  action: CopilotActionDefinition;
  items: CopilotPlanItem[];
  review: Review;
  busy: boolean;
  hasBatchWarning: boolean;
  omittedItemCount: number;
  onConfirm: (item: CopilotPlanItem) => void;
  onSelect: (index: number, checked: boolean) => void;
  onCreate: (indices: number[]) => void;
}) {
  const batch = items.length > 1;
  const ready = (index: number) => !items[index].missingFields.length && !!action.executeCreate;
  const selected = items.flatMap((_, index) =>
    ready(index) && (!review[index] || review[index] === "selected") ? [index] : []);
  const failed = items.flatMap((_, index) => review[index] === "failed" ? [index] : []);
  const readOnly = items.every((_, index) => isReadOnly(review[index]));
  const current = items.findIndex((_, index) => review[index] === "creating");
  return (
    <section aria-label="Action Confirmation" className="space-y-3 rounded-lg border bg-card p-3">
      <Badge variant="secondary">{action.label}</Badge>
      {hasBatchWarning && (
        <p className="text-sm text-muted-foreground">Some details or items were skipped. Review this list before creating.</p>
      )}
      {omittedItemCount > 0 && (
        <p className="text-sm text-muted-foreground">{omittedItemCount} requested {omittedItemCount === 1 ? "item was" : "items were"} omitted because it could not be prepared. Review your request before creating.</p>
      )}
      {batch ? (
        <ol className="divide-y">
          {items.map((item, index) => (
            <li key={index} className="space-y-2 py-3">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" className="size-4 accent-primary" checked={selected.includes(index) || index === current}
                  disabled={busy || !ready(index) || isReadOnly(review[index]) || review[index] === "failed"}
                  onChange={event => onSelect(index, event.target.checked)} />
                Item {index + 1}
              </label>
              <ProposedFields item={item} action={action} />
              <ItemProgress status={review[index]} />
              {!isReadOnly(review[index]) && (
                <div className="flex justify-center">
                  <Button type="button" variant="outline" size="sm" className="h-10" disabled={busy}
                    onClick={() => onConfirm(item)}>Open in form</Button>
                </div>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <>
          <ProposedFields item={items[0]} action={action} />
          <ItemProgress status={review[0]} />
        </>
      )}
      <div className="flex flex-wrap justify-center gap-2 pt-1">
        {!batch && !readOnly && (
          <Button type="button" size="sm" className="h-10" disabled={busy} onClick={() => onConfirm(items[0])}>
            {action.openMode === "navigate" ? "Go to page" : "Open & Prefill Form"}
          </Button>
        )}
        {action.executeCreate && !readOnly && (batch || !failed.length) && (
          <Button type="button" size="sm" className="h-10" disabled={busy || !selected.length}
            onClick={() => onCreate(selected)}>
            {!batch ? "Create Now" : current >= 0
              ? `Creating item ${current + 1} of ${items.length}`
              : `Create Selected (${selected.length})`}
          </Button>
        )}
        {failed.length > 0 && (
          <Button type="button" size="sm" className="h-10" disabled={busy} onClick={() => onCreate(failed)}>
            Retry Failed
          </Button>
        )}
      </div>
    </section>
  );
}

function RequiredFieldHint({ labels }: { labels?: readonly string[] }) {
  if (!labels?.length) return null;
  return (
    <p className="rounded-md border bg-muted px-3 py-2 text-sm text-muted-foreground">
      Required details: {labels.join(", ")}
    </p>
  );
}

export function AiCopilotDrawer({ queries = [] }: { queries?: CopilotQueryOption[] }) {
  const { hasPermission, hasGlobalPermission, user, access, isAccessError } = usePermissions();
  const { setOpen, clearMessages, setPendingDraft } = useCopilot();
  const scopes = access?.permissionScopes ?? {};
  const menuRoutes = new Set(access?.menuGroups?.flatMap(group => group.modules
    .filter(item => !item.requiredPermissionCode || hasPermission(item.requiredPermissionCode))
    .map(item => item.url)
    .filter((url): url is string => typeof url === "string" && url.trim().length > 0)));
  // Refreshes can reorder permission lists and menus without changing what the user can do.
  const session = JSON.stringify([
    (access?.roleAssignments ?? []).map(role => JSON.stringify([role.roleCode, role.scopeType, role.departmentId])).sort(),
    [...(access?.permissionCodes ?? [])].sort(),
    [...(access?.globalPermissionCodes ?? [])].sort(),
    [...(access?.globalOnlyPermissionCodes ?? [])].sort(),
    Object.keys(scopes).sort().map(code => {
      const { global, departmentIds } = scopes[code];
      return [code, global, [...departmentIds].sort((a, b) => a - b)];
    }),
    [...menuRoutes].sort(),
  ]);
  const previousSession = useRef(session);
  const previousIdentity = useRef(user?.email);
  const previousAccessReady = useRef(!!access && !isAccessError);
  const accessReady = !!access && !isAccessError;
  const allowedActions = getAllowedCopilotActions(hasPermission)
    .filter(({ id }) => !effectivePolicy || (effectivePolicy.enabled && effectivePolicy.allowedActionIds.includes(id)));
  const availableQueries = effectivePolicy ? effectivePolicy.queries : queries;
  const policyDisabled = effectivePolicy?.enabled === false;
  const allowed = accessReady && !policyDisabled && (allowedActions.length > 0 || availableQueries.length > 0);
  const policyKey = effectivePolicy ? JSON.stringify([
    effectivePolicy.enabled, effectivePolicy.voiceEnabled, effectivePolicy.directCreateEnabled,
    effectivePolicy.batchCreateEnabled, [...effectivePolicy.allowedActionIds].sort(),
    effectivePolicy.queries.map(query => query.id ?? "").sort(),
  ]) : "default";

  useLayoutEffect(() => {
    const identityChanged = !isAccessError && !!previousIdentity.current && previousIdentity.current !== user?.email;
    const accessChanged = accessReady && previousAccessReady.current && previousSession.current !== session;
    if (identityChanged || accessChanged) {
      setOpen(false);
      clearMessages();
      setPendingDraft(null);
    } else if (!allowed && !policyDisabled) {
      setOpen(false);
      setPendingDraft(null);
    } else if (policyDisabled) {
      setPendingDraft(null);
    }
    if (accessReady) {
      previousSession.current = session;
      previousIdentity.current = user?.email;
      previousAccessReady.current = true;
    }

  }, [accessReady, allowed, policyDisabled, session, user?.email, isAccessError, setOpen, clearMessages, setPendingDraft]);

  return allowed ? <CopilotConversation key={session} allowedActions={allowedActions} menuRoutes={menuRoutes}
    queries={queries} hasPermission={hasPermission} hasGlobalPermission={hasGlobalPermission} /> : null;
}

function CopilotConversation({ allowedActions, menuRoutes, queries, hasPermission, hasGlobalPermission }: {
  queries: CopilotQueryOption[];
  effectivePolicy?: CopilotEffectivePolicy;
  allowedActions: readonly CopilotActionDefinition[];
  menuRoutes: ReadonlySet<string>;
  hasPermission: (code: string) => boolean;
  hasGlobalPermission: (code: string) => boolean;
  hasPermission: (code: string) => boolean;
  hasGlobalPermission: (code: string) => boolean;
}) {
  const {
    open, setOpen, messages, setMessages, clearMessages, setPendingDraft,
    sessions, activeSessionId, createSession, selectSession, deleteSession, registerSessionChangeHandler,
  } = useCopilot();
  const queryClient = useQueryClient();
  // The sheet unmounts on close. Keep the outcomes with the conversation for safe reopening.
  const [reviews, setReviews] = useState<Record<string, Review>>({});
  const [creating, setCreating] = useState(false);
  const creation = useRef<symbol | null>(null);
  const canNavigate = (route: string) => menuRoutes.has(route);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const recordingStopIntent = useRef<RecordingStopIntent>("plan");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const recordingStopIntent = useRef<RecordingStopIntent>("plan");
  const [starterActionId, setStarterActionId] = useState<string | null>(null);
  const starter = allowedActions.find(({ id }) => id === starterActionId);
  const [planning, setPlanning] = useState(false);
  const [recordingStart, setRecordingStart] = useState<symbol | null>(null);
  const [voiceDuration, setVoiceDuration] = useState(() => {
    const stored = Number(localStorage.getItem(VOICE_DURATION_KEY));
    return VOICE_DURATIONS.includes(stored as typeof VOICE_DURATIONS[number]) ? stored : 60;
  });
  const [voiceDuration, setVoiceDuration] = useState(() => {
    const stored = Number(localStorage.getItem(VOICE_DURATION_KEY));
    return VOICE_DURATIONS.includes(stored as typeof VOICE_DURATIONS[number]) ? stored : 60;
  });
  const request = useRef<symbol | null>(null);
  const requestAbort = useRef<AbortController | null>(null);
  const transcriptionAbort = useRef<AbortController | null>(null);
  const requestAbort = useRef<AbortController | null>(null);
  const transcriptionAbort = useRef<AbortController | null>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const recordRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const wasRecording = useRef(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const leavingForAction = useRef(false);

  useLayoutEffect(() => () => {
    request.current = null;
    creation.current = null;
  }, []);
  useLayoutEffect(() => () => {
    request.current = null;
    creation.current = null;
  }, []);

  useEffect(() => {
    if (conversationRef.current) {
      conversationRef.current.scrollTop = conversationRef.current.scrollHeight;
    }
  }, [open, messages, planning]);

  function planMetadata(message?: string): CopilotAudioPlanMetadata {
    const fromQueryExample = queries.some(query => query.example === message);
    const actionIds = fromQueryExample ? [] : allowedActions.map(({ id }) => id);
    if (!effectivePolicy || effectivePolicy.allowedActionIds.includes("QUERY_DATA")) actionIds.push("QUERY_DATA");
    return {
      currentRoute: pathname.slice(0, 300),
      allowedActionIds: actionIds,
      history: messages.filter(turn => turn.plan?.status !== "ANSWER").slice(-MAX_HISTORY_TURNS).map(({ role, content }) => ({
        role,
        content: content.slice(0, MAX_PROMPT_LENGTH),
      })),
    };
  }

  const cancelPlannerWork = useCallback(() => {
    requestAbort.current?.abort();
    requestAbort.current = null;
    transcriptionAbort.current?.abort();
    transcriptionAbort.current = null;
    request.current = null;
    setPlanning(false);
  }, []);

  async function requestPlan(run: (signal: AbortSignal) => Promise<CopilotPlanResponse>, message?: string) {
  const cancelPlannerWork = useCallback(() => {
    requestAbort.current?.abort();
    requestAbort.current = null;
    transcriptionAbort.current?.abort();
    transcriptionAbort.current = null;
    request.current = null;
    setPlanning(false);
  }, []);

  async function requestPlan(run: (signal: AbortSignal) => Promise<CopilotPlanResponse>, message?: string) {
    if (request.current) return;

    const id = Symbol();
    const controller = new AbortController();
    const controller = new AbortController();
    request.current = id;
    requestAbort.current = controller;
    requestAbort.current = controller;
    setPlanning(true);
    setStarterActionId(null);
    if (message) {
      const turn = newMessage("user", message);
      setMessages((previous) => [...previous, turn]);
    }

    try {
      const plan = await run(controller.signal);
      if (controller.signal.aborted || request.current !== id) return;
      const plan = await run(controller.signal);
      if (controller.signal.aborted || request.current !== id) return;
      const transcript = plan.transcript.trim();
      const queryError = plan.actionId === "QUERY_DATA" && plan.status === "ANSWER" && !plan.result;
      const notice = "Could not retrieve the requested data. Please try again.";
      const reply = queryError
        ? newMessage("assistant", notice, { ...plan, assistantMessage: notice })
        : newMessage("assistant", formatAssistantReply(plan, message ?? transcript), plan);
      if (queryError) setFreshQueryErrors(previous => new Set(previous).add(reply.id));
      const turns = !message && transcript ? [newMessage("user", transcript), reply] : [reply];
      setMessages((previous) => [...previous, ...turns]);
    } catch {
      if (request.current !== id) return;
      const reply = newMessage("assistant", "Copilot could not complete the request. Please try again.");
      setMessages((previous) => [...previous, reply]);
    } finally {
      if (request.current === id) {
        request.current = null;
        requestAbort.current = null;
        requestAbort.current = null;
        setPlanning(false);
      }
    }
  }

  const recorder = useAudioRecorder({
    maxDurationSeconds: voiceDuration,
    maxDurationSeconds: voiceDuration,
    onRecordingComplete: (audio) => {
      if (recordingStopIntent.current === "transcribe") {
        recordingStopIntent.current = "plan";
        const controller = new AbortController();
        transcriptionAbort.current = controller;
        void copilotApi.transcribeAudio(audio, controller.signal).then(({ transcript }) => {
          if (transcriptionAbort.current !== controller || controller.signal.aborted) return;
          setPrompt(transcript);
          composerRef.current?.focus();
        }).catch(() => {
          if (!controller.signal.aborted) setVoiceError("Copilot could not transcribe this recording. Please try again.");
        }).finally(() => {
          if (transcriptionAbort.current === controller) transcriptionAbort.current = null;
        });
        return;
      }
      if (recordingStopIntent.current === "transcribe") {
        recordingStopIntent.current = "plan";
        const controller = new AbortController();
        transcriptionAbort.current = controller;
        void copilotApi.transcribeAudio(audio, controller.signal).then(({ transcript }) => {
          if (transcriptionAbort.current !== controller || controller.signal.aborted) return;
          setPrompt(transcript);
          composerRef.current?.focus();
        }).catch(() => {
          if (!controller.signal.aborted) setVoiceError("Copilot could not transcribe this recording. Please try again.");
        }).finally(() => {
          if (transcriptionAbort.current === controller) transcriptionAbort.current = null;
        });
        return;
      }
      const metadata = planMetadata();
      void requestPlan(signal => copilotApi.planAudio(audio, metadata, signal));
      void requestPlan(signal => copilotApi.planAudio(audio, metadata, signal));
    },
  });
  const clearRecordingRef = useRef(recorder.clearRecording);
  clearRecordingRef.current = recorder.clearRecording;
  useEffect(() => registerSessionChangeHandler(() => {
    cancelPlannerWork();
    request.current = null;
    creation.current = null;
    setPlanning(false);
    setCreating(false);
    setPrompt("");
    setVoiceError(null);
    setStarterActionId(null);
    setReviews({});
    clearRecordingRef.current();
  }), [registerSessionChangeHandler, cancelPlannerWork]);
  useEffect(() => () => {
    requestAbort.current?.abort();
    transcriptionAbort.current?.abort();
    clearRecordingRef.current();
  }, []);
  const recording = recorder.status === "recording";
  const startingRecording = recordingStart !== null;
  const showingRecordingControls = recording || startingRecording;
  const enabled = effectivePolicy?.enabled ?? true;
  const voiceEnabled = enabled && (effectivePolicy?.voiceEnabled ?? true);
  const directCreateEnabled = enabled && (effectivePolicy?.directCreateEnabled ?? true);
  const batchCreateEnabled = enabled && (effectivePolicy?.batchCreateEnabled ?? true);
  const canSend = enabled && !planning && !showingRecordingControls && Boolean(prompt.trim());

  useEffect(() => {
    if (open && showingRecordingControls !== wasRecording.current) {
      const target = showingRecordingControls ? cancelRef.current
        : recordRef.current?.disabled ? composerRef.current : recordRef.current;
      target?.focus({ preventScroll: true });
    }
    wasRecording.current = showingRecordingControls;
  }, [open, showingRecordingControls]);

  function sendText() {
    if (!canSend) return;
    const message = prompt.trim();
    const metadata = planMetadata(message);
    setPrompt("");
    recorder.clearRecording();
    void requestPlan(signal => copilotApi.planText({ ...metadata, message }, signal), message);
    void requestPlan(signal => copilotApi.planText({ ...metadata, message }, signal), message);
  }

  async function startVoiceRecording() {
    setVoiceError(null);
    recordingStopIntent.current = "plan";
    const requestId = Symbol();
    setRecordingStart(requestId);
    try {
      await recorder.startRecording();
    } finally {
      setRecordingStart((current) => current === requestId ? null : current);
    }
  }

  function cancelRecording() {
    recordingStopIntent.current = "plan";
    recordingStopIntent.current = "plan";
    setRecordingStart(null);
    recorder.clearRecording();
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) cancelRecording();
    setOpen(nextOpen);
  }

  function clearChat() {
    creation.current = null;
    setCreating(false);
    setReviews({});
    setStarterActionId(null);
    cancelPlannerWork();
    cancelPlannerWork();
    setPrompt("");
    cancelRecording();
    clearMessages();
    composerRef.current?.focus();
  }

  function startNewChat() {
    createSession();
    setPrompt("");
    setExpanded(false);
    setSessionsOpen(false);
  }

  function switchChat(id: string) {
    selectSession(id);
    setPrompt("");
    setExpanded(false);
    setSessionsOpen(false);
  }

  function updateReview(id: string, index: number, status: ItemStatus) {
    setReviews(previous => ({ ...previous, [id]: { ...previous[id], [index]: status } }));
  }

  async function createItems(id: string, action: CopilotActionDefinition, items: CopilotPlanItem[], indices: number[]) {
    if (creation.current || !action.executeCreate || !hasPermission(action.requiredPermission)) return;
    const token = Symbol();
    creation.current = token;
    const isActive = () => creation.current === token && hasPermission(action.requiredPermission);
    setCreating(true);
    let refresh = false;
    try {
      for (const index of indices) {
        // A session change unmounts the conversation. Never start the next write in a new session.
        if (!isActive()) break;
        const item = items[index];
        if (item.missingFields.length || isReadOnly(reviews[id]?.[index])) continue;
        updateReview(id, index, "creating");
        try {
          await action.executeCreate(item.fields, { hasGlobalPermission, isActive });
          refresh = true;
          if (creation.current === token) updateReview(id, index, "created");
        } catch (error) {
          // The server may have committed before the connection was lost. Never retry blindly.
          const uncertain = isUnconfirmed(error);
          if (uncertain) refresh = true;
          if (creation.current === token) updateReview(id, index, uncertain ? "unconfirmed" : "failed");
        }
      }
    } finally {
      if (creation.current === token) {
        creation.current = null;
        setCreating(false);
      }
      // Refresh once per run. Refetch failures must never make successful writes retryable.
      if (refresh) {
        await Promise.allSettled((action.invalidateQueryKeys ?? []).map(queryKey =>
          queryClient.invalidateQueries({ queryKey })));
      }
    }
  }

  function confirmPlan(plan: CopilotPlanResponse) {
    const action = getActionForPlan(plan, allowedActions, canNavigate);
    if (!action || !plan.targetRoute || creation.current || !hasPermission(action.requiredPermission)) return;

    if (action.openMode !== "navigate") {
      setPendingDraft({
        id: crypto.randomUUID(),
        actionId: action.id,
        targetRoute: plan.targetRoute,
        openMode: action.openMode,
        fields: plan.fields,
        createdAt: Date.now(),
      });
    }
    // Give the destination and its forms the full viewport. The navbar can reopen the conversation.
    leavingForAction.current = true;
    handleOpenChange(false);
    navigate(plan.targetRoute);
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        id={COPILOT_DIALOG_ID}
        side="right"
        showCloseButton={false}
        className={`w-full gap-0 overflow-hidden p-0 sm:max-w-none motion-reduce:animate-none ${expanded ? "lg:w-[760px] max-w-[92vw]" : "lg:w-[420px]"}`}
        className={`w-full gap-0 overflow-hidden p-0 sm:max-w-none motion-reduce:animate-none ${expanded ? "lg:w-[760px] max-w-[92vw]" : "lg:w-[420px]"}`}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          leavingForAction.current = false;
          const active = document.activeElement;
          previousFocus.current = active instanceof HTMLElement && active !== document.body ? active : null;
          const target = window.innerWidth < 1024 ? titleRef.current : composerRef.current;
          target?.focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (leavingForAction.current && document.activeElement !== document.body) return;
          const previous = previousFocus.current;
          const target = previous?.isConnected ? previous : document.getElementById(COPILOT_TRIGGER_ID);
          target?.focus({ preventScroll: true });
        }}
      >
        <SheetHeader className="flex-row items-center justify-between gap-2 border-b px-4 py-2.5 sm:px-5">
          <SheetTitle ref={titleRef} tabIndex={-1} className="flex shrink-0 items-center gap-2 whitespace-nowrap outline-none">
            <Sparkles aria-hidden="true" className="size-4 shrink-0 text-primary" />
          <SheetTitle ref={titleRef} tabIndex={-1} className="flex shrink-0 items-center gap-2 whitespace-nowrap outline-none">
            <Sparkles aria-hidden="true" className="size-4 shrink-0 text-primary" />
            AI Copilot
          </SheetTitle>
          <SheetDescription className="sr-only">Ask for help preparing forms or finding a page.</SheetDescription>
          <div className="flex shrink-0 items-center gap-1">
            <Button type="button" variant="ghost" size="icon" className="size-9"
              title={expanded ? "Collapse" : "Expand"}
              aria-label={expanded ? "Collapse AI Copilot" : "Expand AI Copilot"}
              aria-pressed={expanded} onClick={() => setExpanded(value => !value)}>
              {expanded ? <Minimize2 aria-hidden="true" className="size-4" /> : <Maximize2 aria-hidden="true" className="size-4" />}
            </Button>
            <Button type="button" variant="ghost" size={expanded ? "sm" : "icon"} className={expanded ? "h-9 gap-1.5" : "size-9"}
              title="New chat" onClick={startNewChat}>
              <SquarePen aria-hidden="true" className="size-4" />
              <span className={expanded ? "inline" : "sr-only"}>New chat</span>
            </Button>
            <Button type="button" variant="ghost" size={expanded ? "sm" : "icon"} className={expanded ? "h-9 gap-1.5" : "size-9"}
              title="Sessions" aria-expanded={sessionsOpen} onClick={() => setSessionsOpen(value => !value)}>
              <History aria-hidden="true" className="size-4" />
              <span className={expanded ? "inline" : "sr-only"}>Sessions</span>
            </Button>
            <Button
              type="button" variant="ghost" size={expanded ? "sm" : "icon"}
              className={expanded ? "h-9 gap-1.5 text-muted-foreground" : "size-9 text-muted-foreground"}
              title="Clear chat"
              disabled={!messages.length && !prompt && !planning && !showingRecordingControls}
              onClick={clearChat}
            >
              <Trash2 aria-hidden="true" className="size-4" />
              <span className={expanded ? "inline" : "sr-only"}>Clear chat</span>
              <Trash2 aria-hidden="true" className="size-4" />
              <span className={expanded ? "inline" : "sr-only"}>Clear chat</span>
            </Button>
            <SheetClose asChild>
              <Button type="button" variant="ghost" size="icon" className="size-11 sm:size-9" aria-label="Close AI Copilot">
                <X aria-hidden="true" />
              </Button>
            </SheetClose>
          </div>
          {sessionsOpen && <div role="group" aria-label="Chat sessions" className="absolute right-14 top-14 z-50 max-h-64 w-72 overflow-y-auto rounded-md border bg-popover p-2 shadow-md">
            {sessions.map(session => <div key={session.id} className="flex items-center gap-1">
              <Button type="button" variant={session.id === activeSessionId ? "secondary" : "ghost"}
                className="min-w-0 flex-1 justify-start truncate" aria-current={session.id === activeSessionId ? "true" : undefined}
                onClick={() => switchChat(session.id)}>{session.title}</Button>
              <Button type="button" variant="ghost" size="icon" aria-label={`Delete session ${session.title}`}
                onClick={() => { deleteSession(session.id); setSessionsOpen(false); }}><X aria-hidden="true" /></Button>
            </div>)}
          </div>}
        </SheetHeader>

        <div ref={conversationRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {!enabled && <p role="status" className="text-sm text-muted-foreground">AI Copilot is currently disabled by your administrator.</p>}
          {enabled && messages.length === 0 && !planning && (
            <div className="space-y-3">
              {queries.length > 0 && (
                <div className="space-y-2 border-b pb-4">
                  <p className="text-sm font-medium">Tra cứu dữ liệu</p>
                  {queries.map(({ title, example }) => (
                    <Button type="button" key={title + example} variant="outline"
                      className="h-auto w-full justify-start px-3 py-2 text-left text-sm font-normal whitespace-normal"
                      onClick={() => {
                        setStarterActionId(null);
                        setPrompt(example);
                        composerRef.current?.focus();
                      }}>
                      {example}
                    </Button>
                  ))}
                </div>
              )}
              {allowedActions.length > 0 && <p className="text-sm text-muted-foreground">What would you like to do?</p>}
              <div className="flex flex-wrap gap-2">
                {allowedActions.map((action) => (
                  <Button
                    key={action.id} type="button" variant="outline" size="sm"
                    className="h-11 rounded-full sm:h-8"
                    onClick={() => {
                      setPrompt(action.starterPrompt);
                      setStarterActionId(action.id);
                      composerRef.current?.focus();
                    }}
                  >
                    {action.label}
                  </Button>
                ))}
              </div>
            </div>
          )}
          <div role="log" aria-label="Conversation" className="space-y-3">
            {enabled && messages.map(({ id, role, content, plan, review }) => {
              if (plan?.actionId === "QUERY_DATA" && plan.status === "ANSWER") {
                if (!plan.result && freshQueryErrors.has(id)) {
                  return <p key={id} className="text-sm text-muted-foreground">Could not retrieve the requested data. Please try again.</p>;
                }
                const source = plan.result?.queryId;
                if (!source || !queries.some(query => query.id === source)
                  || (effectivePolicy && !effectivePolicy.allowedActionIds.includes("QUERY_DATA"))) return null;
              }
              if (plan?.actionId && plan.actionId !== "QUERY_DATA" && effectivePolicy
                && !effectivePolicy.allowedActionIds.includes(plan.actionId)) return null;
              const action = plan ? getActionForPlan(plan, allowedActions, canNavigate) : undefined;
              const items = plan && action ? reviewItems(plan, action) : [];
              const clarification = plan?.status === "NEED_CLARIFICATION"
                ? allowedActions.find(({ id: actionId }) => actionId === plan.actionId)
                : undefined;
              return (
                <div key={id} className={role === "user" ? "ml-auto w-fit max-w-[90%]" : "space-y-2"}>
                  {plan?.result ? <CopilotResult result={plan.result} /> : <p className={role === "user"
                    ? "rounded-xl bg-primary px-3 py-2 text-sm whitespace-pre-wrap wrap-anywhere text-primary-foreground"
                    : "w-fit max-w-[95%] rounded-xl bg-muted px-3 py-2 text-sm whitespace-pre-wrap wrap-anywhere"}>
                    <span className="sr-only">{role === "user" ? "You. " : "Copilot. "}</span>
                    {content}
                  </p>}
                  {clarification && <RequiredFieldHint labels={clarification.requiredFieldLabels} />}
                  {plan && action && (
                    <ActionConfirmation
                      action={action} items={items} review={reviews[id] ?? {}} busy={creating}
                      hasBatchWarning={items.length > 1 && plan.warnings.length > items[0].warnings.length}
                      omittedItemCount={plan.omittedItemCount ?? 0}
                      onConfirm={item => confirmPlan({ ...plan, fields: item.fields })}
                      onSelect={(index, checked) => updateReview(id, index, checked ? "selected" : "excluded")}
                      onCreate={indices => void createItems(id, action, items, indices)}
                    />
                  )}
                </div>
              );
            })}
            {planning && <p className="text-sm text-muted-foreground">Preparing a response…</p>}
          </div>
        </div>

        <form
          className="space-y-2 border-t bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5"
          onSubmit={(event) => { event.preventDefault(); sendText(); }}
        >
          <RequiredFieldHint labels={starter?.requiredFieldLabels} />
          <Textarea
            ref={composerRef}
            aria-label="Message"
            placeholder="Ask Copilot…"
            value={prompt}
            disabled={!enabled}
            maxLength={MAX_PROMPT_LENGTH}
            className="max-h-32 min-h-16 resize-none"
            onChange={(event) => {
              const value = event.target.value;
              setPrompt(value);
              if (!value.trim()) setStarterActionId(null);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
              event.preventDefault();
              sendText();
            }}
          />
          {(recorder.error || voiceError) && <p role="alert" className="text-sm text-destructive">{recorder.error?.message ?? voiceError}</p>}
          {!recorder.isSupported && <p className="text-xs text-muted-foreground">Voice recording is unavailable in this browser.</p>}
          {!showingRecordingControls && <label className="flex items-center gap-2 text-xs text-muted-foreground">Auto-stop
            <select aria-label="Recording auto-stop duration" className="rounded border bg-background px-2 py-1 text-foreground"
              value={voiceDuration} onChange={event => { const seconds = Number(event.target.value); setVoiceDuration(seconds); localStorage.setItem(VOICE_DURATION_KEY, String(seconds)); }}>
              {VOICE_DURATIONS.map(seconds => <option key={seconds} value={seconds}>{seconds}s</option>)}
            </select>
          </label>}
          {showingRecordingControls && <div role="status" aria-label="Voice recording active" className="flex items-center gap-2 rounded-full border bg-muted/50 p-2">
            <span className="sr-only">{recording ? "Recording voice…" : "Connecting microphone…"}</span>
            <Button ref={cancelRef} type="button" variant="ghost" size="icon" className="size-10 shrink-0 rounded-full" aria-label="Cancel" onClick={cancelRecording}><X aria-hidden="true" /></Button>
            <div className="flex min-w-0 flex-1 items-center justify-center gap-3">
              <span className="voice-overlay-bars flex h-6 items-center gap-1" aria-hidden="true">{RECORDING_BAR_STYLES.map(style => <span key={style} className={`w-1 rounded bg-red-500 animate-bounce motion-reduce:animate-none ${style}`} />)}</span>
              <span role="timer" aria-label="Recording time" className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">{formatRecordingTime(recorder.elapsedSeconds)} / {formatRecordingTime(recorder.maxDurationSeconds)}</span>
              <progress aria-label="Recording progress" className="w-16 sm:w-24" value={recorder.elapsedSeconds} max={recorder.maxDurationSeconds} />
            </div>
            {recording && <Button type="button" variant="outline" size="icon" className="size-10 shrink-0 rounded-full" aria-label="Stop and transcribe" onClick={() => { recordingStopIntent.current = "transcribe"; recorder.stopRecording(); }}><Square aria-hidden="true" /></Button>}
            {recording && <Button type="button" size="icon" className="size-10 shrink-0 rounded-full bg-blue-600 text-white hover:bg-blue-700" aria-label="Send recording now" onClick={() => { recordingStopIntent.current = "plan"; recorder.stopRecording(); }}><Send aria-hidden="true" /></Button>}
          </div>}
            {recording && <Button type="button" variant="outline" size="icon" className="size-10 shrink-0 rounded-full" aria-label="Stop and transcribe" onClick={() => { recordingStopIntent.current = "transcribe"; recorder.stopRecording(); }}><Square aria-hidden="true" /></Button>}
            {recording && <Button type="button" size="icon" className="size-10 shrink-0 rounded-full bg-blue-600 text-white hover:bg-blue-700" aria-label="Send recording now" onClick={() => { recordingStopIntent.current = "plan"; recorder.stopRecording(); }}><Send aria-hidden="true" /></Button>}
          </div>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {voiceEnabled && !showingRecordingControls && (
              <Button
                ref={recordRef}
                type="button" variant="outline" size="sm" className="h-11 sm:h-9"
                disabled={!recorder.isSupported || planning}
                onClick={() => void startVoiceRecording()}
              >
                <Mic aria-hidden="true" />
                Record voice
              </Button>
            )}
            <Button type="submit" size="sm" className="ml-auto h-11 sm:h-9" disabled={!canSend}>
              <Send aria-hidden="true" />
              Send
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
