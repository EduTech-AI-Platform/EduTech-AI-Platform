import { useState } from "react";
import { Button } from "@/shared/components/ui/button";
import type { CompletionBody, InterviewStatus, TranscriptSegment } from "../api/interview_http.api";

/** Chỉ cho máy dev (VITE_INTERVIEW_DEV_TOOLS=true và app.interviews.dev-tools.enabled=true ở interview-service). */
export function DevToolsPanel({ status, onStart, onComplete }: { status: InterviewStatus; onStart: () => Promise<void>; onComplete: (body: CompletionBody) => Promise<void> }) {
  const [text, setText] = useState("INTERVIEWER: Giới thiệu về bản thân bạn?\nCANDIDATE: ");
  const [url, setUrl] = useState("");
  const [language, setLanguage] = useState<"vi" | "en">("vi");
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<void>) => { setBusy(true); try { await action(); } finally { setBusy(false); } };

  function completion(): CompletionBody {
    const lines = text.split("\n").map(line => line.trim()).filter(Boolean);
    const transcript: TranscriptSegment[] = lines.map((line, index) => {
      const match = /^(INTERVIEWER|CANDIDATE)\s*:\s*(.*)$/i.exec(line);
      return { speaker: match ? match[1].toUpperCase() as TranscriptSegment["speaker"] : "OTHER", startMs: index * 10000, endMs: index * 10000 + 9000, text: match ? match[2] : line };
    }).filter(segment => segment.text);
    const media = url.trim() ? [{ kind: "AUDIO" as const, url: url.trim(), mimeType: "audio/webm" }] : [];
    return { endedAt: new Date().toISOString(), language, transcript, media };
  }

  return <section aria-label="Developer tools" className="space-y-3 rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-5 text-sm">
    <h2 className="font-semibold text-amber-900">Developer tools</h2>
    <p className="text-xs text-amber-900">Stand-in for the interview page while it is being built. Disabled in production.</p>
    {(status === "INVITED" || status === "READY") && <Button variant="outline" disabled={busy} onClick={() => run(onStart)}>Start interview</Button>}
    {status === "IN_PROGRESS" && <div className="space-y-2">
      <label className="block text-xs font-medium">Transcript, one turn per line (INTERVIEWER: … / CANDIDATE: …)
        <textarea rows={6} className="mt-1 w-full rounded-md border border-amber-200 bg-white p-2 font-mono text-xs" value={text} onChange={event => setText(event.target.value)} /></label>
      <label className="block text-xs font-medium">Recording link (optional, audio)
        <input className="mt-1 w-full rounded-md border border-amber-200 bg-white p-2 text-xs" value={url} placeholder="http://localhost:9000/…" onChange={event => setUrl(event.target.value)} /></label>
      <label className="block text-xs font-medium">Language
        <select className="ml-2 rounded-md border border-amber-200 bg-white px-2 py-1 text-xs" value={language} onChange={event => setLanguage(event.target.value as "vi" | "en")}><option value="vi">Vietnamese</option><option value="en">English</option></select></label>
      <Button disabled={busy} onClick={() => run(() => onComplete(completion()))}>End interview and send for grading</Button>
    </div>}
  </section>;
}
