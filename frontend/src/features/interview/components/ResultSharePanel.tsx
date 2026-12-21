import { useCallback, useEffect, useState } from "react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { interviewError } from "../api/interview_http.api";
import { CandidateView } from "../pages/CandidateResultPage";
import { type CandidateResult, SHARE_LABEL, shareDay, type ResultShare, type ResultShareGateway, type ResultShareState } from "../api/interview_share.api";

const TONE: Record<ResultShareState, string> = {
  NOT_SHARED: "bg-slate-100 text-slate-700", SENDING: "bg-blue-50 text-blue-800", SHARED: "bg-emerald-50 text-emerald-800",
  MAIL_FAILED: "bg-red-50 text-red-800", EXPIRED: "bg-amber-50 text-amber-800",
};
const ACTION: Record<ResultShareState, string> = {
  NOT_SHARED: "Share result", SENDING: "Send new link", SHARED: "Send new link", MAIL_FAILED: "Send again", EXPIRED: "Send new link",
};
const POLL_MS = 5000;

function explain(share: ResultShare): string {
  if (share.delivery === "DISABLED") return "Result sharing is disabled by this policy.";
  if (!share.recipientEmail) return "This interview has no candidate email, so the result cannot be sent.";
  switch (share.state) {
    case "NOT_SHARED": return `The candidate has not been told yet. The link goes to ${share.recipientEmail}.`;
    case "SENDING": return `Sending the link to ${share.recipientEmail}.`;
    case "SHARED": return `Sent to ${share.recipientEmail}. The link works until ${share.expiresAt ? shareDay(share.expiresAt) : "it is stopped"}.`;
    case "MAIL_FAILED": return `The mail to ${share.recipientEmail} could not be sent.`;
    case "EXPIRED": return `The link sent to ${share.recipientEmail} no longer works.`;
  }
}

/** Người tạo buổi gửi kết quả đã duyệt cho ứng viên, hoặc khóa link đã gửi. */
export function ResultSharePanel({ interviewId, gateway, pending = false, dirty = false, onDelivery }: { onDelivery?: (delivery: ResultShare["delivery"]) => void; interviewId: string; gateway: ResultShareGateway; pending?: boolean; dirty?: boolean }) {
  const [preview, setPreview] = useState<CandidateResult>();
  async function showPreview() {
    if (!gateway.preview) return;
    setError("");
    setBusy(true);
    try { setPreview(await gateway.preview(interviewId)); }
    catch (reason) { setError(interviewError(reason)); }
    finally { setBusy(false); }
  }
  const [share, setShare] = useState<ResultShare>();
  const [asking, setAsking] = useState<"share" | "stop">();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => gateway.get(interviewId).then(next => { setShare(next); setError(""); })
    .catch(reason => setError(interviewError(reason))), [gateway, interviewId]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { onDelivery?.(share?.delivery); }, [onDelivery, share?.delivery]);
  const sending = share?.state === "SENDING";
  useEffect(() => {
    if (!sending) return;
    const timer = window.setInterval(() => { void load(); }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [sending, load]);

  const ask = (action: "share" | "stop") => { setError(""); setAsking(action); };
  async function confirm() {
    setBusy(true); setError("");
    try {
      setShare(await (asking === "stop" ? gateway.stop(interviewId) : gateway.share(interviewId)));
      setAsking(undefined);
    } catch (reason) { setError(interviewError(reason)); }
    finally { setBusy(false); }
  }

  const problem = error && <p role="alert" className="text-sm text-red-700">{error}</p>;
  return <section aria-labelledby="result-share-title" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
    <div className="min-w-0 space-y-1">
      <h2 id="result-share-title" className="text-lg font-semibold">Candidate result</h2>
      {share ? <p className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[share.state]}`}>{SHARE_LABEL[share.state]}</span><span className="break-words">{pending && share.delivery !== "DISABLED" ? share.delivery === "AFTER_APPROVAL" ? "Approval will automatically send the result." : "Approve the report before sharing." : explain(share)}</span></p>
        : !error && <p role="status" className="text-sm text-slate-500">Loading…</p>}
      {!asking && problem}
    </div>
    <div className="flex flex-wrap gap-2">
      {!share && error && <Button variant="outline" onClick={() => void load()}>Try again</Button>}
      {share && share.delivery !== "DISABLED" && gateway.preview &&
        <Button variant="outline" disabled={busy || dirty} onClick={showPreview}>{dirty ? "Save edits to preview" : "Preview candidate report"}</Button>}
      {share && !pending && share.state !== "NOT_SHARED" && share.state !== "EXPIRED" && <Button variant="outline" onClick={() => ask("stop")}>Stop sharing</Button>}
      {share && !pending && share.delivery !== "DISABLED" && <Button className="bg-[#1e40af] text-white hover:bg-blue-900" disabled={!share.recipientEmail} onClick={() => ask("share")}>{ACTION[share.state]}</Button>}
    </div>
    {!!share?.history?.length && <details className="basis-full border-t pt-3 text-sm">
      <summary className="cursor-pointer font-medium">Sharing history ({share.history.length})</summary>
      <ul className="mt-2 divide-y">{share.history.map((entry,index) => <li key={index} className="flex flex-wrap gap-x-4 py-2">
        <span>{entry.state.replaceAll("_", " ")}</span>
        {entry.sharedAt && <span>Shared {new Date(entry.sharedAt).toLocaleString()}</span>}
        {entry.revokedAt && <span>Revoked {new Date(entry.revokedAt).toLocaleString()}</span>}
        {entry.expiresAt && !entry.revokedAt && <span>Expiry {shareDay(entry.expiresAt)}</span>}
      </li>)}</ul>
    </details>}
    <Dialog open={!!preview} onOpenChange={value => { if (!value) setPreview(undefined); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>Preview candidate report</DialogTitle>
          <DialogDescription>Preview of saved fields. Private playback links are issued separately when allowed.</DialogDescription></DialogHeader>
        {preview && <div><CandidateView result={preview} preview /></div>}
      </DialogContent>
    </Dialog>
    <Dialog open={!!asking} onOpenChange={open => { if (!open && !busy) { setAsking(undefined); setError(""); } }}><DialogContent>
      {asking === "stop" ? <DialogHeader><DialogTitle>Stop sharing this result?</DialogTitle>
        <DialogDescription>The link stops working at once. You can send a new one later.</DialogDescription></DialogHeader>
        : <DialogHeader><DialogTitle>Send the result to the candidate?</DialogTitle>
          <DialogDescription>{share?.recipientEmail} gets a personal link, without the score in the mail. {share?.delivery ? "Check the candidate preview before sending. The policy controls which details and recordings are included." : "The page shows the final score, score band when applicable, score for each criterion, summary, strengths and concerns."}
      {share && !pending && share.state !== "NOT_SHARED" ? " The previous link stops working." : ""}</DialogDescription></DialogHeader>}
      {problem}
      <DialogFooter><Button variant="outline" disabled={busy} onClick={() => setAsking(undefined)}>Cancel</Button>
        {asking === "stop" ? <Button variant="destructive" disabled={busy} onClick={confirm}>Stop sharing</Button>
          : <Button className="bg-[#1e40af] text-white hover:bg-blue-900" disabled={busy} onClick={confirm}>Send result</Button>}</DialogFooter>
    </DialogContent></Dialog>
  </section>;
}
