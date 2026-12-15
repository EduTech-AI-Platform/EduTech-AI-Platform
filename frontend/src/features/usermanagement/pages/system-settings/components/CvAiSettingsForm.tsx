import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import {
  cvAiSettingsApi,
  type CvAiExtractionProvider,
  type CvAiProvider,
  type CvAiSettings,
} from "@/features/recruitment/api/cv-ai-settings.api";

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

function CvAiFields({ settings, canUpdate }: { settings: CvAiSettings; canUpdate: boolean }) {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(settings);
  const [provider, setProvider] = useState<CvAiProvider>(settings.provider ?? "GEMINI");
  const [model, setModel] = useState(settings.model ?? "");
  const [apiKey, setApiKey] = useState("");
  const [extractionProvider, setExtractionProvider] = useState<CvAiExtractionProvider>(
    settings.extractionProvider === "OLLAMA" ? "OLLAMA" : "CLOUD",
  );
  const [extractionModel, setExtractionModel] = useState(
    settings.extractionModel && settings.ollamaModels.includes(settings.extractionModel)
      ? settings.extractionModel
      : settings.ollamaModels[0] ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const ollamaModels = saved.ollamaModels;
  const requiresKey = !saved.hasKey || saved.provider !== provider;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canUpdate || saving) return;
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const next = await cvAiSettingsApi.update({
        provider,
        model: model.trim(),
        apiKey: apiKey.trim() || undefined,
        extractionProvider,
        extractionModel: extractionProvider === "OLLAMA" ? extractionModel : undefined,
      });
      setSaved(next);
      queryClient.setQueryData(["cv-ai-settings"], next);
      setApiKey("");
      setMessage("Đã lưu. Lần gọi AI tiếp theo sẽ dùng cấu hình mới.");
    } catch (cause) {
      const detail = isAxiosError<{ detail?: string }>(cause) ? cause.response?.data?.detail : undefined;
      setError(detail ?? "Không lưu được cấu hình AI. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="max-w-md space-y-4 overflow-auto" onSubmit={save}>
      <fieldset disabled={!canUpdate || saving} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="cv-ai-provider">Provider</Label>
          <select id="cv-ai-provider" className="h-9 w-full rounded-md border bg-background px-3"
            value={provider} onChange={(event) => {
              const next = event.target.value === "OPENROUTER" ? "OPENROUTER" : "GEMINI";
              setProvider(next);
              setModel(next === saved.provider ? saved.model ?? "" : "");
              setApiKey("");
            }}>
            <option value="GEMINI">Gemini</option>
            <option value="OPENROUTER">OpenRouter</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="cv-ai-model">Model</Label>
          <Input id="cv-ai-model" value={model} maxLength={96} required
            onChange={(event) => setModel(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="cv-ai-key">API key</Label>
          <Input id="cv-ai-key" type="password" autoComplete="new-password" value={apiKey}
            maxLength={1024} required={requiresKey}
            placeholder={requiresKey ? "Nhập key cho provider đã chọn" : "Để trống để giữ key hiện tại"}
            onChange={(event) => setApiKey(event.target.value)} />
        </div>
        <div className="space-y-2 border-t pt-4">
          <Label htmlFor="cv-ai-extraction-provider">AI trích xuất CV/JD</Label>
          <select id="cv-ai-extraction-provider" className="h-9 w-full rounded-md border bg-background px-3"
            value={extractionProvider} onChange={(event) => {
              const next: CvAiExtractionProvider = event.target.value === "OLLAMA" ? "OLLAMA" : "CLOUD";
              setExtractionProvider(next);
              if (next === "OLLAMA" && !ollamaModels.includes(extractionModel)) {
                setExtractionModel(saved.extractionModel ?? ollamaModels[0] ?? "");
              }
            }}>
            <option value="CLOUD">Dùng cấu hình cloud hiện có</option>
            <option value="OLLAMA" disabled={ollamaModels.length === 0}>Ollama (nội bộ)</option>
          </select>
          <p className="text-xs text-muted-foreground">
            Ollama chỉ dùng để trích xuất JSON từ CV/JD. Đánh giá định tính và matching tiếp tục dùng cấu hình cloud.
          </p>
        </div>
        {extractionProvider === "OLLAMA" && (
          <div className="space-y-2">
            <Label htmlFor="cv-ai-extraction-model">Model Ollama</Label>
            <select id="cv-ai-extraction-model" className="h-9 w-full rounded-md border bg-background px-3"
              value={extractionModel} required onChange={(event) => setExtractionModel(event.target.value)}>
              {ollamaModels.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>
        )}
        {canUpdate && <Button type="submit">{saving ? "Đang kiểm tra và lưu…" : "Lưu"}</Button>}
      </fieldset>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </form>
  );
}
