import { useEffect, useRef, useState } from "react";
import { RecordingPlayer, type SeekRequest } from "../../interviewmanagement/components/RecordingPlayer";
import { formatMs, type MediaItem, type TranscriptSegment } from "../api/interview_http.api";
import { TranscriptPanel } from "./TranscriptPanel";

type Position = { resume: number; marks: number[] };

function saved(key: string): Position {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (Number.isFinite(data?.resume) && Array.isArray(data.marks) && data.marks.every(Number.isFinite)) return data;
  } catch { return { resume: 0, marks: [] }; }
  return { resume: 0, marks: [] };
}

interface Props {
  media: MediaItem[];
  transcript: Omit<TranscriptSegment, "endMs">[];
  citation?: SeekRequest;
  download?: boolean;
}

export function ReviewPlayback({ media, transcript, citation, download }: Props) {
  const key = "interview.playback." + media[0].url.split(/[?#]/)[0];
  const [initial] = useState(() => saved(key));
  const [marks, setMarks] = useState(initial.marks);
  const [ms, setMs] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [kind, setKind] = useState(media.some(m => m.kind === "VIDEO") ? "VIDEO" : "AUDIO");
  const [seek, setSeek] = useState<SeekRequest | null>(null);
  const position = useRef(initial.resume);
  const jump = (milliseconds: number) => {
    setSeek(prev => ({ milliseconds, nonce: (prev?.nonce ?? 0) + 1 }));
    setMs(milliseconds);
  };
  useEffect(() => {
    if (citation) jump(citation.milliseconds);
  }, [citation]);
  const second = Math.floor(ms / 1000) * 1000;
  useEffect(() => {
    if (second > 0) position.current = second;
    try { sessionStorage.setItem(key, JSON.stringify({ resume: position.current, marks })); } catch { return; }
  }, [key, second, marks]);
  const active = transcript.reduce((best, item, index) => item.startMs <= ms ? index : best, -1);
  const playlist = media.filter(item => item.kind === kind).map(item => ({
    ...item, offsetMs: item.offsetMs ?? 0, sizeBytes: item.sizeBytes ?? null, durationMs: item.durationMs ?? null,
  }));
  return <div className="min-w-0 space-y-3">
    <section className="space-y-3 rounded-xl border bg-card p-4 print:hidden" aria-label="Recordings">
      <h2 className="font-semibold">Recordings</h2>
      <RecordingPlayer media={playlist} seek={seek} onPosition={setMs} download={download} speed={speed} />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {new Set(media.map(m => m.kind)).size > 1 && <select value={kind} aria-label="Recording source" className="rounded border bg-background p-1" onChange={e => { setKind(e.target.value); jump(ms); }}>
          <option value="VIDEO">Video</option><option value="AUDIO">Audio</option>
        </select>}
        <select aria-label="Playback speed" value={speed} className="rounded border bg-background p-1" onChange={e => setSpeed(Number(e.target.value))}>
          {[0.5, 0.75, 1, 1.25, 1.5, 2].map(rate => <option key={rate} value={rate}>{rate}x</option>)}
        </select>
        <button type="button" className="font-medium text-primary" onClick={() => setMarks([...new Set([...marks, second])].sort((a,b) => a-b))}>Bookmark {formatMs(second)}</button>
        {initial.resume > 0 && <button type="button" className="text-primary" onClick={() => jump(initial.resume)}>Resume at {formatMs(initial.resume)}</button>}
      </div>
      {!!marks.length && <div className="flex flex-wrap gap-2">{marks.map(mark => <span className="flex gap-2 rounded-full bg-muted px-3 py-1 text-xs" key={mark}>
        <button type="button" onClick={() => jump(mark)}>{formatMs(mark)}</button>
        <button type="button" aria-label={"Remove bookmark " + formatMs(mark)} onClick={() => setMarks(marks.filter(m => m !== mark))}>×</button>
      </span>)}</div>}
    </section>
    {!!transcript.length && <TranscriptPanel transcript={transcript} highlighted={active} onSeek={jump} />}
  </div>;
}
