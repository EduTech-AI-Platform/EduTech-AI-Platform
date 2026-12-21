import { monitoringConfigApi } from "@/features/testmanagement/api/monitoring-config.api";
import { assessmentApi } from "@/features/testmanagement/api/assessment.api";
import { AssessmentStatusBadge } from "@/features/testmanagement/components/AssessmentStatusBadge";
import {
  MONITORING_VIOLATION_LEVELS,
  type MonitoringConfigForm,
  type ViolationLevel,
} from "@/features/testmanagement/types";
import type { MonitoringConfigCreateRequest, MonitoringConfigResponse, MonitoringConfigUpdateRequest } from "@/features/testmanagement/types/monitoring_config";
import {
  getMonitoringConfigErrorMessage,
  isValidAssessmentUuid,
  toMonitoringConfigForm,
  toMonitoringConfigRequest,
} from "@/features/testmanagement/utils/monitoring-config.utils";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  ClipboardCheck,
  Camera,
  Clock3,
  FileText,
  Fingerprint,
  ListChecks,
  MonitorX,
  ShieldCheck,
} from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

const createInitialForm = (assessmentId: string): MonitoringConfigForm => ({
  assessmentId,
  enabled: true,
  noticeContent: "",
  responsibleUserId: "",
  totalViolationLevelThresholds: { LOW: "1", MEDIUM: "2", HIGH: "3", CRITICAL: "5" },
  pauseAtLevel: "HIGH",
  faceVerificationIntervalSeconds: "5",
  rules: [
    { anomalyType: "SCREEN_EXIT", enabled: true },
    { anomalyType: "COPY_PASTE", enabled: false },
    { anomalyType: "MULTIPLE_FACES", enabled: false },
    { anomalyType: "FACE_MISSING", enabled: false },
    { anomalyType: "HEAD_TURN", enabled: false },
    { anomalyType: "FACE_MISMATCH", enabled: false },
  ],
  permissions: [],
});

const levelStyles: Record<ViolationLevel, string> = {
  LOW: "border-emerald-200 bg-emerald-50 text-emerald-800",
  MEDIUM: "border-amber-200 bg-amber-50 text-amber-800",
  HIGH: "border-orange-200 bg-orange-50 text-orange-800",
  CRITICAL: "border-rose-200 bg-rose-50 text-rose-800",
};

function NumberedHeading({ number, title }: { number: number; title: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{number}</span>
      <div className="min-w-0">
        <h2 className="text-base font-semibold leading-6">{title}</h2>
      </div>
    </div>
  );
}

function SettingRow({
  icon,
  title,
  checked,
  onCheckedChange,
  id,
}: {
  icon: ReactNode;
  title: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id: string;
}) {
  return (
    <button
      id={id}
      type="button"
      aria-label={`${title}: ${checked ? "On" : "Off"}`}
      aria-pressed={checked}
      onClick={() => onCheckedChange(!checked)}
      className={`flex min-h-40 w-full flex-col items-stretch rounded-xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${checked
          ? "border-sky-800 bg-sky-700 text-white shadow-sm"
          : "border-slate-200 bg-slate-100 text-slate-600 hover:border-slate-300 hover:bg-slate-200"
        }`}
    >
      <span className={`self-start text-[10px] font-bold leading-none tracking-widest ${checked ? "text-white/85" : "text-slate-400"}`}>
        {checked ? "ON" : "OFF"}
      </span>
      <span className={`my-auto flex size-20 self-center items-center justify-center rounded-2xl ${checked ? "bg-white/15 text-white" : "bg-white text-slate-500"}`}>
        <span className="flex size-14 items-center justify-center [&_svg]:size-10">{icon}</span>
      </span>
      <span className="pt-3 text-center text-base font-semibold leading-tight text-current">{title}</span>
    </button>
  );
}

function SharedLevelThresholdsSetting({
  id,
  thresholds,
  disabled,
  onThresholdChange,
}: {
  id: string;
  thresholds: Record<ViolationLevel, string>;
  disabled: boolean;
  onThresholdChange: (level: ViolationLevel, value: string) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {MONITORING_VIOLATION_LEVELS.map((level) => (
        <div key={level} className={`space-y-2 rounded-lg border p-2.5 ${levelStyles[level]}`}>
          <div className="flex items-center justify-center gap-2 text-[11px] font-bold">
            <span className="size-1.5 rounded-full bg-current" />{level}
          </div>
          <Input
            id={`${id}-${level.toLowerCase()}`}
            aria-label={`${level} Total Violations threshold`}
            type="number"
            min={1}
            max={1_000_000}
            step={1}
            value={thresholds[level]}
            onChange={(event) => onThresholdChange(level, event.target.value)}
            className="h-9 border-primary/10 bg-white text-center text-sm font-medium text-foreground"
            disabled={disabled}
          />
          <p className="text-center text-[10px] text-foreground/80">violation(s)</p>
        </div>
      ))}
    </div>
  );
}

export default function MonitoringConfigCreatePage() {
  const navigate = useNavigate();
  const { configId } = useParams<{ configId?: string }>();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const isEditMode = Boolean(configId);
  const [form, setForm] = useState(() => createInitialForm(searchParams.get("assessmentId") ?? ""));
  const [loadedEditConfigId, setLoadedEditConfigId] = useState<string | null>(null);
  const assessmentId = form.assessmentId.trim();
  const isAssessmentIdValid = isValidAssessmentUuid(assessmentId);
  const screenExitRule = form.rules.find((rule) => rule.anomalyType === "SCREEN_EXIT");
  const copyPasteRule = form.rules.find((rule) => rule.anomalyType === "COPY_PASTE");
  const faceVerificationRule = form.rules.find((rule) => rule.anomalyType === "FACE_MISMATCH");
  const faceFocusAnomalies = ["MULTIPLE_FACES", "FACE_MISSING", "HEAD_TURN"] as const;
  const faceFocusEnabled = faceFocusAnomalies.some((anomalyType) =>
    form.rules.some((rule) => rule.anomalyType === anomalyType && rule.enabled),
  );

  const assessmentQuery = useQuery({
    queryKey: ["monitoring-assessment", assessmentId],
    queryFn: async () => {
      const assessment = await assessmentApi.getById(assessmentId);
      if (!assessment?.id || assessment.id.toLowerCase() !== assessmentId.toLowerCase()) {
        throw new Error("The selected assessment was not found or is not available to this account.");
      }
      return assessment;
    },
    enabled: isAssessmentIdValid,
    retry: false,
  });

  const editConfigQuery = useQuery({
    queryKey: ["monitoring-config-edit", configId],
    queryFn: () => monitoringConfigApi.getById(configId!),
    enabled: Boolean(configId),
    retry: false,
  });

  useEffect(() => {
    const config = editConfigQuery.data;
    if (!config || loadedEditConfigId === config.id) return;
    setForm(toMonitoringConfigForm(config));
    setLoadedEditConfigId(config.id);
  }, [editConfigQuery.data, loadedEditConfigId]);

  const existingConfigQuery = useQuery({
    queryKey: ["monitoring-config-for-assessment", assessmentId],
    queryFn: async () => {
      const response = await monitoringConfigApi.getAll({ assessmentId, page: 0, size: 1 });
      return response.content.find((config) => config.assessmentId.toLowerCase() === assessmentId.toLowerCase()) ?? null;
    },
    enabled: isAssessmentIdValid && !isEditMode,
    retry: false,
  });

  const handleConfigSaved = (savedConfig: MonitoringConfigResponse) => {
    toast.success(isEditMode ? "Anti-Cheat configuration updated." : "Anti-Cheat configuration saved.");
    queryClient.setQueryData(["monitoring-config-for-assessment", savedConfig.assessmentId], savedConfig);
    void queryClient.invalidateQueries({ queryKey: ["monitoring-assessments"] });
    void queryClient.invalidateQueries({ queryKey: ["monitoring-configs-for-assessments"] });
    void queryClient.invalidateQueries({ queryKey: ["monitoring-config-edit", savedConfig.id] });
    const antiCheatStatus = savedConfig.enabled && savedConfig.isActive ? "ENABLED" : "NOT_ENABLED";
    navigate(`/monitoring-configs?antiCheatStatus=${antiCheatStatus}`);
  };

  const createMutation = useMutation({
    mutationFn: (request: MonitoringConfigCreateRequest) => monitoringConfigApi.create(request),
    onSuccess: handleConfigSaved,
    onError: (error: unknown) => {
      const status = typeof error === "object" && error !== null && "response" in error
        ? (error as { response?: { status?: number } }).response?.status
        : undefined;
      if (status === 409) {
        void queryClient.invalidateQueries({ queryKey: ["monitoring-config-for-assessment", assessmentId] });
      }
      toast.error(getMonitoringConfigErrorMessage(error, "Could not save the Anti-Cheat configuration. Please try again."));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, request }: { id: string; request: MonitoringConfigUpdateRequest }) => monitoringConfigApi.update(id, request),
    onSuccess: handleConfigSaved,
    onError: (error: unknown) => {
      toast.error(getMonitoringConfigErrorMessage(error, "Could not update the Anti-Cheat configuration. Please try again."));
    },
  });

  const updateForm = <K extends keyof MonitoringConfigForm>(key: K, value: MonitoringConfigForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const updateScreenExitRule = (patch: Partial<NonNullable<typeof screenExitRule>>) => {
    setForm((current) => ({
      ...current,
      rules: current.rules.map((rule) => rule.anomalyType === "SCREEN_EXIT" ? { ...rule, ...patch } : rule),
      ...(patch.enabled === false ? { pauseAtLevel: "" as const } : {}),
    }));
  };

  const updateCopyPasteRule = (patch: Partial<NonNullable<typeof copyPasteRule>>) => {
    setForm((current) => ({
      ...current,
      rules: current.rules.map((rule) => rule.anomalyType === "COPY_PASTE" ? { ...rule, ...patch } : rule),
    }));
  };

  const updateFaceFocusRules = (enabled: boolean) => {
    setForm((current) => ({
      ...current,
      rules: current.rules.map((rule) => faceFocusAnomalies.includes(rule.anomalyType as (typeof faceFocusAnomalies)[number])
        ? { ...rule, enabled }
        : rule),
    }));
  };

  const saveConfiguration = () => {
    try {
      if (isEditMode) {
        const currentConfig = editConfigQuery.data;
        if (!currentConfig || loadedEditConfigId !== currentConfig.id) {
          toast.error("The existing Anti-Cheat configuration is still loading.");
          return;
        }
        updateMutation.mutate({
          id: currentConfig.id,
          request: toMonitoringConfigRequest(form, currentConfig.configVersion),
        });
      } else {
        createMutation.mutate(toMonitoringConfigRequest(form));
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The configuration details are invalid.");
    }
  };

  const openExistingConfig = () => {
    if (existingConfigQuery.data) navigate(`/monitoring-configs/${existingConfigQuery.data.id}/edit`);
  };
  const isSaving = createMutation.isPending || updateMutation.isPending;
  const canSaveConfiguration = isAssessmentIdValid
    && Boolean(assessmentQuery.data)
    && !isSaving
    && (isEditMode
      ? Boolean(editConfigQuery.data && loadedEditConfigId === editConfigQuery.data.id)
      : !existingConfigQuery.isFetching && existingConfigQuery.isSuccess && existingConfigQuery.data === null);

  if (isEditMode && editConfigQuery.isLoading) {
    return <MainLayout pathName={{ "monitoring-configs": "Anti-Cheat Setup", edit: "Edit Anti-Cheat Setup" }}><div className="mx-auto max-w-7xl py-12 text-center text-sm text-muted-foreground">Loading Anti-Cheat configuration…</div></MainLayout>;
  }
  if (isEditMode && editConfigQuery.isError) {
    return <MainLayout pathName={{ "monitoring-configs": "Anti-Cheat Setup", edit: "Edit Anti-Cheat Setup" }}><div className="mx-auto max-w-7xl space-y-4 py-8"><p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{getMonitoringConfigErrorMessage(editConfigQuery.error, "Could not load the Anti-Cheat configuration.")}</p><Button type="button" variant="outline" onClick={() => navigate(-1)}><ArrowLeft />Back</Button></div></MainLayout>;
  }

  return (
    <MainLayout pathName={{ "monitoring-configs": "Anti-Cheat Setup", create: "Enable Anti-Cheat", edit: "Edit Anti-Cheat Setup" }}>
      <div className="mx-auto w-full max-w-7xl pb-6">
        <div className="mb-4 flex items-start gap-3">
          <Button type="button" variant="outline" size="icon" className="mt-0.5 size-10 shrink-0 rounded-full bg-background shadow-sm" aria-label="Back" onClick={() => navigate(-1)}>
            <ArrowLeft />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{isEditMode ? "Edit Anti-Cheat Setup" : "Enable Anti-Cheat"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">Configure monitoring settings for your quiz to ensure a fair and secure examination environment.</p>
          </div>
        </div>

        <div className="mb-4 flex min-h-20 items-center justify-between gap-4 overflow-hidden rounded-xl border border-primary/10 bg-gradient-to-r from-primary/[0.08] via-indigo-50/70 to-slate-50 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:size-14"><ClipboardCheck className="size-7" /></span>
            <div className="min-w-0">
              {assessmentQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading assessment…</p>
              ) : assessmentQuery.data ? (
                <>
                  <h2 className="truncate text-base font-bold sm:text-lg">{assessmentQuery.data.title}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <AssessmentStatusBadge status={assessmentQuery.data.status} />
                    <span className="inline-flex items-center gap-1.5 border-r pr-3"><ListChecks className="size-3.5" />{assessmentQuery.data.questionCount} Questions</span>
                    <span className="inline-flex items-center gap-1.5"><Clock3 className="size-3.5" />{assessmentQuery.data.durationMinutes} mins</span>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="text-base font-bold">Assessment</h2>
                  <p className="mt-1 text-xs text-muted-foreground">{isAssessmentIdValid ? "Assessment is unavailable or you do not have permission to monitor it." : "Select an assessment you created to configure monitoring."}</p>
                </>
              )}
            </div>
          </div>
          <div className="hidden shrink-0 items-center justify-center text-primary/75 sm:flex"><ShieldCheck className="size-12" /></div>
        </div>

        {assessmentQuery.error && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{getMonitoringConfigErrorMessage(assessmentQuery.error, "Could not load the selected assessment.")}</p>}
        <form onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); saveConfiguration(); }}>
          <div className="grid grid-cols-1 items-start gap-4">
            <div className="space-y-3">
              <Card className="gap-3 py-4">
                <CardHeader className="px-4 pb-0 sm:px-5"><NumberedHeading number={1} title="Monitoring Mode" /></CardHeader>
                <CardContent className="grid grid-cols-1 gap-3 px-4 sm:grid-cols-2 xl:grid-cols-4 sm:px-5">
                  <SettingRow id="screen-exit-enabled" icon={<MonitorX className="size-5" />} title="Screen Exit Detection" checked={screenExitRule?.enabled ?? false} onCheckedChange={(checked) => updateScreenExitRule({ enabled: checked })} />
                  <SettingRow id="copy-paste-enabled" icon={<ClipboardCheck className="size-5" />} title="Copy/Paste Prevention" checked={copyPasteRule?.enabled ?? false} onCheckedChange={(enabled) => updateCopyPasteRule({ enabled })} />
                  <SettingRow id="face-focus-enabled" icon={<Camera className="size-5" />} title="Face Focus Monitoring" checked={faceFocusEnabled} onCheckedChange={updateFaceFocusRules} />
                  <SettingRow id="face-verification-enabled" icon={<Fingerprint className="size-5" />} title="Face Verification" checked={faceVerificationRule?.enabled ?? false} onCheckedChange={(enabled) => setForm((current) => ({ ...current, rules: current.rules.map((rule) => rule.anomalyType === "FACE_MISMATCH" ? { ...rule, enabled } : rule) }))} />
                  <p className="text-xs text-muted-foreground sm:col-span-2 xl:col-span-4">Screen exit detection contributes to monitoring violations. Fullscreen requirements are configured separately in Policy.</p>
                </CardContent>
              </Card>

              {faceVerificationRule?.enabled && (
                <Card className="gap-3 py-4">
                  <CardHeader className="px-4 pb-0 sm:px-5"><NumberedHeading number={2} title="Face Verification" /></CardHeader>
                  <CardContent className="max-w-sm space-y-2 px-4 sm:px-5">
                    <label htmlFor="face-verification-interval" className="text-xs font-semibold">Identity check interval (seconds)</label>
                    <Input
                      id="face-verification-interval"
                      type="number"
                      min={1}
                      max={60}
                      step={1}
                      value={form.faceVerificationIntervalSeconds}
                      onChange={(event) => updateForm("faceVerificationIntervalSeconds", event.target.value)}
                    />
                  </CardContent>
                </Card>
              )}

              <Card className="gap-3 py-4">
                <CardHeader className="px-4 pb-0 sm:px-5"><NumberedHeading number={faceVerificationRule?.enabled ? 3 : 2} title="Incident Level" /></CardHeader>
                <CardContent className="space-y-4 px-4 sm:px-5">
                  <SharedLevelThresholdsSetting
                    id="total-violations"
                    thresholds={form.totalViolationLevelThresholds}
                    disabled={false}
                    onThresholdChange={(level, value) => updateForm("totalViolationLevelThresholds", {
                      ...form.totalViolationLevelThresholds,
                      [level]: value,
                    })}
                  />
                  <p className="text-xs text-muted-foreground">All enabled violation types share this counter. The highest level whose threshold is reached becomes the Incident Level. COPY and PASTE each add one violation.</p>
                </CardContent>
              </Card>

              <Card className="gap-3 py-4">
                <CardHeader className="px-4 pb-0 sm:px-5"><NumberedHeading number={faceVerificationRule?.enabled ? 4 : 3} title="Automatic Action" /></CardHeader>
                <CardContent className="grid gap-3 px-4 sm:grid-cols-2 sm:items-center sm:px-5">
                  <div className="space-y-1.5">
                    <label htmlFor="pause-at-level" className="text-xs font-semibold">Pause Exam at</label>
                    <Select value={form.pauseAtLevel || "NONE"} onValueChange={(value) => updateForm("pauseAtLevel", value === "NONE" ? "" : value as ViolationLevel)}>
                    <SelectTrigger id="pause-at-level" className={`w-full ${form.pauseAtLevel ? levelStyles[form.pauseAtLevel] : "bg-background"}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">No automatic pause</SelectItem>
                        {MONITORING_VIOLATION_LEVELS.map((level) => <SelectItem key={level} value={level}>{level}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>

              {isAssessmentIdValid && existingConfigQuery.isFetching && <p role="status" className="text-sm text-muted-foreground">Checking for an existing configuration…</p>}
              {isAssessmentIdValid && existingConfigQuery.error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{getMonitoringConfigErrorMessage(existingConfigQuery.error, "Could not check for an existing Anti-Cheat configuration.")}</p>}
              {!isEditMode && existingConfigQuery.data && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4">
                <div><p className="font-semibold text-indigo-950">An Anti-Cheat configuration already exists</p><p className="mt-1 text-sm text-indigo-800">Version {existingConfigQuery.data.configVersion} · {existingConfigQuery.data.enabled ? "Enabled" : "Disabled"}.</p></div>
                <Button type="button" variant="outline" onClick={openExistingConfig}>Edit configuration <ArrowRight /></Button>
              </div>}
            </div>

          </div>

          <div className="sticky bottom-0 z-20 mt-4 flex flex-wrap items-center justify-between gap-3 border-t bg-background/95 py-3 shadow-[0_-8px_18px_-16px_rgba(0,0,0,0.8)] backdrop-blur-sm">
            <Button type="button" variant="outline" onClick={() => navigate(-1)}>Cancel</Button>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="submit" className="bg-neutral-900 text-neutral-50 hover:bg-neutral-800" disabled={!canSaveConfiguration}>
                <FileText />{isEditMode ? "Save changes & return" : "Save"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </MainLayout>
  );
}
