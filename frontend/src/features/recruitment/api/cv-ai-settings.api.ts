import axios from "@/shared/api/axios";

export type CvAiProvider = "GEMINI" | "OPENROUTER";
export type CvAiModelOption = { id: string; name: string };
export type CvAiExtractionProvider = "CLOUD" | "OLLAMA" | "LM_STUDIO";

export interface CvAiSettings {
  provider: CvAiProvider | null;
  model: string | null;
  hasKey: boolean;
  keyCount?: number;
  keyPreviews?: string[];
  extractionProvider: CvAiExtractionProvider;
  extractionModel: string | null;
  ollamaModels: string[];
  lmStudioModels?: string[];
  envFallbackConfigured?: boolean;
  effectiveCloudSource?: string;
  audioSupported?: boolean;
}

export interface UpdateCvAiSettingsInput {
  provider: CvAiProvider;
  model: string;
  apiKey?: string;
  apiKeys?: string[];
  appendKeys?: boolean;
  extractionProvider: CvAiExtractionProvider;
  extractionModel?: string;
}

const path = "/v1/user-ai/settings";

export const cvAiSettingsApi = {
  async get(signal?: AbortSignal) {
    return (await axios.get<CvAiSettings>(path, { signal })).data;
  },
  async models(provider: CvAiProvider, apiKey: string | undefined, signal: AbortSignal) {
    return (await axios.post<CvAiModelOption[]>(path, { provider, apiKey }, {
      params: { action: "models" }, signal, timeout: 15000,
    })).data;
  },
  async update(input: UpdateCvAiSettingsInput) {
    return (await axios.put<CvAiSettings>(path, input)).data;
  },
};
