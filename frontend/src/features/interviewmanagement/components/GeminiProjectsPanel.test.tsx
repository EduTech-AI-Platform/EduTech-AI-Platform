import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { canUseGemini, type GeminiCredential, useGeminiProjects } from "../api/geminiProjects";
import { GeminiProjectsPanel } from "./GeminiProjectsPanel";

const client = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn(), put: vi.fn(), patch: vi.fn() }));
vi.mock("@/shared/api/axios", () => ({ default: client }));
const path = "/v1/interviewer-settings/ai/gemini-keys";
const entry = {
    id: "one", projectId: "my-project", enabled: true, selected: true,
    invalid: false, lastFour: "2345", createdAt: "2026-03-11T12:00:00Z",
};
const first = "sample-credential-12345";
const second = "sample-credential-00011";

function Panel() {
    return <GeminiProjectsPanel query={useGeminiProjects(true)} hasSingleKey />;
}

function mount(entries: GeminiCredential[] = []) {
    client.get.mockImplementation(async (url: string) => ({ data: url === path ? entries : url.includes("/fallback/") ? {
        projectId: entry.projectId, modelId: null, options: [{ id: "q1", name: "Qwen" }],
    } : [{
        projectId: "my-project", model: "gemini-flash", requestsToday: 20, requestsMinute: 1,
        tokensMinute: 300, status: "DAILY_LIMIT", retryAt: "2026-03-12T07:00:00Z",
        dailyLimit: 20, minuteLimit: 0, tokenLimit: 0,
    }] }));
    render(<QueryClientProvider client={new QueryClient()}><Panel /></QueryClientProvider>);
}

describe("Gemini project controls", () => {
    beforeEach(() => vi.resetAllMocks());

    it("requires an explicit save for the selected project's backup model", async () => {
        mount([entry]);
        const select = await screen.findByLabelText("Question fallback");
        expect(select).toHaveValue("");
        fireEvent.change(select, { target: { value: "q1" } });
        expect(client.put).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", { name: "Save fallback" }));
        await waitFor(() => expect(client.put).toHaveBeenCalledWith(path + "/fallback", { projectId: entry.projectId, modelId: "q1" }));
    });

    it("honors explicit project selection even when the single key is configured", () => {
        expect(canUseGemini([entry], false)).toBe(true);
        expect(canUseGemini([{ ...entry, enabled: false }], true)).toBe(false);
        expect(canUseGemini([{ ...entry, invalid: true }], true)).toBe(false);
        expect(canUseGemini([{ ...entry, selected: false }], false)).toBe(false);
        expect(canUseGemini([], true)).toBe(true);
    });

    it("imports multiple masked keys with deduplication and clears the input", async () => {
        mount();
        fireEvent.click(screen.getByText("Import keys"));
        const dialog = within(await screen.findByRole("dialog"));
        const submit = dialog.getByRole("button", { name: "Import keys" });
        const input = dialog.getByLabelText("API keys");
        expect(input).toHaveAttribute("type", "password");
        expect(dialog.queryByLabelText(/project ID/i)).toBeNull();
        fireEvent.change(input, { target: { value: "bad" } });
        expect(submit).toBeDisabled();
        fireEvent.paste(input, { clipboardData: { getData: () => [first, first, second].join("\n") } });
        expect(dialog.getByText("2 keys ready · 1 duplicate skipped")).toBeVisible();
        fireEvent.click(submit);
        await waitFor(() => expect(client.post).toHaveBeenCalledWith(path, { apiKeys: [first, second] }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        fireEvent.click(screen.getByText("Import keys"));
        expect(screen.getByLabelText("API keys")).toHaveValue("");
    });

    it("combines repeated pastes and multiple files before a single import", async () => {
        mount();
        fireEvent.click(screen.getByText("Import keys"));
        const dialog = within(await screen.findByRole("dialog"));
        const link = dialog.getByRole("link", { name: "Download template" });
        expect(link).toHaveAttribute("download", "gemini-keys-template.txt");
        expect(decodeURIComponent(link.getAttribute("href")!)).toContain("<YOUR_GEMINI_API_KEY_1>\r\n<YOUR_GEMINI_API_KEY_2>");
        const field = dialog.getByLabelText("API keys");
        for (const key of [first, second]) fireEvent.paste(field, { clipboardData: { getData: () => key } });
        const third = "sample-credential-33333";
        const fourth = "sample-credential-44444";
        const files = [third, fourth].map(key => ({ name: "keys.txt", size: 30, text: async () => key }));
        fireEvent.change(dialog.getByLabelText("Choose files"), { target: { files } });
        expect(await dialog.findByText("4 keys ready")).toBeVisible();
        expect(client.post).not.toHaveBeenCalled();
        expect(document.body).not.toHaveTextContent(third);
        fireEvent.click(dialog.getByRole("button", { name: "Remove key 3 ending in 3333" }));
        fireEvent.click(dialog.getByRole("button", { name: "Import keys" }));
        await waitFor(() => expect(client.post).toHaveBeenCalledWith(path, { apiKeys: [first, second, fourth] }));
        expect(client.post).toHaveBeenCalledTimes(1);
    });

    it("prioritizes the full group even when only one matching key is visible", async () => {
        mount([
            { ...entry, projectId: "personal-keys" },
            { ...entry, projectId: "personal-keys", id: "two", lastFour: "0002", invalid: true },
            { ...entry, projectId: "personal-keys", id: "three", lastFour: "0003" },
            { ...entry, projectId: "legacy", id: "legacy", selected: false },
        ]);
        expect(await screen.findByText("Preferred")).toBeVisible();
        expect(screen.getByLabelText("Move key ending in 2345 up")).toBeDisabled();
        expect(screen.getByLabelText("Move key ending in 0003 down")).toBeDisabled();
        fireEvent.change(screen.getByLabelText("Find last four"), { target: { value: "0003" } });
        expect(screen.getByText("#3")).toBeVisible();
        const promote = screen.getByLabelText("Move key ending in 0003 to first");
        await waitFor(() => expect(promote).toBeEnabled());
        fireEvent.click(promote);
        expect(client.put).toHaveBeenCalledWith(path + "/priority", { ids: ["three", "one", "two"] });
    });

    it("preserves priority when a save fails and never exposes the server error", async () => {
        client.put.mockRejectedValue(new Error(first));
        mount([entry, { ...entry, id: "two", lastFour: "0002" }]);
        const down = await screen.findByLabelText("Move key ending in 2345 down");
        await waitFor(() => expect(down).toBeEnabled());
        fireEvent.click(down);
        expect(await screen.findByText(/Could not update keys/)).toBeVisible();
        expect(client.put).toHaveBeenCalledWith(path + "/priority", { ids: ["two", "one"] });
        expect(screen.getByLabelText("Move key ending in 2345 up")).toBeDisabled();
        expect(document.body).not.toHaveTextContent(first);
    });

    it("never displays server errors containing a secret", async () => {
        client.post.mockRejectedValue(new Error(first));
        mount();
        fireEvent.click(screen.getByText("Import keys"));
        const dialog = within(await screen.findByRole("dialog"));
        expect(dialog.queryByLabelText(/project ID/i)).toBeNull();
        fireEvent.change(dialog.getByLabelText("API keys"), { target: { value: first } });
        fireEvent.click(dialog.getByRole("button", { name: "Import keys" }));
        expect(await dialog.findByRole("alert")).toHaveTextContent("Import failed");
        expect(document.body).not.toHaveTextContent(first);
    });

    it("shows local cooldowns and explicitly switches projects only upon confirmation", async () => {
        mount([entry, { ...entry, id: "two", selected: false, projectId: "secondary" }]);
        expect(await screen.findByText("Daily limit")).toBeVisible();
        expect(screen.getByText(/Retry after/)).toBeVisible();
        expect(screen.queryByText("/ 0")).toBeNull();
        fireEvent.change(screen.getByLabelText("View key group"), { target: { value: "secondary" } });
        expect(client.put).not.toHaveBeenCalled();
        expect(screen.queryByText("Daily limit")).toBeNull();
        fireEvent.click(screen.getByText("Use these keys"));
        expect(client.put).toHaveBeenCalledWith(path + "/selection", { projectId: "secondary" });
    });

    it("paginates a thousand records and confirms deletion", async () => {
        mount(Array.from({ length: 1000 }, (_, id) => ({ ...entry, id: String(id), lastFour: String(id).padStart(4, "0") })));
        expect(await screen.findAllByText("Disable")).toHaveLength(8);
        fireEvent.change(screen.getByLabelText("Find last four"), { target: { value: "0999" } });
        await waitFor(() => expect(screen.getByText("Disable")).toBeEnabled());
        fireEvent.click(screen.getByText("Disable"));
        expect(client.patch).toHaveBeenCalledWith(path + "/999", { enabled: false });
        const remove = screen.getByLabelText("Remove key ending in 0999");
        await waitFor(() => expect(remove).toBeEnabled());
        fireEvent.click(remove);
        expect(client.delete).not.toHaveBeenCalled();
        fireEvent.click(screen.getByText("Confirm removal"));
        expect(client.delete).toHaveBeenCalledWith(path + "/999");
    });
});
