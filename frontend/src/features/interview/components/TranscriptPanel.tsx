import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { RecordingPlayer, type SeekRequest } from "@/features/interviewmanagement/components/RecordingPlayer";
import { Button } from "@/shared/components/ui/button";
import { formatMs, type MediaItem, type TranscriptSegment } from "../api/interview_http.api";

const SPEAKER: Record<TranscriptSegment["speaker"], string> = { INTERVIEWER: "Interviewer", CANDIDATE: "Candidate", OTHER: "Other" };
function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d").trim();
}

interface Props {
  transcript: TranscriptSegment[];
  media: MediaItem[];
  highlighted?: number;
  seek: SeekRequest | null;
  /** Tiêu chí dùng đoạn transcript này làm bằng chứng, theo số thứ tự đoạn. */
  citations: Map<number, { key: string; name: string }[]>;
  onCriterion: (key: string) => void;
  /** Chỉ có tác dụng trên màn hình hẹp, nơi khung này là tấm trượt ở cạnh dưới. */
  open: boolean;
  onClose: () => void;
}

/** Bản ghi và transcript, nằm cạnh phần chấm; đoạn được trích được tô sáng khi người duyệt bấm vào bằng chứng. */
export function ReviewTranscriptPanel({ transcript, media, highlighted, seek, citations, onCriterion, open, onClose }: Props) {
  const [external, setExternal] = useState(seek?.nonce);
  const [localSeek, setLocalSeek] = useState<SeekRequest | null>(null);
  const [playing, setPlaying] = useState<number>();
  const [query, setQuery] = useState("");
  const list = useRef<HTMLOListElement>(null);

  // A new evidence link takes precedence over a manual seek or search filter.
  if (external !== seek?.nonce) {
    setExternal(seek?.nonce);
    setLocalSeek(null);
    setPlaying(undefined);
    setQuery("");
  }
  const active = playing ?? highlighted;
  const term = normalize(query);
  const matches = transcript.map((segment, index) => ({ segment, index }))
    .filter(({ segment }) => !term || normalize(segment.text).includes(term));

  useEffect(() => {
    if (active === undefined || term) return;
    const row = list.current?.querySelector<HTMLElement>('[data-highlighted="true"]');
    if (row) list.current?.scrollTo?.({ top: row.offsetTop - 64 });
  }, [active, term, external]);

  // Focus còn ở nút bằng chứng khi tấm trượt mở ra, nên nghe phím trên cả trang.
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open, onClose]);

  return <section aria-label="Recording and transcript" data-open={open || undefined}
    className={`flex min-w-0 flex-col overflow-hidden border border-border bg-card max-[1339px]:fixed max-[1339px]:inset-x-0 max-[1339px]:bottom-0 max-[1339px]:z-40 max-[1339px]:h-[70dvh] max-[1339px]:rounded-t-2xl max-[1339px]:shadow-2xl max-[1339px]:transition-[translate,visibility] max-[1339px]:duration-200 motion-reduce:transition-none min-[1340px]:sticky min-[1340px]:top-4 min-[1340px]:max-h-[calc(100dvh-11rem)] min-[1340px]:rounded-xl ${open ? "" : "max-[1339px]:invisible max-[1339px]:translate-y-full"}`}>
    <div className="space-y-3 border-b border-border p-4 max-[1339px]:max-h-[45dvh] max-[1339px]:overflow-y-auto">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-base font-semibold">Recording and transcript</h2>
        <span className="text-xs text-muted-foreground" aria-live="polite">{matches.length} turns</span>
        <Button type="button" variant="ghost" size="icon" className="min-[1340px]:hidden" aria-label="Close transcript" onClick={onClose}><X /></Button>
      </div>
      {media.length > 0 ? <RecordingPlayer showSpeed
        media={media.map(item => ({ ...item, durationMs: item.durationMs ?? null, sizeBytes: item.sizeBytes ?? null, offsetMs: item.offsetMs ?? null }))}
        seek={localSeek ?? seek}
        onPosition={ms => setPlaying(transcript.findIndex(segment => segment.startMs <= ms && ms < segment.endMs))} />
        : <p className="text-xs text-muted-foreground">No recording available.</p>}
      {transcript.length > 0 && <label className="flex items-center gap-2 rounded-lg border bg-background px-3 text-sm focus-within:ring-2 focus-within:ring-primary">
        <Search className="size-4 text-muted-foreground" />
        <input type="search" className="h-10 min-w-0 flex-1 outline-none" aria-label="Search transcript" placeholder="Search transcript"
          value={query} onChange={event => setQuery(event.target.value)} />
      </label>}
    </div>
    {matches.length ? <ol ref={list} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">{matches.map(({ segment, index }) =>
      <li key={index} id={`segment-${index}`} data-highlighted={active === index ? "true" : undefined}
        className={`rounded-lg px-3 py-2.5 text-sm transition-colors motion-reduce:transition-none ${active === index ? "bg-blue-50 dark:bg-blue-950" : ""}`}>
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          {media.length ? <button type="button" className="min-h-8 rounded-md bg-primary/10 px-2 text-primary tabular-nums hover:underline"
            aria-label={`Seek to second ${segment.startMs / 1000}, turn ${index + 1}`}
            onClick={() => {
              setPlaying(index);
              setLocalSeek(prev => ({ milliseconds: segment.startMs, nonce: (prev?.nonce ?? 0) - 1 }));
            }}>{formatMs(segment.startMs)}</button> : <span className="rounded bg-primary/10 px-2 py-1 text-primary tabular-nums">{formatMs(segment.startMs)}</span>}
          <span className={segment.speaker === "CANDIDATE" ? "text-primary" : ""}>{SPEAKER[segment.speaker] ?? segment.speaker}</span>
          {citations.get(index)?.map(item => <button key={item.key} type="button" className="min-h-8 rounded px-1.5 text-primary hover:underline" onClick={() => onCriterion(item.key)}>{item.name}</button>)}
        </div>
        <p className="mt-1 whitespace-pre-wrap break-words leading-6">{segment.text}</p>
      </li>)}</ol>
      : <p className="p-4 text-sm text-muted-foreground">{term ? "No matching transcript segments." : "No transcript available."}</p>}
  </section>;
}

export function TranscriptPanel({ transcript, highlighted, onSeek }: { transcript: Omit<TranscriptSegment, "endMs">[]; highlighted?: number; onSeek?: (ms: number) => void }) {
  const [query, setQuery] = useState("");
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (highlighted === undefined || !list.current || query) return;
    const row = list.current.children[highlighted] as HTMLElement | undefined;
    if (row) list.current.scrollTop = row.offsetTop - list.current.clientHeight / 3;
  }, [highlighted, query]);
  return <section aria-label="Transcript" className="rounded-xl border border-border bg-card p-5">
    <h2 className="text-lg font-semibold">Transcript</h2>
    {transcript.length > 0 && <input type="search" aria-label="Search transcript" placeholder="Search transcript" value={query} onChange={e => setQuery(e.target.value)} className="mt-3 w-full rounded-md border bg-background px-3 py-2 text-sm print:hidden" />}
    {transcript.length ? <ol ref={list} className="relative mt-3 max-h-[38dvh] space-y-2 overflow-y-auto pr-1 print:max-h-none print:overflow-visible">{transcript.map((segment, index) =>
      !segment.text.toLowerCase().includes(query.trim().toLowerCase()) ? null :
      <li key={`${segment.startMs}-${index}`} id={`segment-${index}`} data-highlighted={highlighted === index ? "true" : undefined}
        className={`rounded-lg border p-3 text-sm transition-colors ${highlighted === index ? "border-amber-300 bg-amber-50" : "border-transparent"} ${highlighted !== index && segment.speaker === "CANDIDATE" ? "bg-muted/60" : ""}`}>
        <p className="text-xs font-semibold text-muted-foreground">{onSeek ? <button type="button" className="tabular-nums text-primary underline" onClick={() => onSeek(segment.startMs)}>{formatMs(segment.startMs)}</button> : formatMs(segment.startMs)} · {SPEAKER[segment.speaker] ?? segment.speaker}</p>
        <p className="mt-1 whitespace-pre-wrap break-words leading-6 text-foreground">{segment.text}</p>
      </li>)}</ol>
      : <p className="mt-3 text-sm text-muted-foreground">No transcript was sent. The AI graded from the recording.</p>}
  </section>;
}
