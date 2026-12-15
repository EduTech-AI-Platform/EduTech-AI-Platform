import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AiKeyStatus, AiModelOption, AiProviderCode, AiSettings } from "../types/interview.types";
import AiSettingsPage from "./AiSettingsPage";

const api = vi.hoisted(() => ({
    getCredit: vi.fn(),
    listCredits: vi.fn(),
    grantCredit: vi.fn(),
    getAiSettings: vi.fn(),
    saveAiSettings: vi.fn(),
    listAiModels: vi.fn(),
    saveOwnKey: vi.fn(),
    deleteOwnKey: vi.fn(),
    saveSystemKey: vi.fn(),
    deleteSystemKey: vi.fn(),
}));

vi.mock("../api/interview.api", () => ({ interviewApi: api }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const NOW = "2026-12-10T08:00:00Z";
const GEMINI_KEY = "AIzaSyMyOwnGeminiKeyNotReal012345678";
const QWEN_KEY = "sk-my-own-qwen-key-0123456789abcd";
const QWEN_ADDRESS = "https://ws-test.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1";

const MODELS: AiModelOption[] = [
    { id: "m-gemini", providerCode: "GEMINI", providerName: "Google Gemini", code: "gemini-3.5-flash", name: "Gemini 3.5 Flash" },
    { id: "m-qwen", providerCode: "QWEN", providerName: "Alibaba Qwen", code: "qwen3.8-flash", name: "Qwen 3.8 Flash" },
];

function none(provider: AiProviderCode): AiKeyStatus {
    return { providerCode: provider, configured: false, lastFour: null, baseUrl: null, voiceId: null, updatedAt: null };
}

function saved(provider: AiProviderCode, lastFour: string): AiKeyStatus {
    return { providerCode: provider, configured: true, lastFour, baseUrl: null, voiceId: null, updatedAt: NOW };
}

function settings(change: Partial<AiSettings> = {}): AiSettings {
    return {
        keySource: "SYSTEM",
        modelId: null,
        ownKeys: [none("GEMINI"), none("QWEN")],
        systemKeys: [none("GEMINI"), none("QWEN"), none("ELEVENLABS")],
        canManageSystem: false,
        ...change,
    };
}

function open(current: AiSettings) {
    api.getAiSettings.mockResolvedValue(current);
    api.listAiModels.mockResolvedValue(MODELS);
    api.getCredit.mockResolvedValue({ enforced: true, balanceUsd: 4.5, grantedUsd: 5, spentUsd: 0.5, recentGrants: [], spending: [] });
    api.listCredits.mockResolvedValue([]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(
        <QueryClientProvider client={client}>
            <MemoryRouter><AiSettingsPage /></MemoryRouter>
        </QueryClientProvider>,
    );
}

describe("AiSettingsPage", () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });

    it("starts on the system source with no model to pick when nobody saved a system key", async () => {
        open(settings());

        expect(await screen.findByRole("radio", { name: /System models/ })).toBeChecked();
        expect(screen.getByText("The administrator has not set a system key yet.")).toBeInTheDocument();
        expect(within(screen.getByLabelText("Default model")).queryAllByRole("option")).toHaveLength(1);
        expect(screen.queryByText("System keys")).toBeNull();
    });

    it("offers only the models of the providers that have a key in the chosen source", async () => {
        open(settings({ keySource: "OWN", ownKeys: [none("GEMINI"), saved("QWEN", "abcd")] }));

        await screen.findByLabelText("Default model");
        const options = within(screen.getByLabelText("Default model")).getAllByRole("option").map((option) => option.textContent);
        expect(options).toEqual(["No default (the platform chooses)", "Alibaba Qwen · Qwen 3.8 Flash"]);
    });

    it("saves the source and the model that were picked", async () => {
        api.saveAiSettings.mockResolvedValue(settings());
        open(settings({ systemKeys: [saved("GEMINI", "9999"), none("QWEN")] }));
        const save = await screen.findByRole("button", { name: "Save settings" });
        expect(save).toBeDisabled();

        fireEvent.change(screen.getByLabelText("Default model"), { target: { value: "m-gemini" } });
        fireEvent.click(save);

        await waitFor(() => expect(api.saveAiSettings).toHaveBeenCalledWith("SYSTEM", "m-gemini"));
    });

    it("switching to my own keys with none saved leaves nothing to pick and warns about a model without a key", async () => {
        open(settings({ modelId: "m-qwen", systemKeys: [none("GEMINI"), saved("QWEN", "1111")] }));
        await screen.findByLabelText("Default model");

        fireEvent.click(screen.getByRole("radio", { name: /My own API keys/ }));

        expect(await screen.findByText("No key for Alibaba Qwen")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Save settings" })).toBeDisabled();
    });

    it("saves an own Gemini key without an address and clears the field", async () => {
        api.saveOwnKey.mockResolvedValue(saved("GEMINI", "5678"));
        open(settings());
        const form = within(await screen.findByRole("form", { name: "Google Gemini key" }));

        fireEvent.change(form.getByLabelText("Google Gemini API key"), { target: { value: GEMINI_KEY } });
        fireEvent.click(form.getByRole("button", { name: "Save key" }));

        await waitFor(() => expect(api.saveOwnKey).toHaveBeenCalledWith("GEMINI", { apiKey: GEMINI_KEY, baseUrl: undefined }));
        await waitFor(() => expect(form.getByLabelText("Google Gemini API key")).toHaveValue(""));
    });

    it("needs the workspace address for a Qwen key and sends it", async () => {
        api.saveOwnKey.mockResolvedValue(saved("QWEN", "abcd"));
        open(settings());
        const form = within(await screen.findByRole("form", { name: "Alibaba Qwen key" }));
        fireEvent.change(form.getByLabelText("Alibaba Qwen API key"), { target: { value: QWEN_KEY } });

        expect(form.getByRole("button", { name: "Save key" })).toBeDisabled();
        fireEvent.change(form.getByLabelText("Workspace address"), { target: { value: QWEN_ADDRESS } });
        fireEvent.click(form.getByRole("button", { name: "Save key" }));

        await waitFor(() => expect(api.saveOwnKey).toHaveBeenCalledWith("QWEN", { apiKey: QWEN_KEY, baseUrl: QWEN_ADDRESS }));
    });

    it("refuses a key that does not look like one before sending anything", async () => {
        open(settings());
        const form = within(await screen.findByRole("form", { name: "Google Gemini key" }));

        fireEvent.change(form.getByLabelText("Google Gemini API key"), { target: { value: "short" } });

        expect(form.getByText(/letters, digits, dots, dashes or underscores/)).toBeInTheDocument();
        expect(form.getByRole("button", { name: "Save key" })).toBeDisabled();
        expect(api.saveOwnKey).not.toHaveBeenCalled();
    });

    it("shows only the last four characters of a saved key and removes it on request", async () => {
        api.deleteOwnKey.mockResolvedValue(undefined);
        open(settings({ ownKeys: [saved("GEMINI", "5678"), none("QWEN")] }));
        const form = within(await screen.findByRole("form", { name: "Google Gemini key" }));

        expect(form.getByText(/••••••••5678/)).toBeInTheDocument();
        fireEvent.click(form.getByRole("button", { name: /Remove/ }));

        await waitFor(() => expect(api.deleteOwnKey).toHaveBeenCalledWith("GEMINI"));
    });

    it("lets an administrator, and only an administrator, manage the system keys", async () => {
        api.saveSystemKey.mockResolvedValue(saved("GEMINI", "5678"));
        open(settings({ canManageSystem: true }));
        const section = await screen.findByText("System keys");
        const form = within(screen.getByRole("form", { name: "Google Gemini system key" }));

        fireEvent.change(form.getByLabelText("Google Gemini API key"), { target: { value: GEMINI_KEY } });
        fireEvent.click(form.getByRole("button", { name: "Save key" }));

        expect(section).toBeInTheDocument();
        await waitFor(() => expect(api.saveSystemKey).toHaveBeenCalledWith("GEMINI", { apiKey: GEMINI_KEY, baseUrl: undefined }));
        expect(api.saveOwnKey).not.toHaveBeenCalled();
    });

    it("says a system key that comes from the server configuration cannot be removed here", async () => {
        open(settings({
            canManageSystem: true,
            systemKeys: [none("GEMINI"), { providerCode: "QWEN", configured: true, lastFour: null, baseUrl: QWEN_ADDRESS, voiceId: null, updatedAt: null }],
        }));

        await screen.findByText("System keys");

        expect(screen.getByText(/set by the server configuration/)).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull();
    });

    it("keeps the voice to the system keys: no own key form for it, and its voice id is needed", async () => {
        api.saveSystemKey.mockResolvedValue({ ...saved("ELEVENLABS", "abcd"), voiceId: "21m00Tcm4TlvDq8ikWAM" });
        open(settings({ canManageSystem: true }));
        await screen.findByText("System keys");

        expect(screen.getAllByRole("form").map((form) => form.getAttribute("aria-label"))).toEqual([
            "Google Gemini key", "Alibaba Qwen key", "Give credit",
            "Google Gemini system key", "Alibaba Qwen system key", "ElevenLabs voice system key",
        ]);
        const form = within(screen.getByRole("form", { name: "ElevenLabs voice system key" }));
        fireEvent.change(form.getByLabelText("ElevenLabs voice API key"), { target: { value: "sk_the_voice_key_0123456789abcd" } });
        expect(form.getByRole("button", { name: "Save key" })).toBeDisabled();

        fireEvent.change(form.getByLabelText("Voice id"), { target: { value: "../bad id" } });
        expect(form.getByRole("button", { name: "Save key" })).toBeDisabled();
        fireEvent.change(form.getByLabelText("Voice id"), { target: { value: "21m00Tcm4TlvDq8ikWAM" } });
        fireEvent.click(form.getByRole("button", { name: "Save key" }));

        await waitFor(() => expect(api.saveSystemKey).toHaveBeenCalledWith("ELEVENLABS", {
            apiKey: "sk_the_voice_key_0123456789abcd", baseUrl: undefined, voiceId: "21m00Tcm4TlvDq8ikWAM",
        }));
    });
});
