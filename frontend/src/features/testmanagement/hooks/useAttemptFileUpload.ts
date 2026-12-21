import axios from "axios";
import { useEffect, useRef, useState } from "react";
import type { AttemptApi } from "@/features/testmanagement/api/attempt.api";
import type { AttemptDTO } from "@/features/testmanagement/types/attempt";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";

// This client has no LMS interceptors, bearer token, cookies or base URL.
const storageClient = axios.create({ withCredentials: false });

export function useAttemptFileUpload(attempt: AttemptDTO, api: AttemptApi, locked: boolean) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submission, setSubmission] = useState(attempt.fileSubmission);
  const [stage, setStage] = useState<"idle" | "preparing" | "uploading" | "confirming">("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const flight = useRef(false);
  const mounted = useRef(true);
  const generation = useRef(0);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; generation.current += 1; abort.current?.abort(); };
  }, []);
  useEffect(() => {
    if (locked) {
      generation.current += 1;
      abort.current?.abort();
      setStage("idle");
      flight.current = false;
    }
  }, [locked]);
  useEffect(() => {
    if (attempt.status !== "IN_PROGRESS") {
      setSubmission(attempt.fileSubmission);
      setSelectedFile(null);
    }
  }, [attempt.status, attempt.fileSubmission]);
  useEffect(() => {
    if (!selectedFile && stage === "idle") return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [selectedFile, stage]);

  const selectFile = (file: File | null) => {
    if (locked || flight.current) return;
    setError(null);
    setProgress(0);
    if (file) {
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (file.name.lastIndexOf(".") <= 0 || !submission?.allowedExtensions.includes(extension)) {
        setError("Choose a PDF, DOCX, ZIP or TXT file.");
        return;
      }
      if (file.size < 1 || file.size > submission.maxFileSizeBytes) {
        setError("Choose a non-empty file no larger than 25 MiB.");
        return;
      }
    }
    setSelectedFile(file);
  };

  const upload = async () => {
    if (!selectedFile || locked || flight.current) return;
    if (!api.requestFileUpload || !api.completeFileUpload) {
      setError("File upload is not available in this exam client.");
      return;
    }
    const token = ++generation.current;
    const active = () => mounted.current && token === generation.current;
    flight.current = true;
    abort.current = new AbortController();
    setError(null);
    setProgress(0);
    setStage("preparing");
    try {
      const ticket = await api.requestFileUpload(attempt.id, {
        filename: selectedFile.name, sizeBytes: selectedFile.size, contentType: selectedFile.type,
      });
      if (!active()) return;
      setStage("uploading");
      await storageClient.put(ticket.uploadUrl, selectedFile, {
        headers: ticket.headers, signal: abort.current.signal,
        onUploadProgress: (event) => {
          if (active()) setProgress(Math.min(100, Math.round(event.loaded / (event.total ?? selectedFile.size) * 100)));
        },
      });
      if (!active()) return;
      setStage("confirming");
      const saved = await api.completeFileUpload(attempt.id, ticket.uploadId);
      if (!active()) return;
      setSubmission(saved);
      setSelectedFile(null);
      setProgress(100);
    } catch (cause) {
      if (active() && !axios.isCancel(cause)) {
        setError(getAssessmentErrorMessage(cause, "Unable to upload and save the file. Check your connection and try again."));
        // The confirmation may have committed even when its HTTP response was lost.
        try {
          const current = await api.getFileSubmission?.(attempt.id);
          if (active() && current) setSubmission(current);
        } catch { /* Keep the last known saved file and the actionable error. */ }
      }
    } finally {
      if (active()) { flight.current = false; setStage("idle"); }
    }
  };

  const download = async () => {
    if (!api.downloadSubmissionFile || downloading) return;
    setDownloading(true);
    try {
      const result = await api.downloadSubmissionFile(attempt.id);
      if (mounted.current) window.location.assign(result.url);
    } catch (cause) {
      if (mounted.current) setError(getAssessmentErrorMessage(cause, "Unable to download the saved file."));
    } finally { if (mounted.current) setDownloading(false); }
  };

  return { selectedFile, selectFile, upload, download, submission, progress, error,
    uploading: stage !== "idle", downloading,
    stageLabel: stage === "preparing" ? "Preparing upload…" : stage === "uploading" ? "Uploading to storage…"
      : stage === "confirming" ? "Verifying and saving the file…" : "" };
}
