import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Activity,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  FlaskConical,
  Gauge,
  History,
  ListChecks,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Sparkles,
  Terminal,
  XCircle,
} from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { testingApi } from "../api/testing.api";
import type {
  ExecutionMode,
  K6RunResponse,
  PlaywrightRunResponse,
  TestJobDetailResponse,
} from "../types/testing.types";

type StudioTab = "playwright" | "k6" | "history";

const DEFAULT_BASE_URL = "http://localhost:5173";
const DEFAULT_API_BASE_URL = "http://localhost:8090";

const SAMPLE_PLAYWRIGHT_SCRIPT = `import { test, expect } from '@playwright/test';

test('smoke check: target page loads without runtime errors', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  const targetUrl = process.env.BASE_URL || 'http://localhost:5173';
  const response = await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });

  expect(response, 'Expected an HTTP response from targetUrl').not.toBeNull();
  expect(response!.status()).toBeLessThan(400);
  await expect(page.locator('body')).toBeVisible();
  expect(pageErrors, 'Unexpected uncaught page errors').toEqual([]);
});
`;

const SAMPLE_K6_SCRIPT = `import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<2000'],
  },
};

export default function () {
  const BASE_URL = __ENV.BASE_URL || 'http://localhost:8090';
  const res = http.get(\`\${BASE_URL}/api/testing/health\`);
  check(res, {
    'status is 200': (r) => r.status === 200,
  });
  sleep(1);
}
`;

export default function TestingStudioPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<StudioTab>("playwright");
  const [selectedService, setSelectedService] = useState("");
  const [executionMode, setExecutionMode] = useState<ExecutionMode>("LOCAL");

  // Playwright state
  const [pwBaseUrl, setPwBaseUrl] = useState(DEFAULT_BASE_URL);
  const [targetRoutes, setTargetRoutes] = useState("/login");
  const [businessRules, setBusinessRules] = useState("");
  const [inspectLiveUi, setInspectLiveUi] = useState(true);
  const [pwScript, setPwScript] = useState(SAMPLE_PLAYWRIGHT_SCRIPT);
  const [pwJobId, setPwJobId] = useState<number | null>(null);
  const [pwCases, setPwCases] = useState<string[]>([]);
  const [pwModel, setPwModel] = useState<string | null>(null);
  const [pwLiveUiUsed, setPwLiveUiUsed] = useState(false);
  const [pwResult, setPwResult] = useState<PlaywrightRunResponse | null>(null);

  // k6 state
  const [k6BaseUrl, setK6BaseUrl] = useState(DEFAULT_API_BASE_URL);
  const [curlCommand, setCurlCommand] = useState("");
  const [httpMethod, setHttpMethod] = useState("GET");
  const [endpointPath, setEndpointPath] = useState("/api/testing/health");
  const [headersJson, setHeadersJson] = useState("{}");
  const [bodyJson, setBodyJson] = useState("");
  const [vus, setVus] = useState(5);
  const [durationSeconds, setDurationSeconds] = useState(10);
  const [k6Script, setK6Script] = useState(SAMPLE_K6_SCRIPT);
  const [k6JobId, setK6JobId] = useState<number | null>(null);
  const [k6Model, setK6Model] = useState<string | null>(null);
  const [k6Result, setK6Result] = useState<K6RunResponse | null>(null);

  // History state
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);

  const servicesQuery = useQuery({
    queryKey: ["testing-studio", "services"],
    queryFn: testingApi.getServices,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const jobsQuery = useQuery({
    queryKey: ["testing-studio", "jobs"],
    queryFn: testingApi.listJobs,
    enabled: activeTab === "history",
    staleTime: 10_000,
    refetchOnWindowFocus: false,
  });

  const jobDetailQuery = useQuery({
    queryKey: ["testing-studio", "job", selectedJobId],
    queryFn: () => testingApi.getJobDetail(selectedJobId!),
    enabled: activeTab === "history" && selectedJobId != null,
    refetchOnWindowFocus: false,
  });

  const generatePwMutation = useMutation({
    mutationFn: testingApi.generatePlaywright,
    onSuccess: (data) => {
      setPwJobId(data.jobId);
      setPwScript(data.scriptContent);
      setPwCases(data.testCases ?? []);
      setPwModel(data.model);
      setPwLiveUiUsed(data.liveUiInspected);
      setPwResult(null);
      queryClient.invalidateQueries({ queryKey: ["testing-studio", "jobs"] });
      toast.success(
        `Đã tạo Job #${data.jobId} (WAITING_APPROVAL)${data.liveUiInspected ? " kèm Live UI DOM Snapshot" : ""}.`,
      );
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể sinh Playwright script bằng Gemini."));
    },
  });

  const runPwDirectMutation = useMutation({
    mutationFn: testingApi.runPlaywright,
    onSuccess: (data) => {
      setPwResult(data);
      if (data.status === "PASSED") {
        toast.success(`Playwright PASSED in ${data.durationMs} ms`);
      } else {
        toast.error(`Playwright FAILED (${data.durationMs} ms)`);
      }
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể chạy Playwright test."));
    },
  });

  const generateK6Mutation = useMutation({
    mutationFn: testingApi.generateK6,
    onSuccess: (data) => {
      setK6JobId(data.jobId);
      setK6Script(data.scriptContent);
      setVus(data.vus);
      setDurationSeconds(data.durationSeconds);
      setK6Model(data.model);
      setK6Result(null);
      queryClient.invalidateQueries({ queryKey: ["testing-studio", "jobs"] });
      toast.success(`Đã tạo k6 Job #${data.jobId} (WAITING_APPROVAL).`);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể sinh k6 script bằng Gemini."));
    },
  });

  const runK6DirectMutation = useMutation({
    mutationFn: testingApi.runK6,
    onSuccess: (data) => {
      setK6Result(data);
      if (data.status === "PASSED") {
        toast.success(`k6 PASSED (${data.rps ?? 0} RPS, p95=${data.p95Ms ?? "-"}ms)`);
      } else {
        toast.error(`k6 FAILED (${data.durationMs} ms)`);
      }
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Không thể chạy k6 test."));
    },
  });

  const approveJobMutation = useMutation({
    mutationFn: ({
      jobId,
      editedScript,
      vusOverride,
      durationOverride,
    }: {
      jobId: number;
      editedScript: string;
      vusOverride?: number;
      durationOverride?: number;
    }) =>
      testingApi.approveAndRunJob(jobId, {
        editedScript,
        executionMode,
        vus: vusOverride,
        durationSeconds: durationOverride,
      }),
    onSuccess: (detail: TestJobDetailResponse) => {
      queryClient.invalidateQueries({ queryKey: ["testing-studio", "jobs"] });
      queryClient.setQueryData(["testing-studio", "job", detail.id], detail);
      const latest = detail.results[0];
      if (!latest) return;

      if (detail.testType === "PLAYWRIGHT") {
        setPwJobId(null);
        setPwResult({
          status: latest.status === "PASSED" ? "PASSED" : "FAILED",
          durationMs: latest.durationMs,
          logs: latest.logs,
        });
      } else {
        setK6JobId(null);
        setK6Result({
          status: latest.status === "PASSED" ? "PASSED" : "FAILED",
          durationMs: latest.durationMs,
          vus: detail.vus ?? vus,
          durationSeconds: detail.durationSeconds ?? durationSeconds,
          p95Ms: latest.p95Ms,
          rps: latest.rps,
          errorRate: latest.errorRate,
          summaryJson: latest.summaryJson,
          logs: latest.logs,
        });
      }

      if (latest.status === "PASSED") {
        toast.success(`Job #${detail.id} Approved & PASSED (${latest.durationMs} ms)`);
      } else {
        toast.error(`Job #${detail.id} Approved & FAILED (${latest.durationMs} ms)`);
      }
    },
    onError: (error) => {
      toast.error(
        getApiErrorMessage(
          error,
          "Không thể Approve & Run (yêu cầu quyền ADMIN hoặc MASTER_TRAINER).",
        ),
      );
    },
  });

  const services = servicesQuery.data ?? [];
  const isBusy =
    generatePwMutation.isPending ||
    runPwDirectMutation.isPending ||
    generateK6Mutation.isPending ||
    runK6DirectMutation.isPending ||
    approveJobMutation.isPending;

  const handleCopy = async (text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Đã sao chép logs.");
    } catch {
      toast.error("Không thể sao chép.");
    }
  };

  return (
    <MainLayout pathName={{ page: "Testing Studio" }}>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 pb-10">
        {/* Header & Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-5 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-foreground">
                Testing Studio
              </h1>
              <p className="text-xs text-muted-foreground">
                Playwright E2E + k6 Load Testing + Gemini AI + Docker Sandbox + RBAC Audit
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-full border bg-muted/40 p-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab("playwright")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition ${
                  activeTab === "playwright"
                    ? "bg-background font-semibold text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Play className="h-3.5 w-3.5 text-blue-600" />
                Playwright E2E
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("k6")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition ${
                  activeTab === "k6"
                    ? "bg-background font-semibold text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Gauge className="h-3.5 w-3.5 text-amber-600" />
                k6 Load Test
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("history")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition ${
                  activeTab === "history"
                    ? "bg-background font-semibold text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <History className="h-3.5 w-3.5 text-violet-600" />
                Jobs &amp; Audit
              </button>
            </div>

            <select
              aria-label="Execution Mode"
              value={executionMode}
              onChange={(e) => setExecutionMode(e.target.value as ExecutionMode)}
              className="h-9 rounded-xl border border-input bg-background px-3 text-xs font-medium text-foreground"
            >
              <option value="LOCAL">Runner: Local Host</option>
              <option value="DOCKER">Runner: Docker Sandbox (--rm)</option>
            </select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-xl"
              onClick={() => servicesQuery.refetch()}
              disabled={servicesQuery.isFetching || isBusy}
            >
              <RefreshCw
                className={`mr-1.5 h-3.5 w-3.5 ${servicesQuery.isFetching ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        </div>

        {/* PLAYWRIGHT E2E TAB */}
        {activeTab === "playwright" && (
          <>
            <div className="grid grid-cols-1 gap-4 rounded-2xl border bg-card p-5 shadow-xs md:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="pw-service-select"
                  className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  <Server className="h-3.5 w-3.5" />
                  Active Eureka Services ({services.length})
                </label>
                <select
                  id="pw-service-select"
                  value={selectedService}
                  onChange={(e) => setSelectedService(e.target.value)}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
                >
                  <option value="">
                    {servicesQuery.isLoading
                      ? "Loading active services..."
                      : "-- Select an active service (optional) --"}
                  </option>
                  {services.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="pw-base-url"
                  className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Target Base URL
                </label>
                <Input
                  id="pw-base-url"
                  value={pwBaseUrl}
                  onChange={(e) => setPwBaseUrl(e.target.value)}
                  placeholder="http://localhost:5173"
                  className="h-10 rounded-xl font-mono text-sm"
                />
              </div>
            </div>

            <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-violet-600" />
                  <h2 className="text-sm font-bold text-foreground">
                    AI Playwright Generator (Gemini + Live UI Inspector)
                  </h2>
                  {pwModel && (
                    <span className="rounded-full bg-violet-100 px-2.5 py-0.5 font-mono text-[11px] font-medium text-violet-700">
                      {pwModel}
                    </span>
                  )}
                  {pwLiveUiUsed && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                      <Eye className="h-3 w-3" />
                      Live UI Snapshot Used
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={inspectLiveUi}
                      onChange={(e) => setInspectLiveUi(e.target.checked)}
                    />
                    Inspect Live UI DOM
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="rounded-xl border-violet-300 bg-violet-50/70 text-violet-700 hover:bg-violet-100"
                    disabled={isBusy}
                    onClick={() => {
                      if (!businessRules.trim()) {
                        toast.error("Vui lòng nhập Business Rules.");
                        return;
                      }
                      generatePwMutation.mutate({
                        baseUrl: pwBaseUrl.trim(),
                        serviceName: selectedService || undefined,
                        targetRoutes: targetRoutes.trim() || undefined,
                        businessRules: businessRules.trim(),
                        inspectLiveUi,
                      });
                    }}
                  >
                    {generatePwMutation.isPending ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        Inspecting &amp; Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                        Generate Draft
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="flex flex-col gap-1.5 md:col-span-4">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Target Routes
                  </label>
                  <Input
                    value={targetRoutes}
                    onChange={(e) => setTargetRoutes(e.target.value)}
                    placeholder="/login, /forum"
                    className="h-10 rounded-xl font-mono text-sm"
                  />
                </div>
                <div className="flex flex-col gap-1.5 md:col-span-8">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Business Rules / Test Scenarios
                  </label>
                  <textarea
                    rows={3}
                    value={businessRules}
                    onChange={(e) => setBusinessRules(e.target.value)}
                    placeholder="Mô tả các luồng Happy / Unhappy / Validation cần test..."
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground"
                  />
                </div>
              </div>

              {pwJobId != null && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-900">
                  <span>
                    <strong>Job #{pwJobId} (WAITING_APPROVAL):</strong> Kiểm tra/sửa script bên dưới rồi bấm{" "}
                    <strong>Approve &amp; Run</strong> (yêu cầu role ADMIN hoặc MASTER_TRAINER).
                  </span>
                </div>
              )}

              {pwCases.length > 0 && (
                <div className="rounded-xl border bg-muted/20 p-3.5">
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold">
                    <ListChecks className="h-3.5 w-3.5 text-violet-600" />
                    Generated Test Cases ({pwCases.length})
                  </p>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                    {pwCases.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="flex flex-col overflow-hidden rounded-2xl border bg-card shadow-xs lg:col-span-7">
                <div className="flex items-center justify-between border-b bg-muted/30 px-4 py-2.5">
                  <span className="font-mono text-xs font-semibold">temp-test.spec.ts</span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 rounded-lg px-2.5 text-xs"
                      disabled={isBusy}
                      onClick={() => {
                        setPwScript(SAMPLE_PLAYWRIGHT_SCRIPT);
                        setPwJobId(null);
                        setPwCases([]);
                      }}
                    >
                      <RotateCcw className="mr-1 h-3.5 w-3.5" />
                      Reset
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className={`h-8 rounded-xl px-3.5 text-xs font-semibold text-white ${
                        pwJobId != null
                          ? "bg-emerald-600 hover:bg-emerald-700"
                          : "bg-blue-600 hover:bg-blue-700"
                      }`}
                      disabled={isBusy}
                      onClick={() => {
                        if (pwJobId != null) {
                          approveJobMutation.mutate({ jobId: pwJobId, editedScript: pwScript });
                        } else {
                          runPwDirectMutation.mutate({
                            baseUrl: pwBaseUrl.trim(),
                            scriptContent: pwScript,
                            executionMode,
                          });
                        }
                      }}
                    >
                      {runPwDirectMutation.isPending || approveJobMutation.isPending ? (
                        <>
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          Running...
                        </>
                      ) : pwJobId != null ? (
                        <>
                          <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                          Approve &amp; Run
                        </>
                      ) : (
                        <>
                          <Play className="mr-1.5 h-3.5 w-3.5" />
                          Run Playwright
                        </>
                      )}
                    </Button>
                  </div>
                </div>
                <textarea
                  value={pwScript}
                  onChange={(e) => setPwScript(e.target.value)}
                  spellCheck={false}
                  className="min-h-[400px] w-full flex-1 resize-y bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:outline-none"
                />
              </div>

              <div className="flex flex-col overflow-hidden rounded-2xl border bg-card shadow-xs lg:col-span-5">
                <div className="flex items-center justify-between border-b bg-muted/30 px-4 py-2.5">
                  <span className="flex items-center gap-1.5 text-xs font-semibold">
                    <Terminal className="h-4 w-4 text-muted-foreground" />
                    Playwright Result
                  </span>
                  {pwResult?.logs && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => handleCopy(pwResult.logs)}
                    >
                      <Copy className="mr-1 h-3.5 w-3.5" />
                      Copy
                    </Button>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-3 p-4">
                  {!pwResult ? (
                    <div className="py-16 text-center text-xs text-muted-foreground">
                      Chưa có kết quả chạy Playwright.
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between rounded-xl border bg-muted/20 px-3.5 py-2.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                            pwResult.status === "PASSED"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {pwResult.status === "PASSED" ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" />
                          )}
                          {pwResult.status}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                          <Clock className="h-3.5 w-3.5" />
                          {pwResult.durationMs} ms
                        </span>
                      </div>
                      <pre className="max-h-[360px] flex-1 overflow-auto rounded-xl bg-slate-950 p-3.5 font-mono text-[11px] whitespace-pre-wrap break-words text-slate-200">
                        {pwResult.logs || "(No output)"}
                      </pre>
                    </>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* K6 LOAD TEST TAB */}
        {activeTab === "k6" && (
          <>
            <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Gauge className="h-4 w-4 text-amber-600" />
                  <h2 className="text-sm font-bold">k6 Load Test Generator (Gemini + Hard Caps)</h2>
                  {k6Model && (
                    <span className="rounded-full bg-violet-100 px-2.5 py-0.5 font-mono text-[11px] font-medium text-violet-700">
                      {k6Model}
                    </span>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl border-amber-300 bg-amber-50/70 text-amber-800 hover:bg-amber-100"
                  disabled={isBusy}
                  onClick={() =>
                    generateK6Mutation.mutate({
                      baseUrl: k6BaseUrl.trim(),
                      serviceName: selectedService || undefined,
                      curlCommand: curlCommand.trim() || undefined,
                      httpMethod,
                      endpointPath: endpointPath.trim(),
                      headersJson,
                      bodyJson: bodyJson.trim() || undefined,
                      vus,
                      durationSeconds,
                    })
                  }
                >
                  {generateK6Mutation.isPending ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Generating k6...
                    </>
                  ) : (
                    <>
                      <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                      Generate k6 Script
                    </>
                  )}
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="flex flex-col gap-1.5 md:col-span-5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Target Base URL
                  </label>
                  <Input
                    value={k6BaseUrl}
                    onChange={(e) => setK6BaseUrl(e.target.value)}
                    className="h-10 rounded-xl font-mono text-sm"
                  />
                </div>
                <div className="flex flex-col gap-1.5 md:col-span-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Method
                  </label>
                  <select
                    value={httpMethod}
                    onChange={(e) => setHttpMethod(e.target.value)}
                    className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
                  >
                    <option value="GET">GET</option>
                    <option value="POST">POST</option>
                    <option value="PUT">PUT</option>
                    <option value="DELETE">DELETE</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1.5 md:col-span-3">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Endpoint Path
                  </label>
                  <Input
                    value={endpointPath}
                    onChange={(e) => setEndpointPath(e.target.value)}
                    className="h-10 rounded-xl font-mono text-sm"
                  />
                </div>
                <div className="flex flex-col gap-1.5 md:col-span-1">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    VUs (≤50)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    value={vus}
                    onChange={(e) => setVus(Number(e.target.value))}
                    className="h-10 rounded-xl text-sm"
                  />
                </div>
                <div className="flex flex-col gap-1.5 md:col-span-1">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Sec (≤120)
                  </label>
                  <Input
                    type="number"
                    min={5}
                    max={120}
                    value={durationSeconds}
                    onChange={(e) => setDurationSeconds(Number(e.target.value))}
                    className="h-10 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Hoặc dán cURL (tự ẩn Bearer token / password trước khi gửi AI)
                  </label>
                  <textarea
                    rows={3}
                    value={curlCommand}
                    onChange={(e) => setCurlCommand(e.target.value)}
                    placeholder="curl -X GET http://localhost:8090/api/forum/questions"
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Headers JSON
                    </label>
                    <textarea
                      rows={3}
                      value={headersJson}
                      onChange={(e) => setHeadersJson(e.target.value)}
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Body JSON
                    </label>
                    <textarea
                      rows={3}
                      value={bodyJson}
                      onChange={(e) => setBodyJson(e.target.value)}
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              {k6JobId != null && (
                <div className="rounded-xl border border-amber-300 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-900">
                  <strong>k6 Job #{k6JobId} (WAITING_APPROVAL):</strong> Kiểm tra script bên dưới rồi bấm{" "}
                  <strong>Approve &amp; Run k6</strong>.
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="flex flex-col overflow-hidden rounded-2xl border bg-card shadow-xs lg:col-span-7">
                <div className="flex items-center justify-between border-b bg-muted/30 px-4 py-2.5">
                  <span className="font-mono text-xs font-semibold">temp-load.js</span>
                  <Button
                    type="button"
                    size="sm"
                    className={`h-8 rounded-xl px-3.5 text-xs font-semibold text-white ${
                      k6JobId != null
                        ? "bg-emerald-600 hover:bg-emerald-700"
                        : "bg-amber-600 hover:bg-amber-700"
                    }`}
                    disabled={isBusy}
                    onClick={() => {
                      if (k6JobId != null) {
                        approveJobMutation.mutate({
                          jobId: k6JobId,
                          editedScript: k6Script,
                          vusOverride: vus,
                          durationOverride: durationSeconds,
                        });
                      } else {
                        runK6DirectMutation.mutate({
                          baseUrl: k6BaseUrl.trim(),
                          scriptContent: k6Script,
                          vus,
                          durationSeconds,
                          executionMode,
                        });
                      }
                    }}
                  >
                    {runK6DirectMutation.isPending || approveJobMutation.isPending ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        Running k6...
                      </>
                    ) : k6JobId != null ? (
                      <>
                        <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                        Approve &amp; Run k6
                      </>
                    ) : (
                      <>
                        <Play className="mr-1.5 h-3.5 w-3.5" />
                        Run k6 Load Test
                      </>
                    )}
                  </Button>
                </div>
                <textarea
                  value={k6Script}
                  onChange={(e) => setK6Script(e.target.value)}
                  spellCheck={false}
                  className="min-h-[380px] w-full flex-1 resize-y bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:outline-none"
                />
              </div>

              <div className="flex flex-col overflow-hidden rounded-2xl border bg-card shadow-xs lg:col-span-5">
                <div className="flex items-center justify-between border-b bg-muted/30 px-4 py-2.5">
                  <span className="flex items-center gap-1.5 text-xs font-semibold">
                    <Activity className="h-4 w-4 text-amber-600" />
                    k6 Summary Metrics
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-3 p-4">
                  {!k6Result ? (
                    <div className="py-16 text-center text-xs text-muted-foreground">
                      Chưa có kết quả chạy k6.
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="rounded-xl border bg-muted/20 p-3 text-center">
                          <p className="text-[11px] text-muted-foreground">p95 Latency</p>
                          <p className="text-sm font-bold tabular-nums">
                            {k6Result.p95Ms != null ? `${k6Result.p95Ms} ms` : "-"}
                          </p>
                        </div>
                        <div className="rounded-xl border bg-muted/20 p-3 text-center">
                          <p className="text-[11px] text-muted-foreground">RPS</p>
                          <p className="text-sm font-bold tabular-nums">
                            {k6Result.rps != null ? k6Result.rps : "-"}
                          </p>
                        </div>
                        <div className="rounded-xl border bg-muted/20 p-3 text-center">
                          <p className="text-[11px] text-muted-foreground">Error Rate</p>
                          <p className="text-sm font-bold tabular-nums">
                            {k6Result.errorRate != null
                              ? `${(k6Result.errorRate * 100).toFixed(2)}%`
                              : "-"}
                          </p>
                        </div>
                      </div>
                      <pre className="max-h-[300px] flex-1 overflow-auto rounded-xl bg-slate-950 p-3.5 font-mono text-[11px] whitespace-pre-wrap break-words text-slate-200">
                        {k6Result.logs || "(No output)"}
                      </pre>
                    </>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* JOB HISTORY & AUDIT TAB */}
        {activeTab === "history" && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="flex flex-col gap-2 rounded-2xl border bg-card p-4 shadow-xs lg:col-span-5">
              <div className="flex items-center justify-between pb-2">
                <h2 className="text-sm font-bold">Recent Test Jobs</h2>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => jobsQuery.refetch()}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </Button>
              </div>
              {jobsQuery.isLoading ? (
                <p className="py-8 text-center text-xs text-muted-foreground">Loading jobs...</p>
              ) : (jobsQuery.data ?? []).length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  Chưa có job nào được lưu trong testing-db.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {(jobsQuery.data ?? []).map((job) => (
                    <button
                      key={job.id}
                      type="button"
                      onClick={() => setSelectedJobId(job.id)}
                      className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition ${
                        selectedJobId === job.id
                          ? "border-blue-400 bg-blue-50/50 dark:bg-blue-950/30"
                          : "hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">
                          #{job.id} · {job.testType}
                        </span>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold">
                          {job.status}
                        </span>
                      </div>
                      <span className="truncate font-mono text-[11px] text-muted-foreground">
                        {job.baseUrl}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        By {job.createdByEmail}
                        {job.approvedByEmail ? ` · Approved by ${job.approvedByEmail}` : ""}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-xs lg:col-span-7">
              {selectedJobId == null ? (
                <p className="py-16 text-center text-xs text-muted-foreground">
                  Chọn một job bên trái để xem chi tiết AI Draft vs Edited Script và Audit Logs.
                </p>
              ) : jobDetailQuery.isLoading ? (
                <p className="py-16 text-center text-xs text-muted-foreground">Loading detail...</p>
              ) : jobDetailQuery.data ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                    <div>
                      <h3 className="text-sm font-bold">
                        Job #{jobDetailQuery.data.id} ({jobDetailQuery.data.testType})
                      </h3>
                      <p className="font-mono text-xs text-muted-foreground">
                        {jobDetailQuery.data.baseUrl}
                      </p>
                    </div>
                    <span className="rounded-full bg-muted px-3 py-1 text-xs font-bold">
                      {jobDetailQuery.data.status}
                    </span>
                  </div>

                  <div>
                    <h4 className="mb-1.5 text-xs font-semibold uppercase text-muted-foreground">
                      Audit Trail ({jobDetailQuery.data.auditLogs.length})
                    </h4>
                    <div className="space-y-1.5">
                      {jobDetailQuery.data.auditLogs.map((a) => (
                        <div
                          key={a.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-1.5 text-xs"
                        >
                          <span>
                            <strong>{a.action}</strong> — {a.details}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {a.actorEmail} ({a.actorRole})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-1.5 text-xs font-semibold uppercase text-muted-foreground">
                      Final Edited Script
                    </h4>
                    <pre className="max-h-[240px] overflow-auto rounded-xl bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
                      {jobDetailQuery.data.editedScript || "(empty)"}
                    </pre>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
