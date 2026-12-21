import { KnowledgeDocumentPicker } from "@/features/coursemanagement/components/online-course-studio/KnowledgeDocumentPicker";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/lib/utils";
import { useId, useState } from "react";
import { resolveVoiceOption, TTS_VOICE_OPTIONS } from "../../../api/lesson-media.api";
import type { PromptVideoOptions, VoiceGender } from "../../../types/lesson-media.types";
import { VoiceSelect } from "../shared/VoiceSelect";
import { copy, primary } from "../video-studio.copy";

export function PromptForm({ prompt, options, busy, courseId, lessonTitle, selectedDocumentIds, onSelectedDocumentIdsChange, onPromptChange, onOptionsChange, onSubmit }: {
  prompt: string;
  options: PromptVideoOptions;
  busy: boolean;
  courseId?: string;
  lessonTitle?: string;
  selectedDocumentIds?: string[];
  onSelectedDocumentIdsChange?: (ids: string[]) => void;
  onPromptChange: (prompt: string) => void;
  onOptionsChange: (options: PromptVideoOptions) => void;
  onSubmit: () => void;
}) {
  const id = useId();
  const [hasProcessingDocs, setHasProcessingDocs] = useState(false);
  const sampleVoiceId = (options.language || options.voiceGender)
    ? resolveVoiceOption(options.language, options.voiceGender).id
    : undefined;
  const handleGenderChange = (voiceGender?: VoiceGender) => {
    const selectedVoice = options.voiceId
      ? TTS_VOICE_OPTIONS.find(v => v.id === options.voiceId)
      : undefined;
    const nextVoiceId = selectedVoice && voiceGender && selectedVoice.gender !== voiceGender
      ? undefined
      : options.voiceId;
    onOptionsChange({ ...options, voiceGender, voiceId: nextVoiceId });
  };
  const lessonPrompt = lessonTitle?.trim()
    ? `Giải thích chi tiết bài "${lessonTitle.trim()}" dựa trên tài liệu đính kèm`
    : null;
  return (
    <form className="space-y-6" onSubmit={event => { event.preventDefault(); if (prompt.trim() && !busy && !hasProcessingDocs) onSubmit(); }}>
      <div className="space-y-3">
        <Label htmlFor={id}>{copy.promptLabel}</Label>
        <Textarea id={id} rows={5} maxLength={4000} value={prompt} placeholder={copy.promptPlaceholder}
          onChange={event => onPromptChange(event.target.value)} />
        {prompt.length > 3500 && <p className="text-right text-xs text-slate-500">{prompt.length} / 4000</p>}
        <div role="group" aria-label={copy.examples} className="flex flex-wrap gap-3">
          {lessonPrompt ? (
            <label className="relative inline-flex cursor-pointer items-center overflow-hidden rounded-md border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 focus-within:ring-2 focus-within:ring-blue-700">
              <input className="sr-only inset-0" type="radio" name={`${id}-example`} checked={prompt === lessonPrompt} onChange={() => onPromptChange(lessonPrompt)} />
              Explain this lesson
            </label>
          ) : null}
          {copy.promptExamples.map(([label, example]) => (
            <label key={label} className="relative inline-flex cursor-pointer items-center overflow-hidden rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-within:ring-2 focus-within:ring-blue-700">
              <input className="sr-only inset-0" type="radio" name={`${id}-example`} checked={prompt === example} onChange={() => onPromptChange(example)} />
              {label}
            </label>
          ))}
        </div>
        {onSelectedDocumentIdsChange ? (
          <KnowledgeDocumentPicker
            variant="compact"
            courseId={courseId}
            selectedDocumentIds={selectedDocumentIds ?? []}
            onChange={onSelectedDocumentIdsChange}
            disabled={busy}
            onProcessingChange={setHasProcessingDocs}
          />
        ) : null}
      </div>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-slate-700">{copy.duration}</legend>
        <div className="flex flex-wrap gap-3">
          {[undefined, 60, 120, 180, 300].map(seconds => <label key={seconds ?? 0}
            className={cn("relative inline-flex cursor-pointer items-center overflow-hidden rounded-full border px-3 py-1.5 text-sm focus-within:ring-2 focus-within:ring-blue-700",
              options.targetDurationSec === seconds ? "border-blue-700 bg-blue-50 text-blue-800" : "border-slate-200")}>
            <input className="sr-only inset-0" type="radio" name={`${id}-duration`} checked={options.targetDurationSec === seconds}
              onChange={() => onOptionsChange({ ...options, targetDurationSec: seconds })} />
            {seconds ? copy.minutes(seconds / 60) : copy.autoDuration}
          </label>)}
        </div>
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-slate-700">{copy.voiceGender}</legend>
        <div className="flex flex-wrap gap-3">
          {([
            [undefined, copy.voiceGenderAuto],
            ["FEMALE", copy.voiceFemale],
            ["MALE", copy.voiceMale],
          ] as const).map(([genderValue, label]) => <label key={genderValue ?? "AUTO"}
            className={cn("relative inline-flex cursor-pointer items-center overflow-hidden rounded-full border px-3 py-1.5 text-sm focus-within:ring-2 focus-within:ring-blue-700",
              options.voiceGender === genderValue ? "border-blue-700 bg-blue-50 text-blue-800" : "border-slate-200")}>
            <input className="sr-only inset-0" type="radio" name={`${id}-voice-gender`} checked={options.voiceGender === genderValue}
              onChange={() => handleGenderChange(genderValue)} />
            {label}
          </label>)}
        </div>
      </fieldset>
      <details className="space-y-3 border-t border-slate-200 pt-4 text-sm">
        <summary className="cursor-pointer font-medium text-slate-700">{copy.advanced}</summary>
        <div className="grid items-end gap-3 sm:grid-cols-2">
          <label className="space-y-1.5 font-medium text-slate-700">
            <span className="block">{copy.language}</span>
            <select className="h-9 w-full rounded-md border border-slate-200 px-2" value={options.language ?? ""}
              onChange={event => onOptionsChange({ ...options, language: event.target.value || undefined })}>
              <option value="">{copy.detectLanguage}</option><option value="en-US">{copy.english}</option><option value="vi-VN">{copy.vietnamese}</option>
            </select>
          </label>
          <VoiceSelect automatic value={options.voiceId} sampleVoiceId={sampleVoiceId}
            gender={options.voiceGender} showGenderToggle={false}
            onChange={voiceId => {
              const picked = voiceId ? TTS_VOICE_OPTIONS.find(v => v.id === voiceId) : undefined;
              onOptionsChange({ ...options, voiceId, ...(picked ? { voiceGender: picked.gender } : {}) });
            }} />
          <label className="space-y-1.5 font-medium text-slate-700">
            <span className="block">{copy.audience}</span>
            <Input maxLength={180} value={options.audience ?? ""} onChange={event => onOptionsChange({ ...options, audience: event.target.value })} />
          </label>
        </div>
        {import.meta.env.VITE_PROMPT_REVIEW === "true" && <label className="flex items-center gap-3">
          <input type="checkbox" className="accent-blue-700" checked={Boolean(options.review)}
            onChange={event => onOptionsChange({ ...options, review: event.target.checked || undefined })} />
          {copy.reviewOption}
        </label>}
      </details>
      <div className="flex justify-end"><Button type="submit" className={primary} disabled={busy || hasProcessingDocs || !prompt.trim()}>{copy.create}</Button></div>
    </form>
  );
}
