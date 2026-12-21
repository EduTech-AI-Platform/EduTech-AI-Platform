import type { AssessmentDTO } from "@/features/testmanagement/types";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  CloudUpload,
  FileText,
  Info,
  Link2,
  TriangleAlert,
  UserRound,
  X,
} from "lucide-react";
import { useState } from "react";
import type { AttemptApi } from "@/features/testmanagement/api/attempt.api";
import type { AttemptDTO } from "@/features/testmanagement/types/attempt";
import { useAttemptFileUpload } from "@/features/testmanagement/hooks/useAttemptFileUpload";
import type { SubmitNotice } from "@/features/testmanagement/components/exam/SubmitReviewDialog";

type FileTransfer = ReturnType<typeof useAttemptFileUpload> & {
  submitted: boolean;
  submitting: boolean;
  onSubmit: () => void;
  notice?: SubmitNotice | null;
};

export function AttemptFileSubmissionPage({ attempt, api, secondsLeft, submitting, onSubmit, notice }: {
  attempt: AttemptDTO; api: AttemptApi; secondsLeft: number; submitting: boolean;
  onSubmit: () => void; notice?: SubmitNotice | null;
}) {
  const submitted = attempt.status !== "IN_PROGRESS";
  const isTimeUp = secondsLeft <= 0;
  const transfer = useAttemptFileUpload(attempt, api, submitted || submitting || isTimeUp);
  const minutes = Math.floor(Math.max(0, secondsLeft) / 60);
  const seconds = Math.max(0, secondsLeft) % 60;
  return <AssessmentExternalSubmissionPage
    assessment={{ id: attempt.assessmentId, title: attempt.assessmentTitle, type: "FILE_UPLOAD", description: attempt.fileSubmission?.description }}
    isTimeUp={isTimeUp} timeLabel={`${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`}
    transfer={{ ...transfer, submitted, submitting, onSubmit, notice }} />;
}

type Props = {
  assessment: Pick<AssessmentDTO, "id" | "title" | "type" | "description">;
  transfer?: FileTransfer;
  isTimeUp: boolean;
  timeLabel: string;
};

const isHttpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

export function AssessmentExternalSubmissionPage({ assessment, isTimeUp, timeLabel, transfer }: Props) {
  const isFileUpload = assessment.type === "FILE_UPLOAD";
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const selectedFile = transfer ? transfer.selectedFile : previewFile;
  const setSelectedFile = (file: File | null) => transfer ? transfer.selectFile(file) : setPreviewFile(file);
  const savedFile = transfer?.submission?.file;
  const locked = isTimeUp || Boolean(transfer?.submitted || transfer?.submitting || transfer?.uploading || transfer?.submission?.locked);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [urlInput, setUrlInput] = useState("");
  const [showReview, setShowReview] = useState(false);
  const trimmedUrl = urlInput.trim();
  const validUrl = isHttpUrl(trimmedUrl);
  const hasDraft = isFileUpload ? transfer ? Boolean(savedFile) && !selectedFile && !locked : Boolean(selectedFile) : validUrl;
  const submissionLabel = isFileUpload ? "File upload" : "Submit URL";

  return (
    <main className="flex min-h-screen flex-col bg-[#F5F7FB] text-[#14243B]">
      <header className="sticky top-0 z-20 border-b border-[#E3E9F1] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex min-h-[62px] w-full max-w-[1480px] items-center gap-5 px-5 lg:px-7">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex shrink-0 items-center gap-1.5 text-sm font-bold tracking-tight">
              <span>Fsoft Learning</span>
              <span className="h-2 w-2 rounded-full bg-[#F37021]" aria-hidden="true" />
            </div>
            <span className="h-6 w-px bg-[#E2E8F0]" aria-hidden="true" />
            <h1 className="truncate text-sm font-semibold text-[#34465D]">{assessment.title}</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-md border border-[#D9E5F5] bg-[#EFF5FF] px-2.5 py-2 font-mono text-xs font-bold tabular-nums text-[#203A5B]" aria-label={"Time remaining " + timeLabel}>
              <Clock3 className="h-3.5 w-3.5" /> {timeLabel}
            </div>
            <Button
              type="button"
              disabled={!hasDraft || isTimeUp}
              onClick={() => setShowReview(true)}
              className="h-9 rounded-md bg-[#F37021] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#D95D12]"
            >
              Review submission
            </Button>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#A94708] text-white" aria-label="Student">
              <UserRound className="h-4 w-4" />
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1480px] flex-1 grid-cols-1 items-start gap-4 px-5 py-5 lg:grid-cols-[minmax(0,1fr)_350px] lg:px-7 lg:py-6">
        <section className="min-w-0">
          <Card className="min-h-[590px] gap-0 overflow-hidden rounded-xl border-[#E1E8F0] bg-white py-0 shadow-[0_2px_8px_rgba(20,36,59,0.04)]">
            <CardHeader className="border-b border-[#E8EDF3] px-6 py-5 sm:px-7">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#4A5E76]">
                {isFileUpload ? <CloudUpload className="h-4 w-4 text-[#0E817B]" /> : <Link2 className="h-4 w-4 text-[#0E817B]" />}
                {submissionLabel}
              </div>
              <CardTitle className="mt-2 text-lg font-semibold text-[#14243B]">
                {isFileUpload ? "Choose your submission file" : "Enter your submission URL"}
              </CardTitle>
              <p className="text-sm leading-6 text-[#64758A]">
                {isFileUpload ? "Choose the file containing your work to prepare it for submission." : "Paste a link to your work to prepare it for submission."}
              </p>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-6 px-6 py-6 sm:px-7">
              {assessment.description && (
                <div className="rounded-lg border border-[#E0EAF7] bg-[#EEF4FD] px-5 py-4">
                  <p className="mb-2 text-xs font-semibold text-[#425B7A]">Assessment description</p>
                  <p className="whitespace-pre-wrap text-sm leading-6 text-[#20334D]">{assessment.description}</p>
                </div>
              )}

              {isFileUpload ? (
                <div className="space-y-4">
                  <label
                    className="flex min-h-56 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-[#BBD3D7] bg-[#F7FBFB] p-6 text-center transition-colors hover:border-[#0E817B] hover:bg-[#EFF8F6] focus-within:ring-2 focus-within:ring-[#0E817B]/20"
                  >
                    <Input
                      key={fileInputKey}
                      type="file"
                      disabled={locked}
                      accept={transfer ? ".pdf,.docx,.zip,.txt" : undefined}
                      aria-label="Choose submission file"
                      className="sr-only"
                      onChange={(event) => {
                        setSelectedFile(event.currentTarget.files?.[0] ?? null);
                        event.currentTarget.value = "";
                      }}
                    />
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E4F4F1] text-[#0E817B]">
                      <CloudUpload className="h-6 w-6" />
                    </span>
                    <span className="text-sm font-semibold text-[#20334D]">{selectedFile ? "Choose a different file" : "Choose a file from your computer"}</span>
                    <span className="text-xs text-[#71808C]">{transfer ? "PDF, DOCX, ZIP or TXT · maximum 25 MiB · one saved file per attempt" : "Preview only — the file is not sent to the server."}</span>
                  </label>
                  {selectedFile && (
                    <div className="flex items-center gap-3 rounded-lg border border-[#BFE4D4] bg-[#EFFAF5] p-4" aria-live="polite">
                      <FileText className="h-5 w-5 shrink-0 text-[#0E817B]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#20334D]" title={selectedFile.name}>{selectedFile.name}</p>
                        <p className="text-xs text-[#64758A]">{new Intl.NumberFormat("en-GB").format(selectedFile.size)} bytes · Selected, not saved yet</p>
                      </div>
                      <Button type="button" variant="ghost" size="icon" aria-label="Discard selected file" disabled={locked} onClick={() => { setSelectedFile(null); setFileInputKey((value) => value + 1); }}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                  {transfer && selectedFile && <Button type="button" disabled={locked} onClick={() => { void transfer.upload(); }}>
                    <CloudUpload className="h-4 w-4" /> Upload and save file
                  </Button>}
                  {transfer?.uploading && <div role="status" className="space-y-2 text-sm">
                    <p>{transfer.stageLabel} {transfer.progress}%</p>
                    <progress max={100} value={transfer.progress} className="w-full" />
                  </div>}
                  {transfer?.error && <p role="alert" className="text-sm text-red-700">{transfer.error}</p>}
                  {savedFile && <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                    <p className="font-semibold">{transfer?.submitted ? "Submitted file" : "Saved file"}: {savedFile.filename}</p>
                    <p>{new Intl.NumberFormat("en-GB").format(savedFile.sizeBytes)} bytes · Saved {new Date(savedFile.confirmedAt).toLocaleString()}</p>
                    <Button type="button" variant="outline" disabled={transfer?.downloading} onClick={() => { void transfer?.download(); }}>Download saved file</Button>
                  </div>}
                  {transfer?.submitted && !savedFile && <p className="text-sm text-amber-800">The attempt was finalized without a saved file.</p>}
                </div>
              ) : (
                <div className="space-y-2">
                  <label htmlFor="assessment-submission-url" className="text-sm font-semibold text-[#20334D]">Submission URL</label>
                  <div className="relative">
                    <Link2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71808C]" aria-hidden="true" />
                    <Input
                      id="assessment-submission-url"
                      type="url"
                      autoComplete="url"
                      placeholder="https://..."
                      value={urlInput}
                      disabled={isTimeUp}
                      aria-invalid={Boolean(trimmedUrl) && !validUrl}
                      aria-describedby="assessment-url-help"
                      onChange={(event) => setUrlInput(event.target.value)}
                      className="h-11 border-[#D8E1E2] pl-10 text-sm"
                    />
                  </div>
                  <p id="assessment-url-help" className={"text-xs " + (trimmedUrl && !validUrl ? "text-[#BE3434]" : "text-[#71808C]")}>
                    {trimmedUrl && !validUrl ? "Enter a URL that starts with http:// or https://." : "Make sure the link is accessible. It has not been sent to the server."}
                  </p>
                  {validUrl && (
                    <p className="flex items-center gap-2 text-xs font-medium text-[#08796F]" aria-live="polite">
                      <CheckCircle2 className="h-4 w-4" /> Valid URL, temporarily stored on this page.
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
          {isTimeUp && !transfer?.submitted && <p className="mt-3 flex items-center gap-2 text-xs font-medium text-[#BE3434]"><Clock3 className="h-4 w-4" /> Time is up.</p>}
        </section>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-[78px]">
          <Card className="gap-0 rounded-xl border-[#E1E8F0] bg-white py-0 shadow-[0_2px_8px_rgba(20,36,59,0.04)]">
            <CardHeader className="px-5 pb-0 pt-5"><CardTitle className="text-sm font-bold text-[#14243B]">Submission status</CardTitle></CardHeader>
            <CardContent className="space-y-4 px-5 pb-5 pt-4">
              <div className="flex items-start gap-3 rounded-lg bg-[#F2F6FB] p-3.5">
                {isFileUpload ? <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#0E817B]" /> : <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0E817B]" />}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#20334D]">{submissionLabel}</p>
                  <p className="mt-1 break-all text-xs leading-5 text-[#64758A]">
                    {isFileUpload ? savedFile?.filename ?? selectedFile?.name ?? "No file saved" : validUrl ? trimmedUrl : "No valid URL entered"}
                  </p>
                </div>
              </div>
              <p className="flex items-start gap-2 text-xs leading-5 text-[#8D4A24]">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {transfer
                  ? transfer.submitted ? "Submission finalized. The saved file can no longer be replaced."
                    : selectedFile ? "The selected file is not saved yet. Upload it before submitting, or discard it to keep the previous saved file."
                      : savedFile ? "The file is saved. Submit before the deadline; at timeout the last saved file is finalized automatically."
                        : "No file is saved yet. Selecting a file alone does not upload or submit it."
                  : "Your work has not been sent to the server. Reloading discards the selected file or URL."}
              </p>
              {transfer?.notice && <p role="alert" className="text-sm text-red-700">{transfer.notice.text}</p>}
              {transfer?.submitting && <p role="status" className="text-sm">Finalizing submission…</p>}
              {transfer && isTimeUp && !transfer.submitted && !transfer.submitting && transfer.notice && (
                <Button type="button" variant="outline" onClick={transfer.onSubmit}>Retry finalizing submission</Button>
              )}
              <Button type="button" variant="outline" disabled={!hasDraft || isTimeUp} onClick={() => setShowReview(true)} className="w-full border-[#CFD9E5] text-xs">
                <ClipboardCheck className="h-4 w-4" /> Review submission
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>

      <footer className="mt-auto border-t border-[#E2E8F0] bg-white px-5 py-2.5 text-[10px] text-[#68798E]">
        <div className="mx-auto flex w-full max-w-[1480px] items-center gap-1.5 px-2 lg:px-5">
          <Info className="h-3.5 w-3.5 text-[#0E817B]" /> {transfer ? transfer.submitted ? "Submission recorded." : "Upload and save your file, then submit your work." : "Your submission is being prepared on this page."}
        </div>
      </footer>

      <Dialog open={showReview} onOpenChange={setShowReview}>
        <DialogContent className="max-w-md rounded-xl border-[#D8E1E2]">
          <DialogHeader>
            <DialogTitle>Review submission</DialogTitle>
            <DialogDescription>Review your selected content before submitting.</DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-[#DCE8F6] bg-[#EFF5FF] p-4">
            <p className="text-xs font-semibold text-[#425B7A]">{submissionLabel}</p>
            <p className="mt-2 break-all text-sm font-medium text-[#20334D]">{isFileUpload ? savedFile?.filename ?? selectedFile?.name : trimmedUrl}</p>
          </div>
          <p className="text-xs leading-5 text-[#8D4A24]">{transfer ? "Submitting finalizes the saved file. You cannot replace it afterwards." : "Preview only. This content has not been saved to the server."}</p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowReview(false)}>Back</Button>
            <Button type="button" disabled={!transfer || !hasDraft || locked} className="bg-[#F37021] text-white" onClick={() => {
              if (transfer && hasDraft && !locked) { setShowReview(false); transfer.onSubmit(); }
            }}>Submit</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
