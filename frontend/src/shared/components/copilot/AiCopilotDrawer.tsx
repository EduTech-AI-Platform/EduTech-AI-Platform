import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Mic, Send, Sparkles, Square, X } from "lucide-react";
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
  CopilotActionDefinition, CopilotAudioPlanMetadata, CopilotMessage, CopilotPlanResponse, CopilotQueryOption,
} from "./copilot.types";

const MAX_PROMPT_LENGTH = 2000;
const MAX_HISTORY_TURNS = 6;
const RECORDING_BAR_STYLES = [
  "h-1.5 [animation-delay:-300ms]",
  "h-3 [animation-delay:-100ms]",
  "h-2.5 [animation-delay:-200ms]",
  "h-2",
];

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

function ActionConfirmation({
  plan,
  action,
  onConfirm,
}: {
  plan: CopilotPlanResponse;
  action: CopilotActionDefinition;
  onConfirm: () => void;
}) {
  const fields = Object.entries(plan.fields).filter(([name]) => name !== "targetRoute");
  return (
    <section aria-label="Action Confirmation" className="space-y-3 rounded-lg border bg-card p-3">
      <Badge variant="secondary">{action.label}</Badge>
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
      {plan.missingFields.length > 0 && (
        <p className="text-sm text-muted-foreground wrap-anywhere">
          Still needed in form: {plan.missingFields.map((key) => getFieldLabel(action, key)).join(", ")}
        </p>
      )}
      {plan.warnings.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Some unverified details were skipped — please review in the form.
        </p>
      )}
      <div className="flex justify-center pt-1">
        <Button type="button" size="sm" className="h-10" onClick={onConfirm}>
          {action.openMode === "navigate" ? "Go to page" : "Open & Prefill Form"}
        </Button>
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
  const { hasPermission, user, access, isAccessError } = usePermissions();
  const { setOpen, clearMessages, setPendingDraft } = useCopilot();
  const scopes = access?.permissionScopes ?? {};
  const menuRoutes = new Set(access?.menuGroups?.flatMap(group => group.modules
    .filter(item => !item.requiredPermissionCode || hasPermission(item.requiredPermissionCode))
    .map(item => item.url)));
  // Refreshes can reorder permission lists and menus without changing what the user can do.
  const session = JSON.stringify([
    user?.email,
    (access?.roleAssignments ?? []).map(role => JSON.stringify([role.roleCode, role.scopeType, role.departmentId])).sort(),
    [...(access?.permissionCodes ?? [])].sort(),
    [...(access?.globalPermissionCodes ?? [])].sort(),
    [...(access?.globalOnlyPermissionCodes ?? [])].sort(),
    Object.keys(scopes).sort().map(code => {
      const { global, departmentIds } = scopes[code];
      return [code, global, [...departmentIds].sort((a, b) => a - b)];
    }),
    [...menuRoutes].sort(),
    isAccessError,
  ]);
  const previousSession = useRef(session);
  const allowedActions = getAllowedCopilotActions(hasPermission);
  const allowed = !isAccessError && (allowedActions.length > 0 || queries.length > 0);

  useLayoutEffect(() => {
    if (!allowed || previousSession.current !== session) {
      setOpen(false);
      clearMessages();
      setPendingDraft(null);
    }
    previousSession.current = session;
  }, [allowed, session, setOpen, clearMessages, setPendingDraft]);

  return allowed ? <CopilotConversation key={session} allowedActions={allowedActions} menuRoutes={menuRoutes}
    queries={queries} /> : null;
}

function CopilotConversation({ allowedActions, menuRoutes, queries }: {
  queries: CopilotQueryOption[];
  allowedActions: readonly CopilotActionDefinition[];
  menuRoutes: ReadonlySet<string>;
}) {
  const { open, setOpen, messages, setMessages, clearMessages, setPendingDraft } = useCopilot();
  const canNavigate = (route: string) => menuRoutes.has(route);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState("");
  const [starterActionId, setStarterActionId] = useState<string | null>(null);
  const starter = allowedActions.find(({ id }) => id === starterActionId);
  const [planning, setPlanning] = useState(false);
  const [recordingStart, setRecordingStart] = useState<symbol | null>(null);
  const request = useRef<symbol | null>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const recordRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const wasRecording = useRef(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const leavingForAction = useRef(false);

  useLayoutEffect(() => () => { request.current = null; }, []);

  useEffect(() => {
    if (conversationRef.current) {
      conversationRef.current.scrollTop = conversationRef.current.scrollHeight;
    }
  }, [open, messages, planning]);

  function planMetadata(message?: string): CopilotAudioPlanMetadata {
    const fromQueryExample = queries.some(query => query.example === message);
    const actionIds = fromQueryExample ? [] : allowedActions.map(({ id }) => id);
    actionIds.push("QUERY_DATA");
    return {
      currentRoute: pathname.slice(0, 300),
      allowedActionIds: actionIds,
      history: messages.filter(turn => turn.plan?.status !== "ANSWER").slice(-MAX_HISTORY_TURNS).map(({ role, content }) => ({
        role,
        content: content.slice(0, MAX_PROMPT_LENGTH),
      })),
    };
  }

  async function requestPlan(run: () => Promise<CopilotPlanResponse>, message?: string) {
    if (request.current) return;

    const id = Symbol();
    request.current = id;
    setPlanning(true);
    setStarterActionId(null);
    if (message) {
      const turn = newMessage("user", message);
      setMessages((previous) => [...previous, turn]);
    }

    try {
      const plan = await run();
      if (request.current !== id) return;
      const transcript = plan.transcript.trim();
      const reply = newMessage("assistant", formatAssistantReply(plan, message ?? transcript), plan);
      const turns = !message && transcript ? [newMessage("user", transcript), reply] : [reply];
      setMessages((previous) => [...previous, ...turns]);
    } catch {
      if (request.current !== id) return;
      const reply = newMessage("assistant", "Copilot could not complete the request. Please try again.");
      setMessages((previous) => [...previous, reply]);
    } finally {
      if (request.current === id) {
        request.current = null;
        setPlanning(false);
      }
    }
  }

  const recorder = useAudioRecorder({
    onRecordingComplete: (audio) => {
      const metadata = planMetadata();
      void requestPlan(() => copilotApi.planAudio(audio, metadata));
    },
  });
  const recording = recorder.status === "recording";
  const startingRecording = recordingStart !== null;
  const showingRecordingControls = recording || startingRecording;
  const canSend = !planning && !showingRecordingControls && Boolean(prompt.trim());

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
    void requestPlan(() => copilotApi.planText({ ...metadata, message }), message);
  }

  async function startVoiceRecording() {
    const requestId = Symbol();
    setRecordingStart(requestId);
    try {
      await recorder.startRecording();
    } finally {
      setRecordingStart((current) => current === requestId ? null : current);
    }
  }

  function cancelRecording() {
    setRecordingStart(null);
    recorder.clearRecording();
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) cancelRecording();
    setOpen(nextOpen);
  }

  function clearChat() {
    setStarterActionId(null);
    request.current = null;
    setPlanning(false);
    setPrompt("");
    cancelRecording();
    clearMessages();
    composerRef.current?.focus();
  }

  function confirmPlan(plan: CopilotPlanResponse) {
    const action = getActionForPlan(plan, allowedActions, canNavigate);
    if (!action || !plan.targetRoute) return;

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
        className="w-full gap-0 overflow-hidden p-0 sm:max-w-none lg:w-[420px] motion-reduce:animate-none"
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
          <SheetTitle ref={titleRef} tabIndex={-1} className="flex items-center gap-2 outline-none">
            <Sparkles aria-hidden="true" className="size-4 text-primary" />
            AI Copilot
          </SheetTitle>
          <SheetDescription className="sr-only">Ask for help preparing forms or finding a page.</SheetDescription>
          <div className="flex items-center gap-1">
            <Button
              type="button" variant="ghost" size="sm" className="h-11 text-muted-foreground sm:h-9"
              disabled={!messages.length && !prompt && !planning && !showingRecordingControls}
              onClick={clearChat}
            >
              Clear chat
            </Button>
            <SheetClose asChild>
              <Button type="button" variant="ghost" size="icon" className="size-11 sm:size-9" aria-label="Close AI Copilot">
                <X aria-hidden="true" />
              </Button>
            </SheetClose>
          </div>
        </SheetHeader>

        <div ref={conversationRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {messages.length === 0 && !planning && (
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
            {messages.map(({ id, role, content, plan }) => {
              const action = plan ? getActionForPlan(plan, allowedActions, canNavigate) : undefined;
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
                  {plan && action && <ActionConfirmation plan={plan} action={action} onConfirm={() => confirmPlan(plan)} />}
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
          {recorder.error && <p role="alert" className="text-sm text-destructive">{recorder.error.message}</p>}
          {!recorder.isSupported && <p className="text-xs text-muted-foreground">Voice recording is unavailable in this browser.</p>}
          {showingRecordingControls && (
            <div className="rounded-lg border bg-muted/40 px-3 py-2">
              {recording ? (
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <div role="status" aria-label="Voice recording active" className="flex items-center gap-2 text-sm font-medium">
                    <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-red-500 animate-pulse motion-reduce:animate-none" />
                    <span aria-hidden="true" className="flex h-4 items-center gap-0.5">
                      {RECORDING_BAR_STYLES.map((style) => (
                        <span key={style} className={`w-0.5 rounded-full bg-red-500 animate-bounce motion-reduce:animate-none ${style}`} />
                      ))}
                    </span>
                    Recording voice…
                  </div>
                  <span role="timer" aria-label="Recording time" className="text-xs text-muted-foreground tabular-nums">
                    {formatRecordingTime(recorder.elapsedSeconds)} / {formatRecordingTime(recorder.maxDurationSeconds)}
                  </span>
                </div>
              ) : (
                <p role="status" className="text-sm text-muted-foreground">Connecting microphone…</p>
              )}
              <div className="mt-2 flex flex-wrap justify-end gap-2">
                <Button ref={cancelRef} type="button" variant="outline" size="sm" className="h-11 sm:h-9" onClick={cancelRecording}>
                  <X aria-hidden="true" />
                  Cancel
                </Button>
                {recording && (
                  <Button type="button" size="sm" className="h-11 sm:h-9" onClick={recorder.stopRecording}>
                    <Square aria-hidden="true" />
                    Stop & send
                  </Button>
                )}
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!showingRecordingControls && (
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
