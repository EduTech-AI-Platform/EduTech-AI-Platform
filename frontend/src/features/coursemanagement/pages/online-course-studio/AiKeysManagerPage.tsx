import { extractOnlineCourseApiError } from "@/features/coursemanagement/api/online-course.api";
import { GoogleTtsConnectionCard } from "@/features/coursemanagement/components/online-course-studio/GoogleTtsConnectionCard";
import {
  useActivateAiKeyMutation,
  useAiSettingsQuery,
  useClearAiSettingsMutation,
  useDeleteAiKeyMutation,
  useToggleAiKeyActiveMutation,
  useUpdateAiSettingsMutation,
} from "@/features/coursemanagement/hooks/useOnlineCourseSyllabusAi";
import type { AiKeySource } from "@/features/coursemanagement/types/online-course-syllabus-ai.types";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { ADMIN_ROLE, normalizeRole } from "@/shared/utils/rbac.utils";
import {
  CheckCircle2,
  KeyRound,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export default function AiKeysManagerPage() {
  const { activeRole } = usePermissions();
  const isAdmin = normalizeRole(activeRole) === ADMIN_ROLE;

  const { data: settings, isLoading } = useAiSettingsQuery();
  const updateMutation = useUpdateAiSettingsMutation();
  const clearMutation = useClearAiSettingsMutation();
  const activateMutation = useActivateAiKeyMutation();
  const toggleMutation = useToggleAiKeyActiveMutation();
  const deleteMutation = useDeleteAiKeyMutation();

  const [labelInput, setLabelInput] = useState("");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [modelInput, setModelInput] = useState("");
  const [lastBatchResult, setLastBatchResult] = useState<{
    added: number;
    skipped: number;
  } | null>(null);

  const parsedInputKeys = apiKeyInput
    .split(/[,\r\n;]+/)
    .map((k) => k.trim())
    .filter(Boolean);

  const source: AiKeySource = settings?.source ?? "NONE";
  const savedKeys = settings?.keys ?? [];
  const primaryActiveId = savedKeys.find((k) => k.active)?.id ?? null;
  const isBusy =
    updateMutation.isPending ||
    clearMutation.isPending ||
    activateMutation.isPending ||
    toggleMutation.isPending ||
    deleteMutation.isPending;

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedKey = apiKeyInput.trim();
    if (!trimmedKey || parsedInputKeys.length === 0) {
      toast.error("Please enter at least one Gemini API key.");
      return;
    }

    try {
      const res = await updateMutation.mutateAsync({
        apiKey: trimmedKey,
        model: modelInput.trim() || undefined,
        label: labelInput.trim() || undefined,
      });
      const added = res.addedCount ?? parsedInputKeys.length;
      const skipped = res.skippedCount ?? 0;
      setLastBatchResult({ added, skipped });
      setLabelInput("");
      setApiKeyInput("");
      toast.success(
        skipped > 0
          ? `Added ${added} key(s), skipped ${skipped} duplicate(s).`
          : added > 1
            ? `Added and activated ${added} Gemini API keys.`
            : "Gemini API key added and activated.",
      );
    } catch (error) {
      setLastBatchResult(null);
      toast.error(
        extractOnlineCourseApiError(error, "Failed to save Gemini API key."),
      );
    }
  };

  const handleActivateKey = async (keyId: number) => {
    try {
      await activateMutation.mutateAsync(keyId);
      toast.success("Primary Gemini API key updated.");
    } catch {
      toast.error("Failed to switch primary Gemini API key.");
    }
  };

  const handleToggleKey = async (keyId: number, active: boolean) => {
    try {
      await toggleMutation.mutateAsync({ keyId, active });
      toast.success(
        active
          ? "Gemini API key enabled in rotation pool."
          : "Gemini API key paused from rotation pool.",
      );
    } catch {
      toast.error("Failed to update Gemini API key status.");
    }
  };

  const handleDeleteKey = async (keyId: number) => {
    try {
      await deleteMutation.mutateAsync(keyId);
      toast.success("Gemini API key removed.");
    } catch {
      toast.error("Failed to remove Gemini API key.");
    }
  };

  const handleResetToEnv = async () => {
    try {
      await clearMutation.mutateAsync();
      setLabelInput("");
      setApiKeyInput("");
      setModelInput("");
      toast.success("All database keys cleared. Reverted to server environment configuration.");
    } catch {
      toast.error("Failed to reset Gemini API keys.");
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-slate-900">
            <Sparkles className="h-6 w-6 text-blue-700" />
            Gemini AI Keys Manager
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage system-wide Gemini API keys stored encrypted in PostgreSQL (coursedb) for the Online Course Studio.
          </p>
        </div>

        {isAdmin && (source === "DATABASE" || savedKeys.length > 0) ? (
          <Button
            type="button"
            variant="outline"
            disabled={isBusy}
            onClick={handleResetToEnv}
          >
            <RotateCcw className="h-4 w-4" />
            {clearMutation.isPending ? "Resetting..." : "Reset All to Env Key"}
          </Button>
        ) : null}
      </div>

      {!isAdmin ? (
        <Alert>
          <ShieldAlert className="h-4 w-4" />
          <AlertTitle>Administrator access required</AlertTitle>
          <AlertDescription>
            Only system administrators can add, switch, or remove shared Gemini API keys.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <KeyRound className="h-4 w-4 text-blue-700" />
                Add Gemini API Key
              </CardTitle>
              <CardDescription>
                New keys are encrypted with AES-256-GCM and set as the active key without overwriting existing keys.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="admin-gemini-key-label">
                    Key Label <span className="text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="admin-gemini-key-label"
                    value={labelInput}
                    onChange={(e) => setLabelInput(e.target.value)}
                    placeholder="e.g. Primary Key, Backup Key"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="admin-gemini-api-key">
                      Gemini API Key(s)
                    </Label>
                    {parsedInputKeys.length > 0 ? (
                      <span className="text-xs font-medium text-blue-700">
                        {parsedInputKeys.length}{" "}
                        {parsedInputKeys.length === 1 ? "key" : "keys"} detected
                      </span>
                    ) : null}
                  </div>
                  <Textarea
                    id="admin-gemini-api-key"
                    rows={4}
                    autoComplete="off"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder={"Paste one or multiple keys (one per line or comma-separated)\nAIza...\nAIza..."}
                    className="font-mono text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="admin-gemini-model-override">
                    Model Override <span className="text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="admin-gemini-model-override"
                    value={modelInput}
                    onChange={(e) => setModelInput(e.target.value)}
                    placeholder={settings?.model || "gemini-3.5-flash"}
                    className="font-mono text-sm"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isBusy || parsedInputKeys.length === 0}
                  className="w-full bg-blue-700 text-white hover:bg-blue-800"
                >
                  <Plus className="h-4 w-4" />
                  {updateMutation.isPending
                    ? "Saving..."
                    : parsedInputKeys.length > 1
                      ? `Add & Activate ${parsedInputKeys.length} Keys`
                      : "Add & Activate Key"}
                </Button>

                {lastBatchResult ? (
                  <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    <span className="font-medium text-emerald-700">
                      Added: {lastBatchResult.added}
                    </span>
                    <span className="mx-2 text-slate-300">·</span>
                    <span className="font-medium text-amber-700">
                      Skipped duplicates: {lastBatchResult.skipped}
                    </span>
                  </div>
                ) : null}
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    Saved Gemini Keys ({savedKeys.length})
                  </CardTitle>
                  <CardDescription>
                    All active keys participate in automatic Round-Robin rotation &amp; Model Fallback across Syllabus and Slide Studio.
                  </CardDescription>
                </div>
                {isLoading ? <Badge variant="outline">Loading...</Badge> : null}
              </div>
            </CardHeader>
            <CardContent>
              {savedKeys.length > 0 ? (
                <div className="space-y-2.5">
                  {savedKeys.map((item) => {
                    const isPrimary = item.active && item.id === primaryActiveId;
                    return (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-medium text-slate-900">
                              {item.label || `Key #${item.id}`}
                            </span>
                            {item.active ? (
                              <Badge className="bg-emerald-600 text-white">
                                <CheckCircle2 className="h-3 w-3" />
                                {isPrimary ? "Primary • Pool Active" : "Pool Active"}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-slate-600">
                                Paused
                              </Badge>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-600">
                            <span>{item.maskedKey}</span>
                            <span>•</span>
                            <span>{item.model}</span>
                            {item.updatedAt ? (
                              <>
                                <span>•</span>
                                <span className="font-sans text-slate-500">
                                  {item.updatedAt}
                                </span>
                              </>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {item.active && !isPrimary ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => handleActivateKey(item.id)}
                            >
                              Set Primary
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => handleToggleKey(item.id, !item.active)}
                          >
                            {item.active ? "Pause" : "Enable"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete ${item.label || item.maskedKey}`}
                            disabled={isBusy}
                            onClick={() => handleDeleteKey(item.id)}
                            className="text-slate-500 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-muted-foreground">
                  No Gemini API keys saved in PostgreSQL yet. Use the form on the left to add your first key.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
      {isAdmin && <GoogleTtsConnectionCard />}
    </div>
  );
}
