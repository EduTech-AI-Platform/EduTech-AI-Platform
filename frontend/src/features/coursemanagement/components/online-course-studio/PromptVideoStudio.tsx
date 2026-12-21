import { lessonMediaApi } from "@/features/coursemanagement/api/lesson-media.api";
import { LessonVideoPlayer } from "@/features/coursemanagement/components/online-course/LessonVideoPlayer";
import { OutlineReviewPanel } from "@/features/coursemanagement/components/online-course-studio/OutlineReviewPanel";
import { promptPlanQueryKey, type PromptVideoAction } from "@/features/coursemanagement/hooks/useOnlineCourses";
import type { Chapter, LessonMediaJob, PromptVideoOptions, PromptVideoStage, VoiceGender } from "@/features/coursemanagement/types/lesson-media.types";
import type { OnlineLesson } from "@/features/coursemanagement/types/online-course.types";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";

const examples = [
  ["Dijkstra", "Giải thích thuật toán Dijkstra cho sinh viên năm 2, khoảng 3 phút."],
  ["HTTPS handshake", "Explain how HTTPS handshake works for junior developers in 2 minutes."],
  ["Pythagoras", "Định lý Pythagoras cho học sinh lớp 8, có ví dụ số."],
];

const stages: { id: PromptVideoStage; label: string }[] = [
  { id: "BRIEFING", label: "Analyze request" },
  { id: "OUTLINING", label: "Plan the lesson" },
  { id: "SCRIPTING", label: "Write the storyboard" },
  { id: "RECORDING", label: "Record narration" },
  { id: "RENDERING", label: "Render scenes" },
  { id: "QUALITY_CHECK", label: "Check the video" },
];

interface PromptVideoStudioProps {
  job?: LessonMediaJob | null;
  busy: boolean;
  onAction: (action: PromptVideoAction) => Promise<boolean>;
}

export function PromptVideoStudio({ job, busy, onAction }: PromptVideoStudioProps) {
  const id = useId();
  const [prompt, setPrompt] = useState("");
  const [options, setOptions] = useState<PromptVideoOptions>({});
  const reviewPlanId = job?.status === "AWAITING_REVIEW" ? job.planId : undefined;
  const plan = useQuery({ queryKey: promptPlanQueryKey(reviewPlanId ?? ""),
    queryFn: () => lessonMediaApi.getPromptPlan(reviewPlanId!), enabled: Boolean(reviewPlanId) });

  return (
    <div className="space-y-4">
      <form className="space-y-3" onSubmit={event => {
        event.preventDefault();
        if (busy || !prompt.trim()) return;
        const { language, audience, targetDurationSec, voiceGender, review } = options;
        const selected = { language, audience: audience?.trim() || undefined, targetDurationSec, voiceGender, review };
        void onAction({ type: "generate", prompt: prompt.trim(),
          options: Object.values(selected).some(Boolean) ? selected : undefined });
      }}>
        <Label htmlFor={`${id}-prompt`}>Video prompt</Label>
        <Textarea id={`${id}-prompt`} rows={5} maxLength={4000} value={prompt}
          onChange={event => setPrompt(event.target.value)}
          placeholder="Explain API Gateway to beginners using an order example" />
        <div className="flex flex-wrap gap-1.5" aria-label="Example prompts" role="group">
          {examples.map(([label, text]) => (
            <Button key={label} type="button" variant="outline" size="sm" disabled={busy}
              onClick={() => setPrompt(text)}>{label}</Button>
          ))}
        </div>
        <details className="space-y-2 text-sm">
          <summary className="cursor-pointer font-medium">Advanced options</summary>
          <label className="block">
            Language
            <select className="mt-1 block w-full rounded-md border p-2" value={options.language ?? ""}
              onChange={event => setOptions({ ...options, language: event.target.value || undefined })}>
              <option value="">Detect from prompt</option>
              <option value="vi-VN">Tiếng Việt</option>
              <option value="en-US">English</option>
            </select>
          </label>
          <label className="block">
            Voice gender
            <select className="mt-1 block w-full rounded-md border p-2" value={options.voiceGender ?? ""}
              onChange={event => setOptions({ ...options, voiceGender: (event.target.value || undefined) as VoiceGender | undefined })}>
              <option value="">Auto</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
            </select>
          </label>
          <Label htmlFor={`${id}-audience`}>Audience</Label>
          <Input id={`${id}-audience`} maxLength={255} value={options.audience ?? ""}
            onChange={event => setOptions({ ...options, audience: event.target.value })} />
          <label className="block">
            Duration
            <select className="mt-1 block w-full rounded-md border p-2" value={options.targetDurationSec ?? ""}
              onChange={event => setOptions({ ...options, targetDurationSec: Number(event.target.value) || undefined })}>
              <option value="">Auto (from prompt)</option>
              <option value={120}>Short (~2 min)</option>
              <option value={210}>Standard (~3–4 min)</option>
              <option value={360}>Detailed (~6 min)</option>
            </select>
          </label>
        </details>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={Boolean(options.review)}
            onChange={event => setOptions({ ...options, review: event.target.checked || undefined })} />
          Review outline before generating video
        </label>
        <Button className="w-full" type="submit" disabled={busy || !prompt.trim()}>
          Generate Video from Prompt
        </Button>
      </form>
      {reviewPlanId && plan.isPending && <p role="status" className="text-sm">Loading outline…</p>}
      {reviewPlanId && plan.isError && <div role="alert" className="space-y-2 text-sm">
        <p>Could not load the outline.</p>
        <Button type="button" variant="outline" onClick={() => void plan.refetch()}>Retry</Button>
      </div>}
      {reviewPlanId && plan.data?.outline && (
        <OutlineReviewPanel key={reviewPlanId} outline={plan.data.outline} feedbackCount={plan.data.feedbackCount ?? 0} busy={busy}
          onFeedback={feedback => onAction({ type: "feedback", planId: reviewPlanId, feedback })}
          onProceed={() => void onAction({ type: "proceed", planId: reviewPlanId })} />
      )}
    </div>
  );
}

function SceneRegenerationButton({ busy, onRegenerate }: { busy: boolean; onRegenerate: (instruction?: string) => Promise<boolean> }) {
  const inputId = useId();
  const [editing, setEditing] = useState(false);
  const [instruction, setInstruction] = useState("");
  if (!editing) return <Button type="button" size="sm" variant="outline" disabled={busy}
    onClick={() => setEditing(true)}>Regenerate scene</Button>;

  return (
    <form className="flex flex-wrap items-center gap-2" onSubmit={async event => {
      event.preventDefault();
      if (!busy && await onRegenerate(instruction.trim() || undefined)) {
        setInstruction("");
        setEditing(false);
      }
    }}>
      <Label htmlFor={inputId}>Scene instruction (optional)</Label>
      <Input className="w-auto" id={inputId} value={instruction} maxLength={2000}
        onChange={event => setInstruction(event.target.value)} />
      <Button type="submit" size="sm" disabled={busy}>Regenerate</Button>
      <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setEditing(false)}>Cancel</Button>
    </form>
  );
}

export function PromptVideoPreview({ lesson, job, chapters, subtitlesUrl, busy, onAction }: PromptVideoStudioProps & {
  lesson: OnlineLesson;
  chapters?: Chapter[];
  subtitlesUrl?: string;
}) {
  const stage = job?.stage;
  const activeIndex = stage === "AWAITING_REVIEW" ? 1 : stages.findIndex(item => item.id === stage);
  const canRegenerate = job?.status === "SUCCEEDED" && job.rendererVersion === "chromium-timeline-v3";
  return (
    <div className="space-y-4">
      {job && (job.status === "QUEUED" || job.status === "RUNNING" || job.status === "AWAITING_REVIEW") && (
        <section aria-label="Video generation progress" className="space-y-2 rounded-lg border p-4">
          <p role="status" className="text-sm">{stage === "AWAITING_REVIEW" ? "Waiting for outline approval" : job.statusMessage || "Processing…"}</p>
          <progress aria-label="Video generation progress" className="w-full" value={job.progressPercent} max={100} />
          <ol className="grid gap-1 text-sm sm:grid-cols-2">
            {stages.map(({ id, label }, index) => <li key={id} aria-current={index === activeIndex ? "step" : undefined}
              className={cn(index === activeIndex ? "font-semibold text-blue-800" : "text-slate-600")}>
              {index < activeIndex ? "✓ " : ""}{label}
            </li>)}
          </ol>
        </section>
      )}
      {(job?.warnings?.length ?? 0) > 0 && <section aria-label="Video warnings" className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
        <ul className="list-disc space-y-1 pl-4">{job?.warnings?.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
      </section>}
      {job?.status === "FAILED" && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
        {job.errorMessage || "Prompt video generation failed."}
      </p>}
      {(lesson.videoUrl || job?.status === "SUCCEEDED") && <LessonVideoPlayer key={lesson.videoUrl ?? job?.id}
        lesson={lesson} chapters={chapters} subtitlesUrl={subtitlesUrl}
        renderChapterActions={canRegenerate && job ? chapter => chapter.sceneId && <SceneRegenerationButton key={chapter.sceneId}
          busy={busy} onRegenerate={instruction => onAction({ type: "regenerate", jobId: job.id, sceneId: chapter.sceneId!, instruction })} /> : undefined} />}
    </div>
  );
}
