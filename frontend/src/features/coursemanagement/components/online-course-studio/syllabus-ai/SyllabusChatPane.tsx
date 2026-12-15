import { KnowledgeDocumentPicker } from "@/features/coursemanagement/components/online-course-studio/KnowledgeDocumentPicker";
import {
  normalizeCitation,
  type KnowledgeCitation,
} from "@/features/coursemanagement/types/knowledge-base.types";
import type { SyllabusChatMessage } from "@/features/coursemanagement/types/online-course-syllabus-ai.types";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/lib/utils";
import {
  AlertTriangle,
  BookOpen,
  Bot,
  CheckCircle2,
  Loader2,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  User,
  WifiOff,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface SyllabusChatPaneProps {
  messages: SyllabusChatMessage[];
  warnings: string[];
  isGenerating: boolean;
  hasDraft: boolean;
  isExistingCourse: boolean;
  aiConfigured?: boolean;
  prompt?: string;
  onPromptChange?: (value: string) => void;
  isOnline?: boolean;
  failedPrompt?: string | null;
  lastError?: string | null;
  hasSavedSession?: boolean;
  onSendPrompt: (prompt: string) => void;
  onRetryFailedPrompt?: () => void;
  onCancel: () => void;
  onClearSession?: () => void;
  onOpenSettings?: () => void;
  courseId?: string;
  selectedDocumentIds?: string[];
  onSelectedDocumentIdsChange?: (ids: string[]) => void;
  citations?: KnowledgeCitation[];
}

const STARTER_PROMPTS_NEW = [
  "Design a 5-module Spring Boot Microservices course for intermediate Java engineers",
  "Create a beginner-friendly React & TypeScript fundamentals syllabus with practical projects",
  "Build a DevOps CI/CD & Kubernetes foundations curriculum in 4 modules",
];

const STARTER_PROMPTS_EXISTING = [
  "Generate 3 progressive modules covering core concepts, hands-on practice, and mastery",
  "Add 2 advanced hands-on lab modules focused on real-world scenarios",
  "Draft an introductory onboarding module tailored to beginners",
];

const REFINEMENT_PROMPTS = [
  "Vary lesson formats across modules to fit each topic better",
  "Split Module 2 into two focused modules",
  "Keep total lessons concise and make summaries clearer",
];

export function SyllabusChatPane({
  messages,
  warnings,
  isGenerating,
  hasDraft,
  isExistingCourse,
  aiConfigured,
  prompt: controlledPrompt,
  onPromptChange,
  isOnline = true,
  failedPrompt,
  lastError,
  hasSavedSession = false,
  onSendPrompt,
  onRetryFailedPrompt,
  onCancel,
  onClearSession,
  onOpenSettings,
  courseId,
  selectedDocumentIds = [],
  onSelectedDocumentIdsChange,
  citations = [],
}: SyllabusChatPaneProps) {
  const [uncontrolledPrompt, setUncontrolledPrompt] = useState("");
  const [hasProcessingDocs, setHasProcessingDocs] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const isControlled = controlledPrompt !== undefined;
  const prompt = isControlled ? controlledPrompt : uncontrolledPrompt;
  const setPrompt = (value: string) => {
    if (isControlled) {
      onPromptChange?.(value);
    } else {
      setUncontrolledPrompt(value);
    }
  };

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages.length, isGenerating]);

  const handleSubmit = (event?: React.FormEvent) => {
    event?.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || isGenerating || hasProcessingDocs) return;
    if (!isControlled) {
      setUncontrolledPrompt("");
    }
    onSendPrompt(trimmed);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSubmit();
    }
  };

  const promptChips = hasDraft
    ? REFINEMENT_PROMPTS
    : isExistingCourse
      ? STARTER_PROMPTS_EXISTING
      : STARTER_PROMPTS_NEW;

  return (
    <div className="flex h-full min-h-[520px] flex-col rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">
              AI Syllabus Assistant
            </h2>
            <p className="text-xs text-slate-500">
              {hasDraft
                ? "Refine modules, lesson types, or pacing across turns"
                : "Describe your target course, audience, and learning goals"}
            </p>
          </div>
        </div>
        {hasSavedSession ? (
          <div className="flex shrink-0 items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700"
              title="Conversation and draft are auto-saved in this browser"
            >
              <CheckCircle2 className="h-3 w-3" />
              Auto-saved
            </span>
            {onClearSession ? (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={isGenerating}
                onClick={onClearSession}
                title="Clear saved conversation and draft"
                className="h-6 px-1.5 text-[11px] text-slate-500 hover:text-rose-600"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {!isOnline ? (
        <div
          role="status"
          className="border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900 flex items-center gap-2"
        >
          <WifiOff className="h-4 w-4 shrink-0 text-rose-600" />
          <span>
            You are offline. Your conversation, prompt, and draft are saved locally — retry once reconnected.
          </span>
        </div>
      ) : null}

      {lastError && failedPrompt ? (
        <div
          role="alert"
          className="border-b border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-950 flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <p className="font-medium text-amber-900">
              Last request did not complete (prompt preserved)
            </p>
            <p className="truncate text-amber-800">{lastError}</p>
          </div>
          {onRetryFailedPrompt ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={isGenerating || !isOnline}
              onClick={onRetryFailedPrompt}
              className="shrink-0 border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </Button>
          ) : null}
        </div>
      ) : null}

      {aiConfigured === false ? (
        <div className="border-b border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-900 flex items-center justify-between gap-2">
          <span>
            Gemini API key is not configured. Ask an administrator to configure AI Settings.
          </span>
          {onOpenSettings ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={onOpenSettings}
            >
              AI Settings
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="space-y-4 py-4">
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center">
              <Bot className="mx-auto h-8 w-8 text-blue-700" />
              <p className="mt-2 text-sm font-medium text-slate-900">
                {isExistingCourse
                  ? "Generate new modules for this course"
                  : "Start designing a new course syllabus"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Pick a starter prompt below or write your own curriculum brief.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Starter Prompts
              </p>
              <div className="flex flex-col gap-2">
                {promptChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => onSendPrompt(chip)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-900 disabled:opacity-50"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, index) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={`${msg.role}-${index}`}
                  className={cn(
                    "flex items-start gap-2.5",
                    isUser ? "flex-row-reverse" : "flex-row",
                  )}
                >
                  <div
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs",
                      isUser
                        ? "border-blue-700 bg-blue-700 text-white"
                        : "border-slate-200 bg-slate-100 text-slate-700",
                    )}
                  >
                    {isUser ? (
                      <User className="h-3.5 w-3.5" />
                    ) : (
                      <Bot className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <div
                    className={cn(
                      "max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap",
                      isUser
                        ? "bg-blue-700 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-800",
                    )}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })}

            {isGenerating ? (
              <div className="flex items-start gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-700">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" />
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                  Generating structured syllabus...
                </div>
              </div>
            ) : null}

            {warnings.length > 0 ? (
              <Alert className="border-amber-200 bg-amber-50/70 text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-700" />
                <AlertTitle className="text-xs font-semibold">
                  Normalization Notes
                </AlertTitle>
                <AlertDescription className="text-xs text-amber-800">
                  <ul className="list-disc pl-4 space-y-0.5">
                    {warnings.map((warning, idx) => (
                      <li key={idx}>{warning}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            ) : null}

            {citations.length > 0 ? (
              <details className="rounded-lg border border-blue-200 bg-blue-50/50 px-3 py-2 text-xs text-slate-700">
                <summary className="flex cursor-pointer items-center gap-1.5 font-medium text-blue-900">
                  <BookOpen className="h-3.5 w-3.5 text-blue-700" />
                  Knowledge Base Sources ({citations.length})
                </summary>
                <ul className="mt-2 space-y-1.5 border-t border-blue-100 pt-2">
                  {citations.map((raw, idx) => {
                    const c = normalizeCitation(raw);
                    const pageLabel =
                      c.pageStart != null
                        ? c.pageEnd && c.pageEnd !== c.pageStart
                          ? `p.${c.pageStart}-${c.pageEnd}`
                          : `p.${c.pageStart}`
                        : null;
                    return (
                      <li
                        key={`${c.documentId}-${c.sectionId ?? idx}`}
                        className="rounded border border-blue-100 bg-white px-2.5 py-1.5"
                      >
                        <div className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                          <span>{c.filename}</span>
                          {c.sectionPath ? (
                            <span className="text-slate-500">
                              • {c.sectionPath}
                            </span>
                          ) : null}
                          {pageLabel ? (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                              {pageLabel}
                            </span>
                          ) : null}
                        </div>
                        {c.snippet ? (
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                            {c.snippet}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </details>
            ) : null}
          </>
        )}
        <div ref={scrollEndRef} />
      </div>

      {hasDraft && messages.length > 0 ? (
        <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-2">
          <div className="flex flex-wrap gap-1.5">
            {REFINEMENT_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isGenerating}
                onClick={() => onSendPrompt(chip)}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600 transition hover:border-blue-300 hover:text-blue-700 disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-200 p-3 space-y-2"
      >
        {onSelectedDocumentIdsChange ? (
          <KnowledgeDocumentPicker
            variant="compact"
            courseId={courseId}
            selectedDocumentIds={selectedDocumentIds}
            onChange={onSelectedDocumentIdsChange}
            disabled={isGenerating}
            onProcessingChange={setHasProcessingDocs}
          />
        ) : null}
        <Textarea
          aria-label="Syllabus prompt"
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            hasDraft
              ? "Ask AI to refine the current syllabus (Enter to send, Shift+Enter for new line)..."
              : "Describe topic, target level, module count, and key outcomes..."
          }
          disabled={isGenerating}
          className="resize-none text-sm"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-400">
            Enter to send • Shift+Enter for newline
          </span>
          <div className="flex items-center gap-2">
            {isGenerating ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onCancel}
              >
                <Square className="h-3.5 w-3.5" />
                Cancel
              </Button>
            ) : null}
            <Button
              type="submit"
              size="sm"
              disabled={isGenerating || hasProcessingDocs || !prompt.trim()}
              className="bg-blue-700 text-white hover:bg-blue-800"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  {hasDraft ? "Refine" : "Generate"}
                </>
              )}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
