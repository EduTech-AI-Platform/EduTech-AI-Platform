import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { cvAiSettingsApi } from "@/features/recruitment/api/cv-ai-settings.api";
import { CvAiSettingsForm } from "./CvAiSettingsForm";

vi.mock("@/features/recruitment/api/cv-ai-settings.api", () => ({
  cvAiSettingsApi: { get: vi.fn(), update: vi.fn() },
}));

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

  fireEvent.change(screen.getByLabelText("Model"), { target: { value: "demo/model" } });
  fireEvent.change(key, { target: { value: "replacement-key" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu" }));

  expect(await screen.findByRole("status")).toHaveTextContent("Đã lưu");
  expect(cvAiSettingsApi.update).toHaveBeenCalledWith({
    provider: "OPENROUTER",
    model: "demo/model",
    apiKey: "replacement-key",
    extractionProvider: "CLOUD",
    extractionModel: undefined,
  });
  expect(key).toHaveValue("");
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
    apiKey: undefined,
    extractionProvider: "OLLAMA",
    extractionModel: "qwen2.5:1.5b",
  });
});
