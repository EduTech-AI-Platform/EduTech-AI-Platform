import { useState } from "react";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { LoaderCircle, Send } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

interface Props {
  open: boolean;
  live?: boolean;
  moderation?: boolean;
  offerEmail?: boolean;
  approvalReason?: string;
  onApprovalReasonChange?: (value: string) => void;
  pending: boolean;
  canConfirm: boolean;
  scores: { id: string; questionNumber: number; score: number }[];
  onOpenChange: (open: boolean) => void;
  onConfirm: (sendEmail?: boolean) => void;
}
export function ReviewSubmitDialog({ open, pending, canConfirm, scores, onOpenChange, onConfirm, live = false, moderation = false, approvalReason = "", onApprovalReasonChange, offerEmail = false }: Props) {
  const [sendEmail, setSendEmail] = useState(false);
  function confirm() {
    onConfirm(offerEmail && sendEmail);
  }
  return <Dialog open={open} onOpenChange={value => { if (!pending) onOpenChange(value); }}>
    <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg" showCloseButton={!pending}>
      <DialogHeader><DialogTitle>{moderation ? "Confirm instructor approval" : "Confirm submission review"}</DialogTitle><DialogDescription>{moderation ? "Confirm the corrected scores and comments. The original student review is retained. Approval is final and remains subject to the release policy." : "Check each question score before submitting. After submission, scores and comments become read-only."}</DialogDescription></DialogHeader>
      <ul className="min-w-0 space-y-2">{scores.map(item => <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-blue-50 p-3 text-sm dark:bg-blue-950/40"><span>Question {item.questionNumber}</span><strong className="tabular-nums">{item.score.toFixed(2)} / 10</strong></li>)}</ul>
      <p className="text-xs leading-6 text-muted-foreground">{live ? "Results will be saved. Scores belong to individual questions and are not converted into an overall assessment score." : "You are submitting demo data in this preview session. Nothing is saved to the backend. Scores are per question, without an overall assessment score."}</p>
      {moderation && onApprovalReasonChange && <div className="space-y-2"><Label htmlFor="approval-reason">Approval / correction reason</Label><Textarea id="approval-reason" rows={4} required maxLength={2000} placeholder="Enter the reason for approving or adjusting the student's review..." className="min-h-24 resize-y leading-6" value={approvalReason} disabled={pending} onChange={event => onApprovalReasonChange(event.target.value)} /><p className="text-right text-xs text-muted-foreground">{approvalReason.length}/2000 characters</p></div>}
      {offerEmail && <div className="space-y-4 rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm"><label className="flex cursor-pointer items-start gap-3"><input type="checkbox" checked={sendEmail} disabled={pending} onChange={event => setSendEmail(event.target.checked)} className="mt-1 size-4" /><span><strong>Email the student their result (optional)</strong><span className="mt-1 block text-muted-foreground">Send the submission owner a link to view the approved scores and feedback. Email is queued after approval; delivery may take a moment.</span></span></label></div>}
      <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Review again</Button><Button className="bg-[#00288e] text-white hover:bg-blue-900" onClick={confirm} disabled={pending || !canConfirm || (moderation && !!onApprovalReasonChange && !approvalReason.trim())}>{pending ? <LoaderCircle className="animate-spin" /> : <Send />}{pending ? "Saving..." : moderation ? "Confirm approval" : "Confirm submission"}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
