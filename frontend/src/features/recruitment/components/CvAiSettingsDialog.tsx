import { useState, type ClipboardEvent, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { KeyRound, Plus, Settings2, Trash2 } from "lucide-react";
import { isDevAuthBypassEnabled } from "@/shared/auth/dev-auth";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import {
  cvAiSettingsApi,
  type CvAiExtractionProvider,
  type CvAiProvider,
  type CvAiSettings,
} from "../api/cv-ai-settings.api";
import { CloudModelPicker } from "./CloudModelPicker";

export function CvAiSettingsDialog() {
  const { data: access } = useCurrentAccess();
  const [open, setOpen] = useState(false);

  const hasGlobal = (code: string) =>
    isDevAuthBypassEnabled
    || (access?.globalPermissionCodes ?? []).includes(code)
    || !!access?.permissionScopes?.[code]?.global;

  const canRead = hasGlobal("CV_AI_SETTINGS_READ");
  const canUpdate = hasGlobal("CV_AI_SETTINGS_UPDATE");

  if (!canRead) return null;

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <Settings2 aria-hidden="true" />
        Cấu hình AI
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Cấu hình AI quét CV</DialogTitle>
            <DialogDescription>
              Chọn model trích xuất CV/JD và cấu hình AI cloud dùng để đối chiếu.
            </DialogDescription>
          </DialogHeader>
          {open && <CvAiSettingsForm canUpdate={canUpdate} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function CvAiSettingsForm({ canUpdate }: { canUpdate: boolean }) {
  const status = useQuery({
    queryKey: ["cv-ai-settings"],
    queryFn: ({ signal }) => cvAiSettingsApi.get(signal),
    refetchOnWindowFocus: false,
  });

  if (status.isPending) return <p role="status">Đang tải cấu hình AI…</p>;
  if (status.isError) return <p role="alert">Không tải được cấu hình AI quét CV.</p>;

  return <CvAiFields settings={status.data} canUpdate={canUpdate} />;
}

const MAX_API_KEYS = 10;

function distinctKeys(keys: string[]) {
  return [...new Set(keys.map((key) => key.trim()).filter(Boolean))];
}

function extractionModels(settings: CvAiSettings, provider: CvAiExtractionProvider) {
  if (provider === "LM_STUDIO") return settings.lmStudioModels ?? [];
  return provider === "OLLAMA" ? settings.ollamaModels : [];
}

function CvAiFields({ settings, canUpdate }: { settings: CvAiSettings; canUpdate: boolean }) {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(settings);
  const [provider, setProvider] = useState<CvAiProvider>(settings.provider ?? "GEMINI");
  const [model, setModel] = useState(settings.model ?? "");
  const [replaceKeys, setReplaceKeys] = useState(false);
  const [apiKeys, setApiKeys] = useState<string[]>([""]);
  const [extractionProvider, setExtractionProvider] = useState<CvAiExtractionProvider>(
    settings.extractionProvider,
  );
  const [extractionModel, setExtractionModel] = useState(() => {
    const models = extractionModels(settings, settings.extractionProvider);
    return settings.extractionModel && models.includes(settings.extractionModel)
      ? settings.extractionModel : models[0] ?? "";
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const models = extractionModels(saved, extractionProvider);
  const localExtraction = extractionProvider !== "CLOUD";
  const savedKeyCount = saved.keyCount ?? (saved.hasKey ? 1 : 0);
  const savedKeyPreviews = saved.keyPreviews ?? [];
  const hasSavedKeysForProvider = saved.hasKey && saved.provider === provider;
  const requiresKey = !hasSavedKeysForProvider || replaceKeys;
  const cleanedKeys = distinctKeys(apiKeys);
  const discoverModels = canUpdate && (provider === "OPENROUTER"
    || cleanedKeys.length > 0 || hasSavedKeysForProvider || saved.envFallbackConfigured);

  function pasteKeys(event: ClipboardEvent<HTMLInputElement>, index: number) {
    const text = event.clipboardData.getData("text/plain");
    if (!/[\s,;]/.test(text) && text.length <= 1024) return;
    event.preventDefault();
    const pasted = text.split(/[\s,;]+/).filter(Boolean);
    if (!pasted.length) return;
    const input = event.currentTarget;
    const replace = input.selectionStart === 0 && input.selectionEnd === input.value.length;
    const next = distinctKeys([
      ...apiKeys.slice(0, replace ? index : index + 1), ...pasted, ...apiKeys.slice(index + 1),
    ]);
    setMessage("");
    if (next.length > MAX_API_KEYS || next.some((key) => key.length > 1024)) {
      setError("Chưa dán danh sách. Tối đa 10 key, mỗi key tối đa 1024 ký tự.");
      return;
    }
    setError("");
    setApiKeys(next);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canUpdate || saving) return;
    setError("");
    setMessage("");
    setSaving(true);
    try {
      if (requiresKey && !cleanedKeys.length) {
        setError("Vui lòng nhập API key.");
        return;
      }
      const next = await cvAiSettingsApi.update({
        provider,
        model: model.trim(),
        apiKeys: cleanedKeys.length > 0 ? cleanedKeys : undefined,
        ...(!requiresKey && cleanedKeys.length > 0 && { appendKeys: true }),
        extractionProvider,
        extractionModel: localExtraction ? extractionModel : undefined,
      });
      setSaved(next);
      setReplaceKeys(false);
      queryClient.setQueryData(["cv-ai-settings"], next);
      setApiKeys([""]);
      setMessage("Đã lưu. Lần gọi AI tiếp theo sẽ dùng cấu hình mới.");
    } catch (cause) {
      const detail = isAxiosError<{ detail?: string }>(cause) ? cause.response?.data?.detail : undefined;
      setError(detail ?? "Không lưu được cấu hình AI. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="max-w-md space-y-4 px-0.5 pb-3" onSubmit={save}>
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          Cấu hình cloud dùng chung cho CV, AI Copilot, Voice và Dashboard.
        </p>
        {saved.effectiveCloudSource === "ENV_FALLBACK" && (
          <Badge variant="outline">Đang dùng cấu hình từ môi trường</Badge>
        )}
        {saved.audioSupported === false && (
          <p role="alert" className="text-sm text-amber-700 dark:text-amber-400">
            Cấu hình hiện tại chưa hỗ trợ Voice AI.
          </p>
        )}
      </div>
      <fieldset disabled={!canUpdate || saving} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="cv-ai-provider">Provider</Label>
          <select id="cv-ai-provider" className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            value={provider} onChange={(event) => {
              const next = event.target.value === "OPENROUTER" ? "OPENROUTER" : "GEMINI";
              setProvider(next);
              setReplaceKeys(false);
              setModel(next === saved.provider ? saved.model ?? "" : "");
              setApiKeys([""]);
              setMessage("");
              setError("");
            }}>
            <option value="GEMINI">Gemini</option>
            <option value="OPENROUTER">OpenRouter</option>
          </select>
        </div>
        {discoverModels ? (
          <CloudModelPicker key={provider} provider={provider} model={model} onChange={setModel}
            draftKey={cleanedKeys[0]} />
        ) : (
          <div className="space-y-2">
            <Label htmlFor="cv-ai-model">Model</Label>
            <Input id="cv-ai-model" value={model} maxLength={96} required
              onChange={(event) => setModel(event.target.value)} />
            {canUpdate && provider === "GEMINI" && (
              <p className="text-xs text-muted-foreground">Nhập API key để tự tải danh sách model Gemini.</p>
            )}
          </div>
        )}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Label htmlFor="cv-ai-key-0">API key</Label>
              {hasSavedKeysForProvider && (
                <Badge variant="secondary" className="text-xs font-normal">
                  Đã lưu {savedKeyCount} key
                </Badge>
              )}
            </div>
            {canUpdate && apiKeys.length < MAX_API_KEYS && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setApiKeys((previous) => [...previous, ""])}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Thêm key
              </Button>
            )}
          </div>
          {hasSavedKeysForProvider && canUpdate && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={replaceKeys} onChange={event => setReplaceKeys(event.target.checked)} />
              Thay toàn bộ key đã lưu
            </label>
          )}
          {hasSavedKeysForProvider && savedKeyPreviews.length > 0 && (
            <div
              className="flex flex-wrap gap-1.5 rounded-md border bg-muted/40 p-2"
              aria-label="Danh sách key đã lưu"
            >
              {savedKeyPreviews.map((preview, index) => (
                <span
                  key={`${preview}-${index}`}
                  className="inline-flex items-center gap-1 rounded border bg-background px-2 py-0.5 font-mono text-xs text-foreground"
                >
                  <KeyRound className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                  <span className="text-muted-foreground">#{index + 1}</span>
                  <span>{preview}</span>
                </span>
              ))}
            </div>
          )}
          <div className="space-y-2">
            {apiKeys.map((keyValue, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input
                  id={`cv-ai-key-${index}`}
                  type="password"
                  autoComplete="new-password"
                  value={keyValue}
                  maxLength={1024}
                  required={requiresKey && index === 0 && !cleanedKeys.length}
                  onPaste={(event) => pasteKeys(event, index)}
                  aria-label={index === 0 ? "API key" : `API key ${index + 1}`}
                  placeholder={
                    index === 0
                      ? requiresKey
                        ? "Nhập key cho provider đã chọn"
                        : `Để trống để giữ ${savedKeyCount} key hiện tại`
                      : `API key dự phòng #${index + 1}`
                  }
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    setApiKeys((previous) => previous.map((item, i) => (i === index ? nextValue : item)));
                  }}
                />
                {apiKeys.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 shrink-0"
                    aria-label={`Xóa API key ${index + 1}`}
                    onClick={() => setApiKeys((previous) => previous.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {canUpdate && "Dán nhiều key vào một ô, mỗi key một dòng hoặc cách nhau bằng dấu phẩy, dấu chấm phẩy. "}
            {hasSavedKeysForProvider && !replaceKeys && "Key mới sẽ được thêm vào danh sách hiện tại. "}
            Tối đa {MAX_API_KEYS} key. Hệ thống thử key tiếp theo khi provider báo hết hạn mức.
          </p>
        </div>
        <div className="space-y-2 border-t pt-4">
          <Label htmlFor="cv-ai-extraction-provider">AI trích xuất CV/JD</Label>
          <select id="cv-ai-extraction-provider" className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            value={extractionProvider} onChange={(event) => {
              const next = event.target.value as CvAiExtractionProvider;
              setExtractionProvider(next);
              const available = extractionModels(saved, next);
              setExtractionModel(saved.extractionModel && available.includes(saved.extractionModel)
                ? saved.extractionModel : available[0] ?? "");
            }}>
            <option value="CLOUD">Dùng cấu hình cloud hiện có</option>
            <option value="OLLAMA" disabled={saved.ollamaModels.length === 0}>Ollama (nội bộ)</option>
            <option value="LM_STUDIO" disabled={!saved.lmStudioModels?.length}>LM Studio (nội bộ)</option>
          </select>
          <p className="text-xs text-muted-foreground">
            Cài đặt này chọn model trích xuất cho CV trong Profile và CV/JD trong lô tuyển dụng. Đánh giá với JD dùng model cloud.
          </p>
        </div>
        {localExtraction && (
          <div className="space-y-2">
            <Label htmlFor="cv-ai-extraction-model">
              {extractionProvider === "LM_STUDIO" ? "Model LM Studio" : "Model Ollama"}
            </Label>
            <select id="cv-ai-extraction-model" className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              value={extractionModel} required onChange={(event) => setExtractionModel(event.target.value)}>
              {models.length === 0 && <option value="">Chưa cấu hình model</option>}
              {models.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>
        )}
        {canUpdate && (
          <div className="flex justify-end pt-1">
            <Button type="submit" disabled={!model.trim()}>{saving ? "Đang kiểm tra và lưu…" : "Lưu"}</Button>
          </div>
        )}
      </fieldset>
      {message && <p role="status" className="text-sm">{message}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}
