import { cn } from "@/shared/lib/utils";
import { parseVideoTimestamp } from "../../../types/lesson-note.types";
import type { OnlineTranscriptCue } from "../../../types/online-course.types";
import { formatDuration } from "../../../utils/format-media";
import { copy } from "../video-studio.copy";

export function TranscriptPanel({ cues, currentTime, onSeek }: {
  cues: OnlineTranscriptCue[];
  currentTime: number;
  onSeek: (seconds: number) => void;
}) {
  if (!cues.length) return <p className="text-sm text-slate-500">{copy.noTranscript}</p>;
  const timeline = cues.map(cue => ({ ...cue, time: cue.startSeconds ?? parseVideoTimestamp(cue.timestamp) ?? 0 }))
    .sort((a, b) => a.time - b.time);
  let currentIndex = -1;
  for (let index = 0; index < timeline.length && timeline[index].time <= currentTime; index++) currentIndex = index;
  return (
    <ol aria-label={copy.transcript} className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
      {timeline.map((cue, index) => <li key={cue.beatId ?? index}>
        <button type="button" aria-current={index === currentIndex ? "true" : undefined} onClick={() => onSeek(cue.time)}
          className={cn("flex w-full gap-3 rounded-md p-2 text-left text-sm hover:bg-blue-50",
            index === currentIndex ? "bg-blue-50 text-blue-900" : "text-slate-700")}>
          <span className="font-medium tabular-nums text-blue-800">{formatDuration(cue.time)}</span>
          <span className="min-w-0 break-words">{cue.text}</span>
        </button>
      </li>)}
    </ol>
  );
}
