import { formatMs, type TranscriptSegment } from "../api/interview_http.api";

const SPEAKER: Record<TranscriptSegment["speaker"], string> = { INTERVIEWER: "Interviewer", CANDIDATE: "Candidate", OTHER: "Other" };

/** Transcript của buổi phỏng vấn; đoạn được trích làm bằng chứng được tô sáng khi người duyệt bấm vào. */
export function TranscriptPanel({ transcript, highlighted }: { transcript: TranscriptSegment[]; highlighted?: number }) {
  return <section aria-label="Transcript" className="rounded-xl border border-slate-200 bg-white p-5">
    <h2 className="text-lg font-semibold">Transcript</h2>
    {transcript.length ? <ol className="mt-3 max-h-[60dvh] space-y-2 overflow-y-auto pr-1">{transcript.map((segment, index) =>
      <li key={`${segment.startMs}-${index}`} id={`segment-${index}`} data-highlighted={highlighted === index ? "true" : undefined}
        className={`rounded-lg border p-3 text-sm transition-colors ${highlighted === index ? "border-amber-300 bg-amber-50" : "border-transparent"} ${segment.speaker === "CANDIDATE" ? "bg-blue-50/40" : ""}`}>
        <p className="text-xs font-semibold text-slate-500"><span className="tabular-nums">{formatMs(segment.startMs)}</span> · {SPEAKER[segment.speaker] ?? segment.speaker}</p>
        <p className="mt-1 whitespace-pre-wrap leading-6 text-slate-800">{segment.text}</p>
      </li>)}</ol>
      : <p className="mt-3 text-sm text-slate-500">No transcript was sent. The AI graded from the recording.</p>}
  </section>;
}
