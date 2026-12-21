import type { AttemptApi } from "@/features/testmanagement/api/attempt.api";
import { useAttemptFileUpload } from "@/features/testmanagement/hooks/useAttemptFileUpload";
import type { AttemptDTO } from "@/features/testmanagement/types/attempt";
import { Button } from "@/shared/components/ui/button";
import { ArrowLeft, CheckCircle2, Download, FileText, TriangleAlert } from "lucide-react";

export function AttemptFileSubmissionResult({ attempt, api, onReturn, returnLabel }: {
  attempt: AttemptDTO;
  api: AttemptApi;
  onReturn?: () => void;
  returnLabel: string;
}) {
  const { download, downloading, error } = useAttemptFileUpload(attempt, api, true);
  const file = attempt.fileSubmission?.file;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F5F7FB] px-4 py-10 text-[#14243B]">
      <section className="w-full max-w-xl overflow-hidden rounded-xl border border-[#E1E8F0] bg-white shadow-sm">
        <div className={`h-1.5 ${file ? "bg-emerald-600" : "bg-amber-500"}`} />
        <div className="space-y-6 p-6 sm:p-8">
          <div role="status" className="text-center">
            {file
              ? <CheckCircle2 className="mx-auto mb-4 size-12 text-emerald-600" aria-hidden="true" />
              : <TriangleAlert className="mx-auto mb-4 size-12 text-amber-600" aria-hidden="true" />}
            <h1 className="text-2xl font-bold">{file ? "Submitted successfully" : "Assessment ended"}</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {file
                ? "Your file submission has been recorded. You can no longer replace it."
                : "The attempt ended without a saved file. Your attempt has been recorded."}
            </p>
          </div>

          <dl className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
            <div>
              <dt className="text-slate-500">Assessment</dt>
              <dd className="mt-1 break-words font-semibold">{attempt.assessmentTitle}</dd>
            </div>
            <div className="flex flex-wrap gap-x-8 gap-y-3">
              <div>
                <dt className="text-slate-500">Attempt</dt>
                <dd className="mt-1 font-medium">{attempt.attemptNumber}</dd>
              </div>
              {attempt.submittedAt && <div>
                <dt className="text-slate-500">Submitted at</dt>
                <dd className="mt-1 font-medium"><time dateTime={attempt.submittedAt}>
                  {new Date(attempt.submittedAt).toLocaleString()}
                </time></dd>
              </div>}
            </div>
            {attempt.submitReason === "TIMEOUT" && <p className="text-slate-600">
              The attempt was finalized automatically when time ran out.
            </p>}
          </dl>

          {file && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-start gap-3">
              <FileText className="mt-0.5 size-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-emerald-700">Submitted file</p>
                <p className="mt-1 break-all text-sm font-semibold">{file.filename}</p>
                <p className="mt-1 text-xs text-slate-600">{new Intl.NumberFormat().format(file.sizeBytes)} bytes</p>
              </div>
            </div>
            <Button type="button" variant="outline" className="mt-4" disabled={downloading}
              onClick={() => { void download(); }}>
              <Download className="size-4" aria-hidden="true" />
              {downloading ? "Preparing download…" : "Download submitted file"}
            </Button>
          </div>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

          <p className="text-center text-sm text-slate-500">Results will be shown once they are released.</p>
          {onReturn && <Button type="button" className="w-full" onClick={onReturn}>
            <ArrowLeft className="size-4" aria-hidden="true" />{returnLabel}
          </Button>}
        </div>
      </section>
    </main>
  );
}
