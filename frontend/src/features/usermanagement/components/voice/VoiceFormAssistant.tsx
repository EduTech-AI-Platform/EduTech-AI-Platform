import { useEffect, useRef, useState } from "react";
import { useIsMobile } from "@/shared/hooks/useMobile";
import { useSpeechToText } from "@/shared/hooks/useSpeechToText";
import { userApi } from "@/features/usermanagement/api/user.api";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import type { UserType } from "@/features/usermanagement/types";
import type { UserVoiceFieldName } from "./user-voice-fields";
import { useVoiceFormSession } from "./useVoiceFormSession";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Textarea } from "@/shared/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/components/ui/sheet";
import { Mic, MicOff, X } from "lucide-react";
import type { VoiceLang } from "@/shared/hooks/useSpeechToText";

export interface VoiceFormAssistantProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  userType: UserType;
  canEditSubtypeProfile?: boolean;
  currentValues: Partial<Record<UserVoiceFieldName, string>>;
  onActiveFieldChange?: (fieldName: UserVoiceFieldName | null) => void;
  onApply: (changes: Partial<Record<UserVoiceFieldName, string>>) => void;
}

export function VoiceFormAssistant({
  open,
  onOpenChange,
  mode,
  userType,
  canEditSubtypeProfile,
  currentValues,
  onActiveFieldChange,
  onApply,
}: VoiceFormAssistantProps) {
  const isMobile = useIsMobile();
  const session = useVoiceFormSession({
    mode,
    userType,
    canEditSubtypeProfile,
    currentValues,
    onApply,
  });
  const [assistantTab, setAssistantTab] = useState<"guided" | "summary">("guided");
  const [summaryTranscript, setSummaryTranscript] = useState("");
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [isExtractingSummary, setIsExtractingSummary] = useState(false);
  const summaryRequestIdRef = useRef(0);
  const speechLangRef = useRef<VoiceLang>("vi-VN");
  const speech = useSpeechToText({
    initialLang: "vi-VN",
    continuous: true,
    interimResults: true,
    onFinalChunk: (chunk) => {
      if (assistantTab === "summary") {
        const text = chunk.trim();
        if (text) setSummaryTranscript((previous) => [previous, text].filter(Boolean).join(" ").slice(0, 5000));
        return;
      }
      session.notifySpeechActivity();
      session.ingestFinalSpeech(chunk, speechLangRef.current);
    },
  });
  const activeFieldName = open && session.phase === "active" ? session.activeField?.name ?? null : null;
  const stopListening = speech.stop;
  const notifyActivityRef = useRef(session.notifySpeechActivity);

  useEffect(() => {
    if (!open) {
      stopListening();
      summaryRequestIdRef.current += 1;
      onActiveFieldChange?.(null);
    }
  }, [open, stopListening, onActiveFieldChange]);

  useEffect(() => {
    if (session.phase === "review") stopListening();
  }, [session.phase, stopListening]);

  useEffect(() => {
    onActiveFieldChange?.(activeFieldName);
  }, [activeFieldName, onActiveFieldChange]);

  useEffect(() => {
    notifyActivityRef.current = session.notifySpeechActivity;
  }, [session.notifySpeechActivity]);
  useEffect(() => {
    if (speech.interimTranscript) notifyActivityRef.current();
  }, [speech.interimTranscript]);

  function closeAssistant() {
    speech.stop();
    session.close();
    summaryRequestIdRef.current += 1;
    setIsExtractingSummary(false);
    setAssistantTab("guided");
    setSummaryTranscript("");
    setSummaryError(null);
    onActiveFieldChange?.(null);
    onOpenChange(false);
  }

  function finishEarly() {
    speech.stop();
    session.finishEarly();
  }

  function applyChanges() {
    speech.stop();
    session.applyChanges();
    onActiveFieldChange?.(null);
    onOpenChange(false);
  }

  async function extractSummary() {
    const transcript = summaryTranscript.trim();
    if (!transcript || isExtractingSummary) return;
    speech.stop();
    const requestId = ++summaryRequestIdRef.current;
    setIsExtractingSummary(true);
    setSummaryError(null);
    try {
      const response = await userApi.extractVoiceSummary({
        transcript,
        mode,
        userType,
        allowedFields: session.availableFields.map((field) => field.name),
      });
      if (requestId !== summaryRequestIdRef.current) return;
      const count = session.stageSuggestions(response.suggestions, transcript);
      if (count === 0) setSummaryError("No valid fields with spoken evidence were found. Edit the summary and try again.");
    } catch (error) {
      if (requestId !== summaryRequestIdRef.current) return;
      setSummaryError(getApiErrorMessage(error, "Could not extract fields from this summary."));
    } finally {
      if (requestId === summaryRequestIdRef.current) setIsExtractingSummary(false);
    }
  }

  const setupView = (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Profile type</span>
        <Badge variant="outline">{userType}</Badge>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium">Choose fields to dictate</p>
        {mode === "edit" ? (
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => session.setSelectedFieldNames(session.availableFields.map((field) => field.name))}>Select all</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => session.setSelectedFieldNames([])}>Clear</Button>
          </div>
        ) : null}
        <div className="max-h-56 space-y-2 overflow-y-auto rounded-md border p-3">
          {session.availableFields.map((field) => (
            <label key={field.name} className="flex cursor-pointer items-start gap-3 text-sm">
              <Checkbox
                aria-label={field.label}
                checked={session.selectedFieldNames.includes(field.name)}
                onCheckedChange={() => session.toggleFieldSelection(field.name)}
              />
              <span>
                <span className="block font-medium">{field.label}{field.required ? " *" : ""}</span>
                <span className="block text-xs text-muted-foreground">{field.prompt}</span>
              </span>
            </label>
          ))}
        </div>
      </div>
      {!speech.isSupported ? (
        <p role="status" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          Voice input is not supported by this browser. You can continue entering values with the keyboard.
        </p>
      ) : null}
      <Button
        type="button"
        className="w-full"
        disabled={!speech.isSupported || session.selectedFieldNames.length === 0}
        onClick={() => session.startSession()}
      >
        Start voice session
      </Button>
    </div>
  );

  const summaryView = (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Click Extract to send this transcript to AI. Only fields supported by exact transcript evidence will be suggested; review everything before applying.
      </p>
      <div className="rounded-md border p-3">
        <p className="mb-2 text-xs font-medium text-muted-foreground">Available fields for {userType}</p>
        <p className="text-sm">{session.availableFields.map((field) => field.label).join(" · ")}</p>
      </div>
      <label className="block space-y-1.5 text-sm font-medium">
        Summary transcript
        <Textarea
          aria-label="Summary transcript"
          rows={8}
          maxLength={5000}
          value={summaryTranscript}
          onChange={(event) => { setSummaryTranscript(event.target.value); setSummaryError(null); }}
          placeholder="Speak or type a complete summary, for example: New instructor Mai Nguyen teaches Java and has five years of experience."
        />
        <span className="block text-right text-xs font-normal text-muted-foreground">{summaryTranscript.length}/5000</span>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={speech.status === "listening" ? "secondary" : "outline"}
          disabled={!speech.isSupported || isExtractingSummary}
          onClick={() => speech.status === "listening" ? speech.stop() : speech.start()}
        >
          {speech.status === "listening" ? <MicOff aria-hidden="true" /> : <Mic aria-hidden="true" />}
          {speech.status === "listening" ? "Stop dictation" : "Start dictation"}
        </Button>
        <Button type="button" disabled={!summaryTranscript.trim() || isExtractingSummary} onClick={() => void extractSummary()}>
          {isExtractingSummary ? "Extracting…" : "Extract fields & review"}
        </Button>
      </div>
      {speech.interimTranscript ? <p aria-live="polite" className="rounded-md bg-muted/60 px-3 py-2 text-sm">Recognizing: {speech.interimTranscript}</p> : null}
      {speech.error ? <p role="alert" className="text-sm text-destructive">{speech.error.message}</p> : null}
      {summaryError ? <p role="alert" className="text-sm text-destructive">{summaryError}</p> : null}
    </div>
  );

  const activeView = session.activeField ? (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold">Step {session.activeStepIndex + 1}/{session.totalSteps} · {session.activeField.label}</p>
        <p className="mt-1 text-sm text-muted-foreground">{session.activeField.prompt}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={speech.status === "listening" ? "default" : "outline"}>
          {speech.status === "listening" ? "Listening…" : speech.error ? "Error" : "Paused"}
        </Badge>
        <Button
          type="button"
          variant={speech.status === "listening" ? "secondary" : "outline"}
          size="sm"
          aria-label={speech.status === "listening" ? "Stop dictation" : "Start dictation"}
          aria-pressed={speech.status === "listening"}
          disabled={!speech.isSupported}
          onClick={() => speech.status === "listening" ? speech.stop() : speech.start()}
        >
          {speech.status === "listening" ? <MicOff aria-hidden="true" /> : <Mic aria-hidden="true" />}
          {speech.status === "listening" ? "Stop dictation" : "Start dictation"}
        </Button>
        <label className="ml-auto flex items-center gap-2 text-xs">
          <span>Voice commands</span>
          <Checkbox
            aria-label="Enable voice commands"
            checked={session.voiceCommandsEnabled}
            onCheckedChange={(checked) => session.setVoiceCommandsEnabled(checked === true)}
          />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">Commands are optional and start off for each field.</p>
      {speech.interimTranscript ? (
        <p aria-live="polite" className="rounded-md bg-muted/60 px-3 py-2 text-sm">
          Recognizing: {speech.interimTranscript}
        </p>
      ) : null}
      {speech.error ? <p role="alert" className="text-sm text-destructive">{speech.error.message}</p> : null}

      {session.activeField.inputKind === "long-text" && currentValues[session.activeField.name]?.trim() ? (
        <div className="space-y-2 rounded-md border p-3">
          <p className="text-xs font-medium text-muted-foreground">Existing value</p>
          <p className="whitespace-pre-wrap text-sm">{currentValues[session.activeField.name]}</p>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant={session.mergeMode === "append" ? "secondary" : "outline"} aria-pressed={session.mergeMode === "append"} onClick={() => session.setMergeMode("append")}>Append</Button>
            <Button type="button" size="sm" variant={session.mergeMode === "replace" ? "secondary" : "outline"} aria-pressed={session.mergeMode === "replace"} onClick={() => session.setMergeMode("replace")}>Replace</Button>
          </div>
        </div>
      ) : null}

      <label className="block space-y-1.5 text-sm font-medium">
        Draft for {session.activeField.label}
        <Textarea
          aria-label={session.activeField.label}
          rows={session.activeField.inputKind === "long-text" ? 5 : 3}
          maxLength={session.activeField.maxLength}
          value={session.draftValue}
          onChange={(event) => session.setDraftValue(event.target.value)}
          placeholder="Speak or type here, then review the draft."
        />
        <span className="block text-right text-xs font-normal text-muted-foreground">
          {session.draftValue.length}/{session.activeField.maxLength}
        </span>
      </label>
      {session.showSilenceHint ? (
        <p role="status" className="rounded-md border px-3 py-2 text-xs text-muted-foreground">
          Finished speaking? Edit if needed, then confirm to continue.
        </p>
      ) : null}
      {session.fieldError ? <p role="alert" className="text-sm text-destructive">{session.fieldError}</p> : null}

      <div className="flex flex-wrap justify-between gap-2 border-t pt-3">
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" disabled={session.activeStepIndex === 0} onClick={() => session.goBack()}>Back</Button>
          <Button type="button" size="sm" variant="outline" onClick={() => session.retryStep()}>Retry</Button>
          <Button type="button" size="sm" variant="outline" onClick={() => session.skipStep()}>Skip</Button>
        </div>
        <Button type="button" size="sm" onClick={() => session.confirmAndNext()}>
          {session.activeStepIndex + 1 < session.totalSteps ? "Confirm & Next" : "Review changes"}
        </Button>
      </div>
      <Button type="button" size="sm" variant="ghost" className="w-full" onClick={finishEarly}>Finish early</Button>
    </div>
  ) : null;

  const reviewView = (
    <div className="space-y-4">
      <p className="text-sm font-medium">Review your changes</p>
      {session.stagedChanges.length === 0 ? (
        <p className="rounded-md border p-3 text-sm text-muted-foreground">No fields have been changed yet.</p>
      ) : (
        <div className="max-h-[55vh] space-y-3 overflow-y-auto">
          {session.stagedChanges.map((change) => (
            <section key={change.field.name} className="rounded-md border p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">{change.field.label}</h3>
                <Button type="button" size="sm" variant="ghost" aria-label={`Remove ${change.field.label} change`} onClick={() => session.removeStagedChange(change.field.name)}>
                  <X aria-hidden="true" />
                </Button>
              </div>
              <dl className="grid gap-2 text-xs">
                <div><dt className="font-medium text-muted-foreground">Previous</dt><dd className="whitespace-pre-wrap">{change.previousValue || "Empty"}</dd></div>
                <div><dt className="font-medium text-muted-foreground">New</dt><dd className="whitespace-pre-wrap">{change.nextValue || "Empty"}</dd></div>
                {change.evidence ? <div><dt className="font-medium text-muted-foreground">Transcript evidence</dt><dd className="whitespace-pre-wrap">{change.evidence}</dd></div> : null}
              </dl>
            </section>
          ))}
        </div>
      )}
      <p className="rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">
        Changes will be placed in the form draft. Review and click Save/Create to submit.
      </p>
      <div className="flex justify-between gap-2">
        <Button type="button" variant="outline" onClick={() => session.open()}>Back to setup</Button>
        <Button type="button" disabled={session.stagedChanges.length === 0} onClick={applyChanges}>Apply to form</Button>
      </div>
    </div>
  );

  if (!open) return null;

  const content = (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-start justify-between gap-3 border-b p-4">
        <div>
          <h2 className="text-base font-semibold">Voice Input</h2>
          <p className="text-xs text-muted-foreground">Your speech stays in the form draft until you apply and save.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="voice-input-language">Speech language</label>
          <select
            id="voice-input-language"
            aria-label="Speech language"
            className="h-8 rounded-md border bg-background px-2 text-xs"
            value={speech.lang}
            onChange={(event) => {
              const nextLang = event.target.value as VoiceLang;
              speechLangRef.current = nextLang;
              speech.setLang(nextLang);
            }}
          >
            <option value="vi-VN">Tiếng Việt</option>
            <option value="en-US">English</option>
          </select>
          <Button type="button" size="sm" variant="ghost" onClick={closeAssistant}>Stop &amp; Close</Button>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {session.phase === "active" ? activeView : session.phase === "review" ? reviewView : (
          <>
            <div role="tablist" aria-label="Voice input mode" className="mb-4 flex gap-2 border-b pb-3">
              <Button type="button" role="tab" aria-selected={assistantTab === "guided"} disabled={isExtractingSummary} variant={assistantTab === "guided" ? "secondary" : "outline"} onClick={() => { speech.stop(); setAssistantTab("guided"); }}>Guided fields</Button>
              <Button type="button" role="tab" aria-selected={assistantTab === "summary"} disabled={isExtractingSummary} variant={assistantTab === "summary" ? "secondary" : "outline"} onClick={() => { speech.stop(); setAssistantTab("summary"); }}>Dictate a summary</Button>
            </div>
            {assistantTab === "summary" ? summaryView : setupView}
          </>
        )}
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={(nextOpen) => { if (!nextOpen) closeAssistant(); }}>
        <SheetContent side="bottom" className="max-h-[90vh] p-0" showCloseButton={false}>
          <SheetHeader className="sr-only">
            <SheetTitle>Voice Input</SheetTitle>
            <SheetDescription>Guided voice input for user fields</SheetDescription>
          </SheetHeader>
          {content}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <aside
      role="region"
      aria-label="Voice input assistant"
      className="fixed bottom-4 right-4 top-24 z-40 w-[min(26rem,calc(100vw-2rem))] overflow-hidden rounded-xl border bg-background shadow-xl"
    >
      {content}
    </aside>
  );
}
