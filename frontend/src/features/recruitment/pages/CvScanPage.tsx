import { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Alert, AlertDescription } from "@/shared/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { cvScanApi, type Assessment, type Evidence, type Kind, type Source } from "../api/cv-scan.api";
import { CvAiSettingsDialog } from "../components/CvAiSettingsDialog";
import { PdfFilePicker } from "../components/PdfFilePicker";

const labels = { CV: "Hồ sơ ứng viên", JD: "Mô tả công việc" };
const kinds: Kind[] = ["CV", "JD"];
const priorities: Record<string, string> = { REQUIRED: "Bắt buộc", PREFERRED: "Ưu tiên", UNCLEAR: "Chưa rõ mức độ" };
const decisions: Record<string, string> = {
  SUPPORTED: "Đạt",
  NOT_MET: "Chưa đạt ngưỡng",
  INSUFFICIENT_EVIDENCE: "Chưa đủ dẫn chứng",
};
const operators: Record<string, string> = { GTE: "≥", GT: ">", LTE: "≤", LT: "<", EQ: "=" };
const units: Record<string, string> = { MONTHS: "tháng", YEARS: "năm" };

function message(error: unknown, fallback: string) {
  return isAxiosError(error) && typeof error.response?.data?.detail === "string"
    ? error.response.data.detail : fallback;
}

export default function CvScanPage() {
  const { data: access, isLoading } = useCurrentAccess();
  const [department, setDepartment] = useState("");
  const [files, setFiles] = useState<Partial<Record<Kind, File>>>({});
  const [sources, setSources] = useState<Partial<Record<Kind, Source>>>({});
  const [errors, setErrors] = useState<Partial<Record<Kind, string>>>({});
  const [pending, setPending] = useState(false);
  const [assessment, setAssessment] = useState<Assessment>();
  const [assessmentError, setAssessmentError] = useState("");
  const [thresholdEdit, setThresholdEdit] = useState<{ criterionId: string; value: string }>();
  const [thresholdError, setThresholdError] = useState("");
  const [preview, setPreview] = useState<{ page: number; kind: Kind; url?: string; error?: string }>();
  const activePreview = useRef<{ request: AbortController; url?: string } | undefined>(undefined);

  function releasePreview() {
    activePreview.current?.request.abort();
    const url = activePreview.current?.url;
    if (url) URL.revokeObjectURL(url);
    activePreview.current = undefined;
  }

  useEffect(() => () => {
    const current = activePreview.current;
    current?.request.abort();
    if (current?.url) URL.revokeObjectURL(current.url);
  }, []);

  const create = access?.permissionScopes?.CV_SCAN_CREATE;
  const read = access?.permissionScopes?.CV_SCAN_READ;
  const canScan = access?.permissionCodes.includes("CV_SCAN_CREATE")
    && access.permissionCodes.includes("CV_SCAN_READ") && !!create && !!read;
  const global = create?.global && read?.global;
  const departmentIds = [...new Set(create?.global ? read?.departmentIds : create?.departmentIds)]
    .filter(id => read?.global || read?.departmentIds.includes(id));
  const departmentValue = department || (departmentIds.length === 1 ? String(departmentIds[0]) : "");
  const departmentId = global ? undefined : Number(departmentValue);
  const allowed = canScan && (global || (departmentId !== undefined
    && Number.isSafeInteger(departmentId) && departmentId > 0 && departmentIds.includes(departmentId)));

  function changeDepartment(value: string) {
    setDepartment(value);
    setSources({});
    setErrors({});
    setAssessment(undefined);
    setAssessmentError("");
    setThresholdEdit(undefined);
    setThresholdError("");
  }

  function changeFile(kind: Kind, file?: File) {
    setFiles(previous => ({ ...previous, [kind]: file }));
    setSources(previous => ({ ...previous, [kind]: undefined }));
    setErrors(previous => ({ ...previous, [kind]: undefined }));
    setAssessment(undefined);
    setAssessmentError("");
    setThresholdEdit(undefined);
    setThresholdError("");
  }

  async function extract() {
    if (!allowed || !files.CV || !files.JD) return;
    setPending(true);
    setErrors({});
    try {
      for (const kind of kinds) {
        const file = files[kind];
        if (sources[kind] || !file) continue;
        try {
          const source = await cvScanApi.extract(departmentId, kind, file);
          setSources(previous => ({ ...previous, [kind]: source }));
        } catch (error) {
          setErrors(previous => ({ ...previous, [kind]: message(error, "Không thể trích xuất PDF. Vui lòng thử lại.") }));
        }
      }
    } finally {
      setPending(false);
    }
  }

  async function assess() {
    if (!allowed || !sources.CV || !sources.JD) return;
    setPending(true);
    setAssessmentError("");
    try {
      setAssessment(await cvScanApi.assess(departmentId, sources.CV.id, sources.JD.id));
    } catch (error) {
      setAssessmentError(message(error, "Không thể đối chiếu hồ sơ. Vui lòng thử lại."));
    } finally {
      setPending(false);
    }
  }

  async function saveThreshold() {
    if (!allowed || !sources.JD || !thresholdEdit) return;
    const value = Number(thresholdEdit.value);
    if (thresholdEdit.value.trim() === "" || !Number.isInteger(value) || value < 0 || value > 2147483647) return;
    setPending(true);
    setThresholdError("");
    try {
      const revised = await cvScanApi.reviseThreshold(departmentId, sources.JD.id, thresholdEdit.criterionId, value);
      setSources(previous => ({ ...previous, JD: revised }));
      setAssessment(undefined);
      setAssessmentError("");
      setThresholdEdit(undefined);
    } catch (error) {
      setThresholdError(message(error, "Không thể cập nhật ngưỡng. Vui lòng thử lại."));
    } finally {
      setPending(false);
    }
  }

  async function openPage(source: Source, evidence: Evidence) {
    if (!allowed) return;
    releasePreview();
    const current: { request: AbortController; url?: string } = { request: new AbortController() };
    activePreview.current = current;
    const { page } = evidence;
    setPreview({ page, kind: source.kind });
    try {
      const blob = await cvScanApi.page(departmentId, source.sourceId, page, current.request.signal);
      if (!current.request.signal.aborted) {
        current.url = URL.createObjectURL(blob);
        setPreview({ page, kind: source.kind, url: current.url });
      }
    } catch (error) {
      if (!current.request.signal.aborted) {
        setPreview({ page, kind: source.kind, error: message(error, "Không thể mở trang PDF.") });
      }
    }
  }

  const evidenceLink = (source: Source, evidence: Evidence) => (
    <Button key={evidence.id} type="button" variant="link"
      className="h-auto max-w-full whitespace-normal px-0 text-left"
      onClick={() => void openPage(source, evidence)}>
      Trang {evidence.page} · {evidence.quote}
    </Button>
  );

  return (
    <PageScaffold
      title="Đối chiếu một CV và JD"
      description="Tải hai tệp PDF để xem tiêu chí tuyển dụng và bằng chứng từ hồ sơ."
      width="reading"
      pathName={{ "cv-scan": "Quét CV" }}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <CvAiSettingsDialog />
          <Button asChild variant="outline"><Link to="/cv-scan"><ArrowLeft aria-hidden="true" /> Quét CV theo lô</Link></Button>
        </div>
      }
    >
      {isLoading && <p role="status" className="text-sm text-muted-foreground">Đang tải quyền truy cập.</p>}
      {!isLoading && !canScan && (
        <Alert><AlertCircle /><AlertDescription>Bạn cần quyền tạo và đọc kết quả quét CV.</AlertDescription></Alert>
      )}
      {canScan && (
        <Card>
          <CardHeader><CardTitle><h2>Thêm tài liệu</h2></CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={event => { event.preventDefault(); void extract(); }}>
              <fieldset disabled={pending} className="min-w-0 space-y-4">
                {!global && departmentIds.length !== 1 && <div className="max-w-sm space-y-2">
                  <Label htmlFor="cv-department">Phòng ban</Label>
                  <select id="cv-department" className="border-input focus-visible:ring-ring/50 h-9 w-full rounded-md border bg-background px-3 text-sm focus-visible:ring-[3px] focus-visible:outline-none disabled:opacity-50"
                    value={departmentValue} onChange={event => changeDepartment(event.target.value)} required>
                    <option value="">Chọn phòng ban</option>
                    {departmentIds.map(id => (
                      <option key={id} value={id}>{access?.roleAssignments.find(role => role.departmentId === id)?.departmentName || `Phòng ban ${id}`}</option>
                    ))}
                  </select>
                </div>}
                <div className="grid gap-4 sm:grid-cols-2">
                  {kinds.map(kind => {
                    const file = files[kind];
                    return (
                      <div key={kind} className="min-w-0 space-y-2">
                        <PdfFilePicker id={`scan-${kind}`} label={`${labels[kind]} (PDF)`}
                          files={file ? [file] : []} disabled={!allowed || pending}
                          onChange={selection => changeFile(kind, selection[0])} />
                        {errors[kind] && <p role="alert" className="text-sm text-destructive">{errors[kind]}</p>}
                      </div>
                    );
                  })}
                </div>
                <div className="border-t pt-4">
                  <Button type="submit" disabled={!allowed || !files.CV || !files.JD || !!(sources.CV && sources.JD)}>
                    Trích xuất CV và JD
                  </Button>
                </div>
              </fieldset>
              {pending && <p role="status" className="mt-3 text-sm text-muted-foreground">Đang xử lý.</p>}
            </form>
          </CardContent>
        </Card>
      )}
      {kinds.map(kind => {
        const source = sources[kind];
        if (!source || !allowed) return null;
        return (
          <article key={kind} className="space-y-2 rounded-lg border p-4">
            <h2 className="font-semibold">{labels[kind]} đã trích xuất</h2>
            {!!source.ocrRequiredPages.length && <p>Cần OCR ở trang {source.ocrRequiredPages.join(", ")}.</p>}
            {source.payload.criteria?.map(criterion => (
              <div key={criterion.id} className="space-y-1">
                <p><span className="font-medium">{priorities[criterion.priority]}</span> · {criterion.description}</p>
                {typeof criterion.value === "number" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span>Ngưỡng đang dùng {operators[criterion.operator ?? ""] ?? criterion.operator}{" "}
                      {criterion.value} {units[criterion.unit ?? ""] ?? criterion.unit}</span>
                    {thresholdEdit?.criterionId === criterion.id ? (
                      <form className="flex flex-wrap items-center gap-2"
                        onSubmit={event => { event.preventDefault(); void saveThreshold(); }}>
                        <Input aria-label="Ngưỡng tiêu chí mới" className="w-28" type="number" min={0}
                          max={2147483647} step={1} required value={thresholdEdit.value} disabled={pending}
                          onChange={event => setThresholdEdit({ criterionId: criterion.id, value: event.target.value })} />
                        <Button type="submit" size="sm" disabled={pending}>Lưu ngưỡng</Button>
                        <Button type="button" size="sm" variant="ghost" disabled={pending}
                          onClick={() => { setThresholdEdit(undefined); setThresholdError(""); }}>Hủy</Button>
                      </form>
                    ) : (
                      <Button type="button" size="sm" variant="outline" disabled={pending}
                        onClick={() => {
                          setThresholdError("");
                          setThresholdEdit({ criterionId: criterion.id, value: String(criterion.value) });
                        }}>
                        Sửa ngưỡng
                      </Button>
                    )}
                    {thresholdEdit?.criterionId === criterion.id && thresholdError && <p role="alert">{thresholdError}</p>}
                  </div>
                )}
              </div>
            ))}
            {source.evidence.length ? (
              <ul>{source.evidence.map(evidence => <li key={evidence.id}>{evidenceLink(source, evidence)}</li>)}</ul>
            ) : <p>Chưa có dẫn chứng được xác minh.</p>}
          </article>
        );
      })}
      {allowed && sources.CV && sources.JD && (
        <section className="space-y-2">
          <Button onClick={() => void assess()} disabled={pending}>Đối chiếu tiêu chí</Button>
          {assessmentError && <p role="alert">{assessmentError}</p>}
          {assessment?.semanticPending && <p role="status">Đã có kết quả định lượng. Hãy thử lại để lấy kết quả định tính.</p>}
          {assessment && (
            <ul className="space-y-3">
              {assessment.results.map(result => {
                const criterion = sources.JD?.payload.criteria?.find(entry => entry.id === result.criterionId);
                const cv = sources.CV!;
                return (
                  <li className="rounded-lg border p-4" key={result.criterionId}>
                    <p className="font-medium">{criterion?.description || result.criterionId}</p>
                    <p>{decisions[result.status] || result.status}</p>
                    {result.observedMonths != null && <p>{result.observedMonths} tháng có dẫn chứng</p>}
                    <p>{result.reason}</p>
                    {cv.evidence.filter(evidence => result.evidenceIds.includes(evidence.id)).map(evidence => evidenceLink(cv, evidence))}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      <Dialog open={!!preview && !!allowed} onOpenChange={open => {
        if (!open) {
          releasePreview();
          setPreview(undefined);
        }
      }}>
        {preview && (
          <DialogContent className="sm:max-w-4xl">
            <DialogTitle>{labels[preview.kind]} · Trang {preview.page}</DialogTitle>
            <DialogDescription>Trang dẫn chứng từ PDF gốc.</DialogDescription>
            {preview.error ? <p role="alert">{preview.error}</p> : preview.url ? (
              <iframe title={`PDF trang ${preview.page}`} src={preview.url} className="h-[70vh] w-full rounded border" />
            ) : <p role="status">Đang tải trang PDF.</p>}
          </DialogContent>
        )}
      </Dialog>
    </PageScaffold>
  );
}
