import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { cvAiSettingsApi } from "../api/cv-ai-settings.api";
import { CvAiSettingsDialog, CvAiSettingsForm } from "./CvAiSettingsDialog";

const accessGrants = vi.hoisted(() => ({ globalCodes: [] as string[] }));

vi.mock("@/shared/hooks/useCurrentAccess", () => ({
  useCurrentAccess: () => ({
    data: {
      globalPermissionCodes: accessGrants.globalCodes,
      permissionCodes: accessGrants.globalCodes,
      permissionScopes: {},
    },
  }),
}));

vi.mock("../api/cv-ai-settings.api", () => ({
  cvAiSettingsApi: { get: vi.fn(), update: vi.fn(), models: vi.fn().mockResolvedValue([]) },
}));

afterEach(() => {
  accessGrants.globalCodes = [];
  cleanup();
  vi.clearAllMocks();
});

const savedGemini = {
  provider: "GEMINI" as const, model: "gemini-old", hasKey: true, keyCount: 1,
  extractionProvider: "CLOUD" as const, extractionModel: null, ollamaModels: [],
};

function renderSettings(canUpdate = true) {
  render(<QueryClientProvider client={new QueryClient()}><CvAiSettingsForm canUpdate={canUpdate} /></QueryClientProvider>);
}

it("shows the environment fallback and shared AI scope", async () => {
  vi.mocked(cvAiSettingsApi.get).mockResolvedValue({
    ...savedGemini, hasKey: false, effectiveCloudSource: "ENV_FALLBACK", envFallbackConfigured: true,
  });
  renderSettings(false);
  expect(await screen.findByText(/CV.*AI Copilot.*Voice.*Dashboard/i)).toBeInTheDocument();
  expect(screen.getByText(/cấu hình từ môi trường/i)).toBeInTheDocument();
});

it("warns when voice AI is unsupported", async () => {
  vi.mocked(cvAiSettingsApi.get).mockResolvedValue({ ...savedGemini, provider: "OPENROUTER", audioSupported: false });
  renderSettings(false);
  expect(await screen.findByRole("alert")).toHaveTextContent(/chưa hỗ trợ Voice AI/i);
});

it.each([
  ["GEMINI", "gemini-new", "Gemini New"],
  ["OPENROUTER", "vendor/model", "OpenRouter Display Name"],
] as const)("opens %s models before typing, filters and saves one ID", async (provider, id, name) => {
  const settings = { ...savedGemini, provider, model: "saved-unlisted" };
  vi.mocked(cvAiSettingsApi.get).mockResolvedValue(settings);
  vi.mocked(cvAiSettingsApi.models).mockResolvedValueOnce([{ id, name }, { id: "other", name: "Other" }]);
  vi.mocked(cvAiSettingsApi.update).mockResolvedValue({ ...settings, model: id });
  renderSettings();
  const picker = await screen.findByLabelText("Model");
  expect(picker).toHaveTextContent("saved-unlisted");
  fireEvent.click(picker);
  await screen.findByText(name);
  expect(cvAiSettingsApi.models).toHaveBeenCalledWith(provider, undefined, expect.any(AbortSignal));
  expect(screen.getByText("Other")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Tìm model"), { target: { value: name.toUpperCase() } });
  expect(screen.queryByText("Other")).toBeNull();
  expect(picker).toHaveTextContent("saved-unlisted");
  fireEvent.click(screen.getByText(name));
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(picker).toHaveTextContent(name);
  fireEvent.click(screen.getByRole("button", { name: "Lưu" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Đã lưu");
  expect(cvAiSettingsApi.update).toHaveBeenCalledWith(expect.objectContaining({
    model: id, apiKeys: undefined,
  }));
});

it("keeps manual entry after failed discovery and retries on request", async () => {
  vi.mocked(cvAiSettingsApi.get).mockResolvedValue(savedGemini);
  vi.mocked(cvAiSettingsApi.models).mockRejectedValueOnce(new Error("private details"))
    .mockResolvedValueOnce([{ id: "gemini-new", name: "Gemini New" }]);
  renderSettings();
  await screen.findByText(/Không tải được danh sách model/);
  expect(screen.queryByText(/private details/)).toBeNull();
  fireEvent.change(screen.getByLabelText("Model"), { target: { value: "gemini-custom" } });
  fireEvent.click(screen.getByRole("button", { name: "Tải lại model" }));
  fireEvent.click(await screen.findByRole("combobox", { name: "Model" }));
  await screen.findByText("Gemini New");
  expect(screen.getByLabelText("Model")).toHaveTextContent("gemini-custom");
});

it("splits a bulk paste into distinct masked rows and discovers with the first draft key", async () => {
  vi.mocked(cvAiSettingsApi.get).mockResolvedValue({ ...savedGemini, hasKey: false, model: null });
  vi.mocked(cvAiSettingsApi.models).mockResolvedValueOnce([{ id: "gemini-new", name: "Gemini New" }]);
  vi.mocked(cvAiSettingsApi.update).mockResolvedValue(savedGemini);
  renderSettings();
  const first = await screen.findByLabelText("API key");
  expect(cvAiSettingsApi.models).not.toHaveBeenCalled();
  fireEvent.paste(first, { clipboardData: { getData: () => " key-a\r\nkey-b, key-a;\n\n key-c " } });
  expect(first).toHaveValue("key-a");
  expect(screen.getByLabelText("API key 2")).toHaveAttribute("type", "password");
  expect(screen.getByLabelText("API key 3")).toHaveValue("key-c");
  fireEvent.click(screen.getByLabelText("Model"));
  fireEvent.click(await screen.findByText("Gemini New", {}, { timeout: 2000 }));
  expect(cvAiSettingsApi.models).toHaveBeenCalledWith("GEMINI", "key-a", expect.any(AbortSignal));
  expect(cvAiSettingsApi.update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Lưu" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Đã lưu");
  expect(cvAiSettingsApi.update).toHaveBeenCalledWith(expect.objectContaining({
    apiKeys: ["key-a", "key-b", "key-c"], model: "gemini-new",
  }));
  expect(first).toHaveValue("");
  expect(screen.queryByLabelText("API key 2")).toBeNull();
});

it("rejects oversized pastes without truncating or overwriting existing drafts", async () => {
  vi.mocked(cvAiSettingsApi.get).mockResolvedValue(savedGemini);
  renderSettings();
  const first = await screen.findByLabelText("API key");
  fireEvent.change(first, { target: { value: "keep-me" } });
  fireEvent.paste(first, { clipboardData: { getData: () => Array.from({ length: 11 }, (_, i) => i).join("\n") } });
  expect(screen.getByRole("alert")).toHaveTextContent(/10 key/);
  expect(first).toHaveValue("keep-me");
  expect(screen.queryByLabelText("API key 2")).toBeNull();
});

it("requires a new key when switching provider and clears it after saving", async () => {
  vi.mocked(cvAiSettingsApi.get).mockResolvedValue({
    provider: "GEMINI",
    model: "old-model",
    hasKey: true,
    extractionProvider: "CLOUD",
    extractionModel: null,
    ollamaModels: ["qwen2.5:3b"],
  });
  vi.mocked(cvAiSettingsApi.update).mockResolvedValue({
    provider: "OPENROUTER",
    model: "demo/model",
    hasKey: true,
    extractionProvider: "CLOUD",
    extractionModel: null,
    ollamaModels: ["qwen2.5:3b"],
  });

  render(
    <QueryClientProvider client={new QueryClient()}>
      <CvAiSettingsForm canUpdate />
    </QueryClientProvider>,
  );

  const provider = await screen.findByLabelText("Provider");
  fireEvent.change(provider, { target: { value: "OPENROUTER" } });
  const key = screen.getByLabelText("API key");
  expect(key).toBeRequired();

  await screen.findByText(/Không tìm thấy model phù hợp/);
  fireEvent.change(screen.getByLabelText("Model"), { target: { value: "demo/model" } });
  fireEvent.change(key, { target: { value: "replacement-key" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu" }));

  expect(await screen.findByRole("status")).toHaveTextContent("Đã lưu");
  expect(cvAiSettingsApi.update).toHaveBeenCalledWith({
    provider: "OPENROUTER",
    model: "demo/model",
    apiKeys: ["replacement-key"],
    extractionProvider: "CLOUD",
    extractionModel: undefined,
  });
  expect(key).toHaveValue("");
});

it("allows adding multiple API keys and saves them in order", async () => {
  vi.mocked(cvAiSettingsApi.get).mockResolvedValue({
    provider: "GEMINI",
    model: "gemini-3.1-flash-lite",
    hasKey: false,
    keyCount: 0,
    extractionProvider: "CLOUD",
    extractionModel: null,
    ollamaModels: [],
  });
  vi.mocked(cvAiSettingsApi.update).mockResolvedValue({
    provider: "GEMINI",
    model: "gemini-3.1-flash-lite",
    hasKey: true,
    keyCount: 2,
    keyPreviews: ["AIzaSy••••ey-1", "AIzaSy••••ey-2"],
    extractionProvider: "CLOUD",
    extractionModel: null,
    ollamaModels: [],
  });

  render(
    <QueryClientProvider client={new QueryClient()}>
      <CvAiSettingsForm canUpdate />
    </QueryClientProvider>,
  );

  const firstKey = await screen.findByLabelText("API key");
  fireEvent.change(firstKey, { target: { value: "gemini-key-1" } });
  fireEvent.click(screen.getByRole("button", { name: "Thêm key" }));
  fireEvent.change(screen.getByLabelText("API key 2"), { target: { value: "gemini-key-2" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu" }));

  expect(await screen.findByRole("status")).toHaveTextContent("Đã lưu");
  expect(cvAiSettingsApi.update).toHaveBeenCalledWith({
    provider: "GEMINI",
    model: "gemini-3.1-flash-lite",
    apiKeys: ["gemini-key-1", "gemini-key-2"],
    extractionProvider: "CLOUD",
    extractionModel: undefined,
  });
  expect(screen.getByText("Đã lưu 2 key")).toBeInTheDocument();
  expect(screen.getByText("AIzaSy••••ey-1")).toBeInTheDocument();
  expect(screen.getByText("AIzaSy••••ey-2")).toBeInTheDocument();
  expect(screen.getByLabelText("API key")).toHaveAttribute("placeholder", "Để trống để giữ 2 key hiện tại");

  fireEvent.change(firstKey, { target: { value: "extra-key" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu" }));
  expect(cvAiSettingsApi.update).toHaveBeenLastCalledWith(expect.objectContaining({
    apiKeys: ["extra-key"], appendKeys: true,
  }));
  await screen.findByRole("status");
  fireEvent.click(screen.getByLabelText("Thay toàn bộ key đã lưu"));
  expect(firstKey).toBeRequired();
  fireEvent.change(firstKey, { target: { value: "replacement" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu" }));
  await screen.findByRole("status");
  expect(vi.mocked(cvAiSettingsApi.update).mock.lastCall?.[0].appendKeys).toBeUndefined();
});

it("switches CV/JD extraction to a prepared Ollama model while keeping saved cloud key", async () => {
  vi.mocked(cvAiSettingsApi.get).mockResolvedValue({
    provider: "GEMINI",
    model: "gemini-3.1-flash-lite",
    hasKey: true,
    extractionProvider: "CLOUD",
    extractionModel: null,
    ollamaModels: ["qwen2.5:3b", "qwen2.5:1.5b"],
  });
  vi.mocked(cvAiSettingsApi.update).mockResolvedValue({
    provider: "GEMINI",
    model: "gemini-3.1-flash-lite",
    hasKey: true,
    extractionProvider: "OLLAMA",
    extractionModel: "qwen2.5:1.5b",
    ollamaModels: ["qwen2.5:3b", "qwen2.5:1.5b"],
  });

  render(
    <QueryClientProvider client={new QueryClient()}>
      <CvAiSettingsForm canUpdate />
    </QueryClientProvider>,
  );

  const extractionProvider = await screen.findByLabelText("AI trích xuất CV/JD");
  fireEvent.change(extractionProvider, { target: { value: "OLLAMA" } });
  const ollamaModel = screen.getByLabelText("Model Ollama");
  expect(ollamaModel).toHaveValue("qwen2.5:3b");
  fireEvent.change(ollamaModel, { target: { value: "qwen2.5:1.5b" } });
  expect(screen.getByLabelText("API key")).not.toBeRequired();

  fireEvent.click(screen.getByRole("button", { name: "Lưu" }));

  expect(await screen.findByRole("status")).toHaveTextContent("Đã lưu");
  expect(cvAiSettingsApi.update).toHaveBeenCalledWith({
    provider: "GEMINI",
    model: "gemini-3.1-flash-lite",
    apiKeys: undefined,
    extractionProvider: "OLLAMA",
    extractionModel: "qwen2.5:1.5b",
  });
});

it("selects a configured LM Studio model for extraction while retaining the cloud provider", async () => {
  const saved = {
    provider: "GEMINI",
    model: "gemini-3.1-flash-lite",
    hasKey: true,
    extractionProvider: "OLLAMA",
    extractionModel: "qwen2.5:3b",
    ollamaModels: ["qwen2.5:3b"],
    lmStudioModels: ["google/gemma-4-e4b"],
  } as const;
  const settings = { ...saved, ollamaModels: [...saved.ollamaModels], lmStudioModels: [...saved.lmStudioModels] };
  vi.mocked(cvAiSettingsApi.get).mockResolvedValue(settings);
  vi.mocked(cvAiSettingsApi.update).mockResolvedValue({
    ...settings, extractionProvider: "LM_STUDIO", extractionModel: "google/gemma-4-e4b",
  });

  render(<QueryClientProvider client={new QueryClient()}><CvAiSettingsForm canUpdate /></QueryClientProvider>);
  fireEvent.change(await screen.findByLabelText("AI trích xuất CV/JD"), { target: { value: "LM_STUDIO" } });
  expect(screen.getByLabelText("Model LM Studio")).toHaveValue("google/gemma-4-e4b");
  fireEvent.click(screen.getByRole("button", { name: "Lưu" }));

  expect(await screen.findByRole("status")).toHaveTextContent("Đã lưu");
  expect(cvAiSettingsApi.update).toHaveBeenCalledWith({
    provider: "GEMINI", model: "gemini-3.1-flash-lite", apiKeys: undefined,
    extractionProvider: "LM_STUDIO", extractionModel: "google/gemma-4-e4b",
  });
});

it("shows the settings button only for global readers and opens the modal on click", async () => {
  vi.mocked(cvAiSettingsApi.get).mockResolvedValue({
    provider: "GEMINI",
    model: "gemini-3.1-flash-lite",
    hasKey: true,
    extractionProvider: "CLOUD",
    extractionModel: null,
    ollamaModels: [],
  });

  const client = new QueryClient();
  const { rerender } = render(
    <QueryClientProvider client={client}>
      <CvAiSettingsDialog />
    </QueryClientProvider>,
  );
  expect(screen.queryByRole("button", { name: "Cấu hình AI" })).not.toBeInTheDocument();

  accessGrants.globalCodes = ["CV_AI_SETTINGS_READ"];
  rerender(
    <QueryClientProvider client={client}>
      <CvAiSettingsDialog />
    </QueryClientProvider>,
  );

  const trigger = screen.getByRole("button", { name: "Cấu hình AI" });
  expect(cvAiSettingsApi.get).not.toHaveBeenCalled();
  fireEvent.click(trigger);

  expect(await screen.findByLabelText("Provider")).toBeInTheDocument();
  expect(cvAiSettingsApi.models).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Lưu" })).not.toBeInTheDocument();
});
