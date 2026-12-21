import { useQuery } from "@tanstack/react-query";
import client from "@/shared/api/axios";

export interface GeminiCredential {
    id: string;
    projectId: string;
    lastFour: string;
    enabled: boolean;
    invalid: boolean;
    selected: boolean;
    createdAt: string;
}

export interface GeminiUsage {
    projectId: string;
    model: string;
    requestsToday: number;
    requestsMinute: number;
    tokensMinute: number;
    dailyLimit: number;
    minuteLimit: number;
    tokenLimit: number;
    status: "AVAILABLE" | "DAILY_LIMIT" | "RATE_LIMIT" | "TEMPORARY" | "DENIED";
    retryAt: string | null;
}

export const personalKeys = "personal-keys";

const base = "/v1/interviewer-settings/ai";
const keys = base + "/gemini-keys";

export const geminiProjects = {
    fallback: async (project: string) => (await client.get<{
        projectId: string;
        modelId: string | null;
        options: { id: string; name: string }[];
    }>(keys + "/fallback/" + encodeURIComponent(project))).data,
    saveFallback: async (projectId: string, modelId: string | null) => {
        await client.put(keys + "/fallback", { projectId, modelId });
    },
    list: async () => (await client.get<GeminiCredential[]>(keys)).data,
    usage: async () => (await client.get<GeminiUsage[]>(base + "/gemini-usage")).data,
    add: async (apiKeys: string[]) => {
        await client.post(keys, { apiKeys });
    },
    prioritize: async (ids: string[]) => {
        await client.put(keys + "/priority", { ids });
    },
    select: async (projectId: string | null) => {
        await client.put(keys + "/selection", { projectId });
    },
    setEnabled: async (id: string, enabled: boolean) => {
        await client.patch(keys + "/" + encodeURIComponent(id), { enabled });
    },
    remove: async (id: string) => {
        await client.delete(keys + "/" + encodeURIComponent(id));
    },
};

export function useGeminiProjects(enabled: boolean) {
    return useQuery({
        queryKey: ["interviews", "gemini-projects"],
        queryFn: geminiProjects.list,
        enabled,
        retry: false,
        gcTime: 0,
    });
}

export function canUseGemini(keys: GeminiCredential[], legacy: boolean) {
    return keys.some(key => key.selected)
        ? keys.some(key => key.selected && key.enabled && !key.invalid)
        : legacy;
}
