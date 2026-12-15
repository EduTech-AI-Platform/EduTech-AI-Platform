import axios from "@/shared/api/axios";

export type CvAiProvider = "GEMINI" | "OPENROUTER";
export type CvAiExtractionProvider = "CLOUD" | "OLLAMA";

export interface CvAiSettings {
  provider: CvAiProvider | null;
  model: string | null;
  hasKey: boolean;
  extractionProvider: CvAiExtractionProvider;
  extractionModel: string | null;
  ollamaModels: string[];
}

export interface UpdateCvAiSettingsInput {
  provider: CvAiProvider;
  model: string;
  apiKey?: string;
  extractionProvider: CvAiExtractionProvider;
  extractionModel?: string;
}

const path = "/v1/cvs/ai-settings";

export const cvAiSettingsApi = {
  async get(signal?: AbortSignal) {
    return (await axios.get<CvAiSettings>(path, { signal })).data;
  },
  async update(input: UpdateCvAiSettingsInput) {
    return (await axios.put<CvAiSettings>(path, input)).data;
  },
};
