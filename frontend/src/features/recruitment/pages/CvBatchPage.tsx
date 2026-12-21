import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { AlertCircle, ArrowUpRight, Check, ChevronDown, FileText, Loader2, Plus, Upload } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Alert, AlertDescription } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import { Progress } from "@/shared/components/ui/progress";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { cvBatchApi, cvScanApi, type BatchItem, type CvBatch, type Evidence, type Source } from "../api/cv-scan.api";
import CvScanPage from "./CvScanPage";
import { CvAiSettingsDialog } from "../components/CvAiSettingsDialog";
import { PdfFilePicker } from "../components/PdfFilePicker";

const MAX_ITEMS = 100;
const statuses: Record<string, string> = {
  DRAFT: "Bản nháp",
  QUEUED: "Đang chờ xử lý",
  RUNNING: "Đang xử lý",
  WAITING: "Đang chờ thử lại",
  WAITING_QUOTA: "Đang chờ hạn mức AI",
  WAITING_JD: "Đang chờ xử lý JD",
  COMPLETED: "Hoàn tất",
  COMPLETED_WITH_ERRORS: "Hoàn tất có lỗi",
  FAILED: "Lỗi",
  REJECTED: "Tệp bị từ chối",
};
const decisions: Record<string, string> = {
  SUPPORTED: "Đạt",
  NOT_MET: "Chưa đạt ngưỡng",
  INSUFFICIENT_EVIDENCE: "Chưa đủ dẫn chứng",
};
const decisionColors: Record<string, string> = {
  SUPPORTED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  NOT_MET: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  INSUFFICIENT_EVIDENCE: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300",
};
const completedColor = "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300";
const jdMatches = {
  strong: { label: "Khớp tốt", color: decisionColors.SUPPORTED },
  matched: { label: "Khớp JD", color: decisionColors.SUPPORTED },
  unmatched: { label: "Chưa khớp JD", color: decisionColors.NOT_MET },
  review: { label: "Cần xem thêm", color: decisionColors.INSUFFICIENT_EVIDENCE },
};

function getJdMatch(item: BatchItem, jd: Source | undefined) {
  const assessment = item.assessment;
  if (item.status !== "COMPLETED" || !assessment || assessment.semanticPending) return;
  const criteria = jd?.payload.criteria;
  if (!criteria?.length) return jdMatches.review;

  const outcomes = new Map(assessment.results.map(result => [result.criterionId, result.status]));
  if (criteria.some(criterion => criterion.priority === "REQUIRED" && outcomes.get(criterion.id) === "NOT_MET")) {
    return jdMatches.unmatched;
  }

  const core = criteria.filter(criterion => criterion.priority !== "PREFERRED");
  const allSupported = criteria.every(criterion => outcomes.get(criterion.id) === "SUPPORTED");
  if (allSupported && criteria.some(criterion => criterion.priority === "REQUIRED")
    && criteria.some(criterion => criterion.priority === "PREFERRED")) {
    return jdMatches.strong;
  }
  if (allSupported || (core.length > 0 && core.every(criterion => outcomes.get(criterion.id) === "SUPPORTED"))) {
    return jdMatches.matched;
  }
  return jdMatches.review;
}

const errors: Record<string, string> = {
  INVALID_PDF: "PDF không hợp lệ.",
  INVALID_INPUT: "Tệp rỗng hoặc tên tệp không hợp lệ.",
  UNSUPPORTED_TYPE: "Chỉ nhận tệp PDF.",
  TOO_LARGE: "Tệp vượt giới hạn dung lượng.",
  MODEL_CONFIGURATION: "Dịch vụ AI chưa sẵn sàng.",
  DOCUMENT_UNREADABLE: "Không đọc được tài liệu.",
  SOURCE_NOT_FOUND: "Không tìm thấy PDF nguồn.",
  INVALID_DOCUMENT: "Tài liệu không hợp lệ.",
  MODEL_QUOTA: "Đã chạm hạn mức AI.",
  PROCESSING_ERROR: "Có lỗi khi xử lý tài liệu.",
};
const statusLabel = (status: string, errorCode?: string | null) =>
  status === "WAITING" && errorCode === "MODEL_QUOTA" ? statuses.WAITING_QUOTA : statuses[status] ?? status;
const active = (status?: string) => ["QUEUED", "RUNNING", "WAITING", "WAITING_QUOTA"].includes(status ?? "");
const batchKey = (id: string, departmentId: number | undefined) => ["cv-batch", id, departmentId];

function errorMessage(error: unknown, fallback: string) {
  return isAxiosError(error) && typeof error.response?.data?.detail === "string" ? error.response.data.detail : fallback;
}

function BatchResult({ item, jd, departmentId }: { item: BatchItem; jd?: Source; departmentId?: number }) {
  const details = useQuery({
    queryKey: ["cv-batch-cv-extraction", departmentId, item.extractionId],
    enabled: !!item.extractionId,
    queryFn: ({ signal }) => cvBatchApi.extraction(item.extractionId!, departmentId, signal),
  });
  const [preview, setPreview] = useState<{ page: number; url?: string; error?: boolean }>();
  const request = useRef<{ controller: AbortController; url?: string } | undefined>(undefined);

  function closePreview() {
    const current = request.current;
    current?.controller.abort();
    if (current?.url) URL.revokeObjectURL(current.url);
    request.current = undefined;
    setPreview(undefined);
  }

  useEffect(() => () => {
    const current = request.current;
    current?.controller.abort();
    if (current?.url) URL.revokeObjectURL(current.url);
  }, []);

  async function openEvidence(evidence: Evidence) {
    if (!details.data) return;
    closePreview();
    const current: { controller: AbortController; url?: string } = { controller: new AbortController() };
    request.current = current;
    setPreview({ page: evidence.page });
    try {
      const file = await cvScanApi.page(departmentId, details.data.sourceId, evidence.page, current.controller.signal);
      if (current.controller.signal.aborted) return;
      current.url = URL.createObjectURL(file);
      setPreview({ page: evidence.page, url: current.url });
    } catch {
      if (!current.controller.signal.aborted) setPreview({ page: evidence.page, error: true });
    }
  }

  return (
    <div className="space-y-3 border-t bg-muted/40 p-3 sm:p-4">
      {details.isError && <p role="alert" className="text-sm text-destructive">Không tải được dẫn chứng PDF.</p>}
      {item.assessment?.semanticPending && <p className="text-sm text-muted-foreground">Đã có kết quả định lượng. Đang chờ kết quả định tính.</p>}
      {item.assessment?.results.length === 0 && <p className="text-sm text-muted-foreground">Hồ sơ chưa có kết quả tiêu chí.</p>}
      {item.assessment?.results.map(result => {
        const criterion = jd?.payload.criteria?.find(row => row.id === result.criterionId);
        const evidenceRows = details.data?.evidence.filter(evidence => result.evidenceIds.includes(evidence.id)) ?? [];
        return (
          <div key={result.criterionId} className="space-y-3 rounded-lg border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h4 className="min-w-0 text-sm font-semibold break-words">{criterion?.description ?? result.criterionId}</h4>
              <Badge variant="secondary" className={decisionColors[result.status]}>{decisions[result.status] ?? result.status}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {criterion?.priority === "REQUIRED" && <Badge variant="outline">Bắt buộc</Badge>}
              {criterion?.priority === "PREFERRED" && <Badge variant="outline">Ưu tiên</Badge>}
              {result.observedMonths != null && <Badge variant="secondary">{result.observedMonths} tháng có dẫn chứng</Badge>}
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">{result.reason}</p>
            {evidenceRows.length > 0 && (
              <div className="space-y-2 border-t pt-3">
                <p className="text-xs font-medium text-muted-foreground">Dẫn chứng từ CV</p>
                {evidenceRows.map(evidence => (
                  <Button key={evidence.id} variant="ghost" type="button"
                    aria-label={`Trang ${evidence.page} · ${evidence.quote}`}
                    className="h-auto w-full items-start justify-start gap-2 rounded-md bg-muted/50 p-2.5 text-left text-xs leading-relaxed font-normal whitespace-normal"
                    onClick={() => void openEvidence(evidence)}>
                    <Badge variant="outline" className="bg-card">Trang {evidence.page}</Badge>
                    <span className="min-w-0 flex-1 break-words">{evidence.quote}</span>
                    <ArrowUpRight className="mt-0.5 text-muted-foreground" aria-hidden="true" />
                  </Button>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <Dialog open={!!preview} onOpenChange={open => { if (!open) closePreview(); }}>
        {preview && <DialogContent className="sm:max-w-4xl">
          <DialogTitle>Hồ sơ ứng viên · Trang {preview.page}</DialogTitle>
          <DialogDescription>Trang dẫn chứng từ PDF gốc.</DialogDescription>
          {preview.error ? <p role="alert">Không tải được trang PDF.</p>
            : preview.url ? <iframe title={`PDF trang ${preview.page}`} src={preview.url} className="h-[70vh] w-full" />
              : <p role="status">Đang tải trang PDF.</p>}
        </DialogContent>}
      </Dialog>
    </div>
  );
}

function BatchScreen() {
  const [search, setSearch] = useSearchParams();
  const { data: access, isLoading } = useCurrentAccess();
  const client = useQueryClient();
  const [department, setDepartment] = useState("");
  const [jd, setJd] = useState<File>();
  const [files, setFiles] = useState<File[]>([]);
  const [savedId, setSavedId] = useState("");
  const [savedOpen, setSavedOpen] = useState(false);
  const [fileInputVersion, setFileInputVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [readingFolder, setReadingFolder] = useState(false);
  const locked = busy || readingFolder;
  const [notice, setNotice] = useState("");
  const [openItem, setOpenItem] = useState<string>();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const id = search.get("batch") ?? "";
  const read = access?.permissionScopes?.CV_SCAN_READ;
  const create = access?.permissionScopes?.CV_SCAN_CREATE;
  const canRead = read && access?.permissionCodes.includes("CV_SCAN_READ");
  const canCreate = create && access?.permissionCodes.includes("CV_SCAN_CREATE");
  const available = (read?.global ? create?.departmentIds ?? [] : read?.departmentIds ?? [])
    .filter(value => create?.global || create?.departmentIds.includes(value));
  const globalWorkspace = id ? !search.has("departmentId") : !!(read?.global && create?.global);
  const departmentValue = id ? search.get("departmentId") ?? ""
    : department || (available.length === 1 ? String(available[0]) : "");
  const departmentId = globalWorkspace ? undefined : Number(departmentValue);
  const validDepartment = departmentId !== undefined && Number.isSafeInteger(departmentId) && departmentId > 0;
  const mayRead = !!(canRead && (globalWorkspace ? read?.global
    : validDepartment && (read?.global || read?.departmentIds.includes(departmentId))));
  const mayCreate = mayRead && !!(canCreate && (create?.global
    || (departmentId !== undefined && create?.departmentIds.includes(departmentId))));
  const query = useQuery({
    queryKey: batchKey(id, departmentId),
    enabled: !!id && mayRead && !busy,
    queryFn: ({ signal }) => cvBatchApi.get(id, departmentId, signal),
    refetchInterval: state => active(state.state.data?.status) ? 1_500 : false,
    retry: false,
  });
  const batch = mayRead ? query.data : undefined;
  const jdExtractionId = batch?.jd?.extractionId;
  const jdDetails = useQuery({
    queryKey: ["cv-batch-jd-extraction", departmentId, jdExtractionId],
    enabled: !!jdExtractionId && !!batch?.items.some(item => !!item.assessment),
    queryFn: ({ signal }) => cvBatchApi.extraction(jdExtractionId!, departmentId, signal),
    staleTime: Infinity,
  });
  const draft = !id || batch?.status === "DRAFT";
  const hasJd = !!batch?.jd?.sourceId;
  const uploadedCvCount = batch?.items.filter(item => !!item.sourceId).length ?? 0;
  const hasSelectedFiles = !!jd || files.length > 0;
  const readyToRun = hasJd && uploadedCvCount > 0 && !hasSelectedFiles;
  let nextStep = "Chọn một JD PDF và ít nhất một CV.";
  if (busy) nextStep = "Đang ghi nhận thay đổi…";
  else if (hasSelectedFiles) nextStep = "Bấm Tải file vào lô để lưu các tệp đã chọn.";
  else if (readyToRun) nextStep = "Đã đủ JD và CV. Xác nhận để AI bắt đầu phân tích.";
  else if (hasJd) nextStep = "Thêm ít nhất một CV để tiếp tục.";
  else if (uploadedCvCount > 0) nextStep = "Còn thiếu JD. Chọn JD PDF rồi tải vào lô.";
  const saved = useQuery({
    queryKey: ["cv-batch-saved", departmentId],
    enabled: savedOpen && mayCreate && draft,
    queryFn: ({ signal }) => cvBatchApi.saved(departmentId, signal),
  });

  function remember(value: CvBatch) {
    client.setQueryData(batchKey(value.id, departmentId), value);
  }

  async function ensureBatch() {
    if (id) return id;
    const created = await cvBatchApi.create(departmentId);
    remember(created);
    if (mounted.current) {
      const params = new URLSearchParams({ batch: created.id });
      if (departmentId !== undefined) params.set("departmentId", String(departmentId));
      setSearch(params, { replace: true });
    }
    return created.id;
  }

  async function act(action: () => Promise<void>) {
    if (!mayCreate || locked) return;
    setBusy(true);
    setNotice("");
    try {
      if (id) await client.cancelQueries({ queryKey: batchKey(id, departmentId) });
      await action();
    } catch (error) {
      setNotice(errorMessage(error, "Không thực hiện được thao tác. Vui lòng thử lại."));
    } finally {
      setBusy(false);
    }
  }

  function upload(event: FormEvent) {
    event.preventDefault();
    if (!jd && !files.length) return;
    if ((batch?.counts.total ?? 0) + files.length > MAX_ITEMS) {
      setNotice(`Mỗi lô nhận tối đa ${MAX_ITEMS} hồ sơ CV.`);
      return;
    }
    void act(async () => {
      const batchId = await ensureBatch();
      const failed: string[] = [];
      if (jd) remember(await cvBatchApi.addFile(batchId, "jd", departmentId, jd));
      for (const file of files) {
        try {
          remember(await cvBatchApi.addFile(batchId, "items", departmentId, file));
        } catch {
          failed.push(file.name);
        }
      }
      if (failed.length) setNotice(`Chưa nhận được: ${failed.join(", ")}. Chọn lại các tệp này để thử lại.`);
      setJd(undefined);
      setFiles([]);
      setFileInputVersion(previous => previous + 1);
    });
  }

  function reset() {
    setSearch({});
    setJd(undefined);
    setFiles([]);
    setNotice("");
    setSavedOpen(false);
    setSavedId("");
    setOpenItem(undefined);
    setFileInputVersion(previous => previous + 1);
  }

  return (
    <PageScaffold
      title="Quét CV theo lô"
      description="Đối chiếu hồ sơ ứng viên với mô tả công việc (JD)."
      width="reading"
      pathName={{ "cv-scan": "Quét CV" }}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <CvAiSettingsDialog />
          <Button asChild variant="outline"><Link to="?mode=single">Đối chiếu một CV và JD</Link></Button>
        </div>
      }
    >
      {isLoading && <p role="status" className="text-sm text-muted-foreground">Đang tải quyền truy cập.</p>}
      {!isLoading && !canRead && (
        <Alert><AlertCircle /><AlertDescription>Bạn cần quyền đọc kết quả quét CV.</AlertDescription></Alert>
      )}
      {!!id && canRead && !mayRead && (
        <Alert variant="destructive"><AlertCircle /><AlertDescription>Bạn không có quyền xem lô trong phòng ban này.</AlertDescription></Alert>
      )}
      {!!id && mayRead && query.isPending && !busy && <p role="status" className="text-sm text-muted-foreground">Đang tải tiến độ lô.</p>}
      {mayRead && query.isError && (
        <Alert variant="destructive"><AlertCircle /><AlertDescription>{errorMessage(query.error, "Không tải được tiến độ lô.")}</AlertDescription></Alert>
      )}
      {draft && canRead && (
        <Card>
          <CardHeader>
            <CardTitle><h2>Chuẩn bị lô</h2></CardTitle>
            {mayCreate && <CardDescription role="status">{nextStep}</CardDescription>}
          </CardHeader>
          <CardContent>
            <form onSubmit={upload}>
              <fieldset disabled={locked || (!!id && !mayCreate)} className="min-w-0 space-y-4">
                {!globalWorkspace && available.length !== 1 && <div className="max-w-sm space-y-2">
                  <Label htmlFor="batch-department">Phòng ban</Label>
                  <select id="batch-department" className="border-input focus-visible:ring-ring/50 h-9 w-full rounded-md border bg-background px-3 text-sm focus-visible:ring-[3px] focus-visible:outline-none disabled:opacity-50"
                    value={departmentValue} disabled={!!id}
                    onChange={event => { setDepartment(event.target.value); setSavedId(""); }}>
                    <option value="">Chọn phòng ban</option>
                    {available.map(value => <option key={value} value={value}>
                      {access?.roleAssignments.find(role => role.departmentId === value)?.departmentName ?? `Phòng ban ${value}`}
                    </option>)}
                  </select>
                </div>}
                <div className="grid gap-4 sm:grid-cols-2">
                  {(!hasJd || batch?.jd?.status === "FAILED") ? (
                    <PdfFilePicker key={`jd-${fileInputVersion}`} id="batch-jd" label="Mô tả công việc (PDF)" chooseLabel="Chọn JD PDF"
                      files={jd ? [jd] : []} onChange={selection => setJd(selection[0])} disabled={!mayCreate || busy} />
                  ) : (
                    <div className="space-y-2">
                      <p className="text-sm font-medium">Mô tả công việc (PDF)</p>
                      <div className="flex items-center gap-2 rounded-xl border bg-muted/30 px-4 py-3 text-sm">
                        <FileText aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                        JD đã được tải vào lô
                      </div>
                    </div>
                  )}
                  <PdfFilePicker key={`cv-${fileInputVersion}`} id="batch-cvs" label="Hồ sơ ứng viên (PDF, tối đa 100)" chooseLabel="Chọn nhiều CV PDF"
                    multiple files={files} onChange={setFiles} onReadingChange={setReadingFolder}
                    maxFiles={Math.max(0, MAX_ITEMS - (batch?.counts.total ?? 0))} disabled={!mayCreate || busy} />
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t pt-4">
                  {batch && readyToRun ? (
                    <Button type="button" disabled={!mayCreate} onClick={() => void act(async () => {
                      remember(await cvBatchApi.confirm(batch.id, departmentId));
                    })}>Xác nhận và chạy lô</Button>
                  ) : (
                    <Button type="submit" disabled={!mayCreate || !hasSelectedFiles}>
                      {busy ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Upload aria-hidden="true" />}
                      Tải file vào lô
                    </Button>
                  )}
                  <Button type="button" variant="outline" disabled={!mayCreate} aria-expanded={savedOpen}
                    onClick={() => setSavedOpen(value => !value)}>
                    {savedOpen ? "Ẩn CV đã lưu" : "Chọn CV đã lưu"}
                  </Button>
                </div>
                {savedOpen && (
                  <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
                    <Label htmlFor="batch-saved">CV đã lưu</Label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <select id="batch-saved" className="border-input focus-visible:ring-ring/50 h-9 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm focus-visible:ring-[3px] focus-visible:outline-none disabled:opacity-50"
                        value={savedId} disabled={saved.isLoading || saved.isError || !saved.data?.length}
                        onChange={event => setSavedId(event.target.value)}>
                        <option value="">{saved.isLoading ? "Đang tải CV…" : "Chọn CV"}</option>
                        {saved.data?.map(source => <option key={source.id} value={source.id}>{source.filename}</option>)}
                      </select>
                      <Button type="button" variant="outline" disabled={!savedId || !mayCreate} onClick={() => void act(async () => {
                        remember(await cvBatchApi.addExisting(await ensureBatch(), departmentId, savedId));
                        setSavedId("");
                      })}>Thêm CV đã lưu</Button>
                    </div>
                    {saved.isError && <p role="alert" className="text-sm text-destructive">Không tải được CV đã lưu.</p>}
                    {saved.isSuccess && !saved.data.length && <p className="text-sm text-muted-foreground">Chưa có CV đã lưu cho phạm vi này.</p>}
                  </div>
                )}
              </fieldset>
            </form>
          </CardContent>
        </Card>
      )}
      {notice && <Alert variant="destructive"><AlertCircle /><AlertDescription>{notice}</AlertDescription></Alert>}
      {batch && (
        <Card role="region" aria-label={draft ? "Tài liệu trong lô" : "Tiến độ lô"}>
          <CardHeader className="flex flex-wrap items-center justify-between">
            <CardTitle><h2>{draft ? "Tài liệu trong lô" : "Tiến độ lô"}</h2></CardTitle>
            <Button type="button" size="sm" variant="outline" disabled={locked} onClick={reset}>
              <Plus aria-hidden="true" /> Tạo lô khác
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3 rounded-lg border bg-muted/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p role="status" className="text-sm font-medium">
                  {draft ? `Chưa bắt đầu phân tích · Đã tải ${uploadedCvCount} CV`
                    : `${statusLabel(batch.status)} · Hoàn tất ${batch.counts.completed}/${batch.counts.total} · Lỗi ${batch.counts.failed}`}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Mô tả công việc</span>
                  <Badge variant={batch.jd?.status === "COMPLETED" ? "secondary" : "outline"}
                    className={batch.jd?.status === "COMPLETED" ? completedColor : "bg-card"}>
                    {batch.jd ? (draft && batch.jd.status === "QUEUED" ? "Đã tải lên" : statusLabel(batch.jd.status, batch.jd.errorCode)) : "Chưa có PDF"}
                  </Badge>
                </div>
              </div>
              {!draft && batch.counts.total > 0 && (
                <Progress aria-label="Tiến độ hồ sơ"
                  value={Math.min(100, (batch.counts.completed + batch.counts.failed) / batch.counts.total * 100)} />
              )}
              {!!batch.counts.reused && <p className="text-xs text-muted-foreground">Dùng lại dữ liệu trích xuất: {batch.counts.reused}</p>}
            </div>
            {batch.jd?.errorCode && <p className="text-sm text-destructive">Lỗi JD: {errors[batch.jd.errorCode] ?? batch.jd.errorCode}</p>}
            {batch.jd?.status === "FAILED" && batch.jd.sourceId && !draft && mayCreate && (
              <Button type="button" variant="outline" disabled={busy} onClick={() => void act(async () => {
                remember(await cvBatchApi.retry(batch.id, departmentId));
              })}>Thử lại JD</Button>
            )}
            <ul className="space-y-2">
              {batch.items.map(item => {
                const match = jdExtractionId && jdDetails.isPending ? undefined : getJdMatch(item, jdDetails.data);
                return (
                  <li key={item.id} className="rounded-lg border">
                    <div className="space-y-2 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                            <FileText className="size-4" aria-hidden="true" />
                          </span>
                          <h3 className="min-w-0 break-words text-sm font-medium">{item.filename}</h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={item.status === "FAILED" ? "destructive" : "secondary"}
                            className={item.status === "COMPLETED" ? completedColor : undefined}>
                            {item.status === "COMPLETED" && <Check aria-hidden="true" />}
                            {draft && item.status === "QUEUED" ? "Đã tải lên" : statusLabel(item.status, item.errorCode)}
                          </Badge>
                          {match && <Badge variant="secondary" className={match.color}>{match.label}</Badge>}
                          {item.assessment && (
                            <Button type="button" size="sm" variant="ghost" aria-expanded={openItem === item.id}
                              aria-label={`${openItem === item.id ? "Ẩn kết quả" : "Xem kết quả"} ${item.filename}`}
                              onClick={() => setOpenItem(openItem === item.id ? undefined : item.id)}>
                              {openItem === item.id ? "Ẩn kết quả" : "Xem kết quả"}
                              <ChevronDown className={openItem === item.id ? "rotate-180" : undefined} aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      </div>
                      {item.reused && <p className="text-sm text-muted-foreground">Dùng lại bản trích xuất đã lưu.</p>}
                      {item.errorCode && <p className="text-sm text-destructive">Lỗi hồ sơ: {errors[item.errorCode] ?? item.errorCode}</p>}
                      {item.status === "FAILED" && item.sourceId && !draft && mayCreate && (
                        <Button type="button" size="sm" variant="outline" disabled={busy}
                          onClick={() => void act(async () => { remember(await cvBatchApi.retry(batch.id, departmentId, item.id)); })}>
                          Thử lại {item.filename}
                        </Button>
                      )}
                    </div>
                    {openItem === item.id && <BatchResult key={item.id} item={item} jd={jdDetails.data} departmentId={departmentId} />}
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
      {!!id && !batch && !busy && <Button type="button" variant="outline" onClick={reset}>Tạo lô khác</Button>}
    </PageScaffold>
  );
}

export default function CvBatchPage() {
  const [search] = useSearchParams();
  if (search.get("mode") !== "single") return <BatchScreen />;
  return <CvScanPage />;
}
