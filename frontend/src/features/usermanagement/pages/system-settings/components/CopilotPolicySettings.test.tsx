import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { AiCopilotButton } from "@/shared/components/copilot/AiCopilotButton";
import { AiCopilotDrawer } from "@/shared/components/copilot/AiCopilotDrawer";
import { CopilotProvider } from "@/shared/components/copilot/CopilotContext";
import { copilotApi } from "@/shared/components/copilot/copilot.api";
import type { CopilotEffectivePolicy, CopilotPolicyAdminResponse } from "@/shared/components/copilot/copilot.types";
import { CopilotPolicySettings } from "./CopilotPolicySettings";

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    hasPermission: () => true, hasGlobalPermission: () => true, isAccessError: false,
    access: { menuGroups: [] }, user: { email: "admin@example.org" },
  }),
}));

vi.mock("@/shared/components/copilot/copilot.api", () => ({
  copilotApi: { getAdminPolicy: vi.fn(), updateAdminPolicy: vi.fn() },
}));

const data: CopilotPolicyAdminResponse = {
  policy: {
    enabled: true, voiceEnabled: true, directCreateEnabled: true, batchCreateEnabled: true,
    disabledDomains: [], disabledActions: ["CREATE_USER"], disabledQueries: [],
    version: 4, updatedBy: "admin", updatedAt: "2026-12-11T10:00:00Z",
  },
  catalog: {
    domains: [{ domain: "usermanagement", actions: [
      { actionId: "CREATE_USER", requiredPermission: "USER_CREATE", openMode: "FORM", supportsBatch: true },
      { actionId: "SEARCH_USERS", requiredPermission: "USER_READ", openMode: "PAGE", supportsBatch: false },
    ] }, { domain: "course", actions: [
      { actionId: "CREATE_COURSE", requiredPermission: "COURSE_CREATE", openMode: "FORM", supportsBatch: false },
    ] }],
    queries: [
      { id: "audit-modules", service: "audit", permission: "AUDIT_READ", scope: "GLOBAL", title: "Audit modules", example: "List audit modules" },
      { id: "audit-events", service: "audit", permission: "AUDIT_READ", scope: "DEPARTMENT", title: "Audit events", example: "List events" },
      { id: "courses", service: "course", permission: "COURSE_READ", scope: "GLOBAL", title: "Courses", example: "List courses" },
    ],
  },
};

function mount(canUpdate = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  render(<QueryClientProvider client={client}><CopilotPolicySettings canUpdate={canUpdate} /></QueryClientProvider>);
  return { invalidate };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(copilotApi.getAdminPolicy).mockResolvedValue(data);
  vi.mocked(copilotApi.updateAdminPolicy).mockResolvedValue(data.policy);
});

describe("Copilot policy settings", () => {
  it("loads dynamic domains and queries grouped by service with metadata", async () => {
    mount();
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
    expect(await screen.findByRole("switch", { name: "Enable AI Copilot" })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Create User" })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: "Create Course" })).toBeChecked();
    expect(screen.getByText("USER_CREATE")).toBeInTheDocument();
    expect(screen.getAllByText("FORM")).toHaveLength(2);
    expect(screen.getByText(/Last updated by admin at/)).toBeInTheDocument();
    const group = screen.getByRole("group", { name: "audit" });
    expect(within(group).getByText("List audit modules")).toBeInTheDocument();
    expect(within(group).getByText("DEPARTMENT")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "course" })).toBeInTheDocument();
  });

  it("disables all controls for readers", async () => {
    mount(false);
    await screen.findByRole("switch", { name: "Enable AI Copilot" });
    expect(screen.getByText(/Read-only access/)).toBeInTheDocument();
    for (const control of screen.getAllByRole("switch")) expect(control).toBeDisabled();
    for (const name of ["Save Policy", "Discard Changes", "Enable All Defaults"]) {
      expect(screen.getByRole("button", { name })).toBeDisabled();
    }
  });

  it("preserves child state while a domain is disabled and saves the exact policy", async () => {
    const { invalidate } = mount();
    const master = await screen.findByRole("switch", { name: "Enable AI Copilot" });
    fireEvent.click(master);
    expect(screen.getByText(/paused system.wide/i)).toBeInTheDocument();
    fireEvent.click(master);
    fireEvent.click(screen.getByRole("switch", { name: "Voice Input" }));
    const domain = screen.getByRole("switch", { name: "usermanagement" });
    const action = screen.getByRole("switch", { name: "Create User" });
    fireEvent.click(domain);
    expect(action).toBeDisabled();
    expect(action).not.toBeChecked();
    fireEvent.click(domain);
    expect(action).toBeEnabled();
    expect(action).not.toBeChecked();
    fireEvent.click(action);
    fireEvent.click(screen.getByRole("switch", { name: "Audit modules" }));
    expect(screen.getByRole("button", { name: "Discard Changes" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Save Policy" }));
    await waitFor(() => expect(copilotApi.updateAdminPolicy).toHaveBeenCalledWith({
      enabled: true, voiceEnabled: false, directCreateEnabled: true, batchCreateEnabled: true,
      disabledDomains: [], disabledActions: [], disabledQueries: ["audit-modules"], version: 4,
    }));
    for (const key of ["copilot-policy", "copilot-effective-policy", "copilot-queries"]) {
      await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] }));
    }
  });

  it("keeps defaults unsaved and discards changes", async () => {
    mount();
    await screen.findByRole("switch", { name: "Enable AI Copilot" });
    fireEvent.click(screen.getByRole("button", { name: "Enable All Defaults" }));
    expect(screen.getByRole("switch", { name: "Create User" })).toBeChecked();
    expect(copilotApi.updateAdminPolicy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Discard Changes" }));
    expect(screen.getByRole("switch", { name: "Create User" })).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Save Policy" })).toBeDisabled();
  });

  it("shows sanitized errors for load and save failures", async () => {
    vi.mocked(copilotApi.getAdminPolicy).mockRejectedValueOnce(new Error("secret database details"));
    const { unmount } = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><CopilotPolicySettings canUpdate /></QueryClientProvider>);
    expect(await screen.findByRole("alert")).toHaveTextContent(/failed to load/i);
    expect(screen.queryByText(/secret database details/)).not.toBeInTheDocument();
    unmount();
    vi.mocked(copilotApi.updateAdminPolicy).mockRejectedValueOnce(new Error("secret database details"));
    mount();
    await screen.findByRole("switch", { name: "Enable AI Copilot" });
    fireEvent.click(screen.getByRole("switch", { name: "Voice Input" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Policy" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/failed to save/i);
    expect(screen.queryByText(/secret database details/)).not.toBeInTheDocument();
  });
});

describe("policy recovery and cache safety", () => {
  it("requires reloading the latest policy after a conflict before saving again", async () => {
    const latest = { ...data, policy: { ...data.policy, version: 5, voiceEnabled: false } };
    vi.mocked(copilotApi.updateAdminPolicy).mockRejectedValueOnce({ response: { status: 409 } });
    vi.mocked(copilotApi.getAdminPolicy).mockResolvedValueOnce(data).mockResolvedValueOnce(latest);
    mount();
    await screen.findByRole("switch", { name: "Enable AI Copilot" });
    fireEvent.click(screen.getByRole("switch", { name: "Direct Execution" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Policy" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/changed by another/i);
    expect(screen.getByRole("button", { name: "Save Policy" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /reload latest/i }));
    await waitFor(() => expect(screen.getByRole("switch", { name: "Voice Input" })).not.toBeChecked());
    expect(screen.getByRole("switch", { name: "Direct Execution" })).toBeChecked();
    fireEvent.click(screen.getByRole("switch", { name: "Direct Execution" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Policy" }));
    await waitFor(() => expect(copilotApi.updateAdminPolicy).toHaveBeenLastCalledWith(expect.objectContaining({
      version: 5, voiceEnabled: false, directCreateEnabled: false,
    })));
  });

  it("hides cached settings after a failed refetch and allows a safe retry", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><CopilotPolicySettings canUpdate /></QueryClientProvider>);
    await screen.findByRole("switch", { name: "Enable AI Copilot" });
    vi.mocked(copilotApi.getAdminPolicy).mockRejectedValueOnce({ response: { status: 403 }, message: "private details" });
    void client.invalidateQueries({ queryKey: ["copilot-policy"] });
    expect(await screen.findByRole("alert")).toHaveTextContent(/failed to load/i);
    expect(screen.queryByRole("switch", { name: "Enable AI Copilot" })).not.toBeInTheDocument();
    expect(screen.queryByText(/private details/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(await screen.findByRole("switch", { name: "Enable AI Copilot" })).toBeInTheDocument();
  });

  it("immediately closes all cached effective policies while mounted observers refetch", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    const effective = {
      enabled: true, voiceEnabled: true, directCreateEnabled: true, batchCreateEnabled: true,
      allowedActionIds: ["CREATE_USER"], queries: [],
    };
    const activeKey = ["copilot-effective-policy", "active"];
    const otherKey = ["copilot-effective-policy", "other"];
    client.setQueryData(activeKey, effective);
    client.setQueryData(otherKey, effective);
    function Observer() {
      const { data: policy } = useQuery({
        queryKey: activeKey,
        queryFn: () => new Promise<CopilotEffectivePolicy>(() => {}),
      });
      return <CopilotProvider><AiCopilotButton effectivePolicy={policy} /><AiCopilotDrawer effectivePolicy={policy} /></CopilotProvider>;
    }
    vi.mocked(copilotApi.updateAdminPolicy).mockResolvedValue({ ...data.policy, enabled: false, version: 5 });
    render(<MemoryRouter><QueryClientProvider client={client}><Observer /><CopilotPolicySettings canUpdate /></QueryClientProvider></MemoryRouter>);
    await screen.findByRole("switch", { name: "Enable AI Copilot" });
    expect(screen.getByRole("button", { name: "Open AI Copilot" })).toBeInTheDocument();
    const master = screen.getByRole("switch", { name: "Enable AI Copilot" });
    const save = screen.getByRole("button", { name: "Save Policy" });
    fireEvent.click(master);
    fireEvent.click(screen.getByRole("button", { name: "Open AI Copilot" }));
    expect(screen.getByRole("dialog", { name: "AI Copilot" })).toBeInTheDocument();
    fireEvent.click(save);
    expect(await screen.findByText(/currently disabled by your administrator/i)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Message" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Close AI Copilot" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Open AI Copilot" })).not.toBeInTheDocument());
    expect(client.getQueryData(otherKey)).toEqual(expect.objectContaining({
      enabled: false, voiceEnabled: false, directCreateEnabled: false, batchCreateEnabled: false,
      allowedActionIds: [], queries: [],
    }));
  });
});
