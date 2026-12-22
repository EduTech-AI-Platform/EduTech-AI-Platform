import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useRef, useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  useAudioRecorder,
  type UseAudioRecorderOptions,
  type UseAudioRecorderReturn,
} from "@/shared/hooks/useAudioRecorder";
import { AiCopilotButton } from "./AiCopilotButton";
import { AiCopilotDrawer } from "./AiCopilotDrawer";
import { CopilotProvider, useCopilot } from "./CopilotContext";
import { copilotApi } from "./copilot.api";
import { COPILOT_ACTIONS } from "./copilot-actions";
import type { CopilotActionDefinition, CopilotEffectivePolicy, CopilotPlanResponse } from "./copilot.types";

const access = vi.hoisted(() => ({ granted: new Set(["SKILL_CREATE"]), failed: false }));
const hasGlobalPermission = vi.hoisted(() => vi.fn(() => false));
const navigate = vi.hoisted(() => vi.fn());
const writeRequest = vi.hoisted(() => ({
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));
const actionDefinitions = vi.hoisted(() => ({ value: null as unknown }));
const lookups = vi.hoisted(() => ({
  userApi: { getAssignableRoles: vi.fn(), create: vi.fn() },
  departmentApi: { create: vi.fn() },
  getDepartments: vi.fn(),
}));
vi.mock("@/features/usermanagement/api", () => ({ userApi: lookups.userApi, departmentApi: lookups.departmentApi }));
vi.mock("@/shared/auth/api/access.api", () => ({ currentAccessApi: { getDepartments: lookups.getDepartments } }));
const lookups = vi.hoisted(() => ({
  userApi: { getAssignableRoles: vi.fn(), create: vi.fn() },
  departmentApi: { create: vi.fn() },
  getDepartments: vi.fn(),
}));
vi.mock("@/features/usermanagement/api", () => ({ userApi: lookups.userApi, departmentApi: lookups.departmentApi }));
vi.mock("@/shared/auth/api/access.api", () => ({ currentAccessApi: { getDepartments: lookups.getDepartments } }));

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    hasPermission: (code: string) => access.granted.has(code),
    hasGlobalPermission,
    hasGlobalPermission,
    isAccessError: access.failed,
    access: { permissionCodes: [...access.granted], menuGroups: [
      { modules: access.modules },
    ] },
  }),
}));
vi.mock("@/shared/hooks/useAudioRecorder", () => ({ useAudioRecorder: vi.fn() }));
vi.mock("@/shared/api/axios", () => ({ default: writeRequest }));
vi.mock("./copilot.api", () => ({ copilotApi: { planText: vi.fn(), planAudio: vi.fn(), transcribeAudio: vi.fn() } }));
vi.mock("./copilot.api", () => ({ copilotApi: { planText: vi.fn(), planAudio: vi.fn(), transcribeAudio: vi.fn() } }));
vi.mock("./copilot-actions", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./copilot-actions")>();
  return {
    ...actual,
    getAllowedCopilotActions: (hasPermission: (code: string) => boolean) => {
      const override = actionDefinitions.value as readonly CopilotActionDefinition[] | null;
      return override
        ? override.filter(({ requiredPermission }) => hasPermission(requiredPermission))
        : actual.getAllowedCopilotActions(hasPermission);
    },
  };
});
vi.mock("react-router-dom", async (importOriginal) => ({
  ...await importOriginal<typeof import("react-router-dom")>(),
  useNavigate: () => navigate,
}));

const skillPlan: CopilotPlanResponse = {
  status: "READY",
  actionId: "CREATE_SKILL",
  targetRoute: "/skills",
  openMode: "modal",
  transcript: "Add skill K8S Kubernetes",
  assistantMessage: "Review the proposed skill before creating it.",
  fields: { code: "K8S", name: "Kubernetes" },
  missingFields: [],
  warnings: [],
};
const locationPlan: CopilotPlanResponse = {
  status: "READY", actionId: "CREATE_LOCATION", targetRoute: "/location-department", openMode: "modal",
  transcript: "Create Hanoi location", assistantMessage: "Review the proposed location before creating it.",
  fields: { code: "HN", name: "Hanoi" }, missingFields: [], warnings: [],
};
const departmentPlan: CopilotPlanResponse = {
  status: "READY", actionId: "CREATE_DEPARTMENT", targetRoute: "/location-department", openMode: "modal",
  transcript: "Create Engineering department", assistantMessage: "Review the proposed department before creating it.",
  fields: { code: "ENG", name: "Engineering" }, missingFields: [], warnings: [],
};
const recordedAudio = new Blob(["voice"], { type: "audio/webm" });
const startRecording = vi.fn<() => Promise<void> | undefined>();
const stopRecording = vi.fn();
const clearRecording = vi.fn();
let recordingElapsedSeconds = 0;

function useMockAudioRecorder(options?: UseAudioRecorderOptions): UseAudioRecorderReturn {
  const [recording, setRecording] = useState(false);
  const microphoneSession = useRef<symbol | null>(null);
  return {
    isSupported: true,
    status: recording ? "recording" : "idle",
    elapsedSeconds: recording ? recordingElapsedSeconds : 0,
    maxDurationSeconds: options?.maxDurationSeconds ?? 60,
    maxDurationSeconds: options?.maxDurationSeconds ?? 60,
    audioBlob: null,
    mimeType: "audio/webm",
    error: null,
    startRecording: async () => {
      const session = Symbol();
      microphoneSession.current = session;
      await startRecording();
      if (microphoneSession.current === session) setRecording(true);
    },
    stopRecording: () => {
      stopRecording();
      setRecording(false);
      options?.onRecordingComplete?.(recordedAudio, 1);
    },
    clearRecording: () => {
      clearRecording();
      microphoneSession.current = null;
      setRecording(false);
    },
  };
}

function DraftProbe() {
  const { pendingDraft } = useCopilot();
  return <output data-testid="pending-draft">{JSON.stringify(pendingDraft)}</output>;
}

function mount() {
  return render(<TestApp />);
}

function TestApp({ client = new QueryClient() }: { client?: QueryClient }) {
  return (
    <MemoryRouter initialEntries={["/dashboard"]}>
      <QueryClientProvider client={client}>
        <CopilotProvider>
          <AiCopilotButton />
          <AiCopilotDrawer />
          <DraftProbe />
          <input aria-label="Outside input" />
          <textarea aria-label="Outside textarea" />
          <div contentEditable suppressContentEditableWarning><span>Editable note</span></div>
        </CopilotProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

function openDrawer() {
  const trigger = screen.getByRole("button", { name: "Open AI Copilot" });
  trigger.focus();
  fireEvent.click(trigger);
  return screen.getByRole("dialog", { name: "AI Copilot" });
}

function sendText(dialog: HTMLElement, message: string) {
  const textbox = within(dialog).getByRole("textbox", { name: "Message" });
  fireEvent.change(textbox, { target: { value: message } });
  fireEvent.keyDown(textbox, { key: "Enter" });
}

describe("AI Copilot drawer", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actionDefinitions.value = null;
    access.granted = new Set(["SKILL_CREATE"]);
    access.failed = false;
    access.modules = defaultMenuModules.map(item => ({ ...item }));
    recordingElapsedSeconds = 0;
    vi.mocked(useAudioRecorder).mockImplementation(useMockAudioRecorder);
  });


  it("preserves saved history through temporary policy failure and reordered permissions", () => {
    const key = "copilot.chat.sessions.v1:policy-recovery";
    localStorage.setItem(key, JSON.stringify([{
      id: "session", title: "Saved", createdAt: 1, updatedAt: 1,
      messages: [{ id: "message", role: "user", content: "Saved question" }],
    }]));
    const view = render(<TestApp userKey="policy-recovery" policy={fullPolicy} />);
    view.rerender(<TestApp userKey="policy-recovery" policy={{ ...fullPolicy, enabled: false,
      allowedActionIds: [], queries: [] }} />);
    expect(screen.queryByRole("button", { name: "Open AI Copilot" })).not.toBeInTheDocument();
    view.rerender(<TestApp userKey="policy-recovery" policy={{ ...fullPolicy,
      allowedActionIds: [...fullPolicy.allowedActionIds].reverse() }} />);
    expect(openDrawer()).toHaveTextContent("Saved question");
    view.unmount();
    localStorage.removeItem(key);
  });

  it("hides saved query answers after their source is revoked", () => {
    const key = "copilot.chat.sessions.v1:query-revoked";
    const query = { id: "skills", title: "Skills", example: "List skills" };
    const plan = { status: "ANSWER", actionId: "QUERY_DATA", targetRoute: null, openMode: null,
      transcript: "List skills", assistantMessage: "Sensitive answer", fields: {},
      missingFields: [], warnings: [], result: { queryId: "skills", title: "Skills", format: "TABLE",
        columns: ["Name"], rows: [["Sensitive row"]], scoped: false, truncated: false } };
    localStorage.setItem(key, JSON.stringify([{
      id: "session", title: "Saved", createdAt: 1, updatedAt: 1,
      messages: [{ id: "message", role: "assistant", content: "Sensitive answer", plan }],
    }]));
    const view = render(<TestApp userKey="query-revoked" policy={{ ...fullPolicy, queries: [query] }} />);
    openDrawer();
    expect(screen.getByText("Sensitive row")).toBeInTheDocument();
    view.rerender(<TestApp userKey="query-revoked" policy={{ ...fullPolicy, queries: [] }} />);
    expect(screen.queryByText("Sensitive row")).not.toBeInTheDocument();
    expect(screen.queryByText("Sensitive answer")).not.toBeInTheDocument();
    view.unmount();
    localStorage.removeItem(key);
  });

  it("shows a safe notice for a fresh query error without revealing its response text", async () => {
    vi.mocked(copilotApi.planText).mockResolvedValue({ ...skillPlan, status: "ANSWER",
      actionId: "QUERY_DATA", result: null, assistantMessage: "Private upstream detail" });
    const view = render(<TestApp userKey="fresh-query-error" policy={fullPolicy} />);
    const dialog = openDrawer();
    sendText(dialog, "Find data");
    expect(await within(dialog).findByText("Could not retrieve the requested data. Please try again.")).toBeInTheDocument();
    expect(within(dialog).queryByText("Private upstream detail")).not.toBeInTheDocument();
    view.unmount();
    localStorage.removeItem("copilot.chat.sessions.v1:fresh-query-error");
  });

  it("hides legacy query answers without a verifiable source", () => {
    const key = "copilot.chat.sessions.v1:legacy-query";
    const plan = { status: "ANSWER", actionId: "QUERY_DATA", result: {
      title: "Skills", format: "TABLE", columns: ["Name"], rows: [["Legacy secret"]], scoped: false, truncated: false,
    } };
    localStorage.setItem(key, JSON.stringify([{
      id: "session", title: "Saved", createdAt: 1, updatedAt: 1,
      messages: [{ id: "message", role: "assistant", content: "Legacy secret", plan }],
    }]));
    const view = render(<TestApp userKey="legacy-query" policy={fullPolicy} />);
    openDrawer();
    expect(screen.queryByText("Legacy secret")).not.toBeInTheDocument();
    view.unmount();
    localStorage.removeItem(key);
  });

  it("hides the trigger and ignores shortcuts when policy is disabled", () => {
    render(<TestApp policy={{ ...fullPolicy, enabled: false }} />);
    expect(screen.queryByRole("button", { name: "Open AI Copilot" })).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.queryByRole("dialog", { name: "AI Copilot" })).not.toBeInTheDocument();
  });

  it("intersects policy and RBAC for chips and planner requests", async () => {
    access.granted = new Set(["SKILL_CREATE", "USER_CREATE"]);
    vi.mocked(copilotApi.planText).mockResolvedValue(skillPlan);
    render(<TestApp policy={{ ...fullPolicy, allowedActionIds: ["CREATE_SKILL", "QUERY_DATA"] }} />);
    const dialog = openDrawer();
    expect(within(dialog).queryByRole("button", { name: "Create User" })).not.toBeInTheDocument();
    sendText(dialog, "Add skill");
    expect(copilotApi.planText).toHaveBeenCalledWith(expect.objectContaining({
      allowedActionIds: ["CREATE_SKILL", "QUERY_DATA"],
    }), expect.any(AbortSignal));
  });

  it("hides voice controls when voice is disabled", () => {
    render(<TestApp policy={{ ...fullPolicy, voiceEnabled: false }} />);
    const dialog = openDrawer();
    expect(within(dialog).queryByRole("button", { name: "Record voice" })).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText("Recording auto-stop duration")).not.toBeInTheDocument();
  });

  it.each([
    { directCreateEnabled: false, batchCreateEnabled: true },
    { directCreateEnabled: true, batchCreateEnabled: false },
  ])("limits review controls for policy %o", async flags => {
    const skill = COPILOT_ACTIONS.find(({ id }) => id === "CREATE_SKILL")!;
    actionDefinitions.value = [{ ...skill, executeCreate: vi.fn() }];
    vi.mocked(copilotApi.planText).mockResolvedValue({
      ...skillPlan, items: [
        { fields: skillPlan.fields, missingFields: [], warnings: [] },
        { fields: { code: "S2", name: "Second" }, missingFields: [], warnings: [] },
      ],
    });
    render(<TestApp policy={{ ...fullPolicy, ...flags }} />);
    const dialog = openDrawer();
    sendText(dialog, "Add skills");
    const card = await within(dialog).findByRole("region", { name: "Action Confirmation" });
    expect(within(card).queryByRole("checkbox")).not.toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: /Create Selected/ })).not.toBeInTheDocument();
    if (!flags.directCreateEnabled) {
      expect(within(card).queryByRole("button", { name: "Create Now" })).not.toBeInTheDocument();
      expect(within(card).getAllByRole("button", { name: "Open & Prefill Form" }).length).toBeGreaterThan(0);
    }
  });

  it("shows only the first review when a saved batch is opened with batch creation disabled", () => {
    const skill = COPILOT_ACTIONS.find(({ id }) => id === "CREATE_SKILL")!;
    actionDefinitions.value = [{ ...skill, executeCreate: vi.fn() }];
    const plan = { ...skillPlan, items: [
      { fields: { code: "FIRST" }, missingFields: [], warnings: [] },
      { fields: { code: "SECOND" }, missingFields: [], warnings: [] },
    ] };
    const key = "copilot.chat.sessions.v1:batch-policy-test";
    localStorage.setItem(key, JSON.stringify([{
      id: "session", title: "Saved", createdAt: 1, updatedAt: 1,
      messages: [{ id: "message", role: "assistant", content: "Review", plan }],
    }]));
    const view = render(<TestApp userKey="batch-policy-test" policy={{ ...fullPolicy, batchCreateEnabled: false }} />);
    try {
      const dialog = openDrawer();
      const card = within(dialog).getByRole("region", { name: "Action Confirmation" });
      expect(within(card).getByText("FIRST")).toBeInTheDocument();
      expect(within(card).queryByText("SECOND")).not.toBeInTheDocument();
      expect(within(card).getByText(/additional items/i)).toBeInTheDocument();
      expect(within(card).getAllByRole("button", { name: "Create Now" })).toHaveLength(1);
      expect(within(card).queryByRole("checkbox")).not.toBeInTheDocument();
    } finally {
      view.unmount();
      localStorage.removeItem(key);
    }
  });

  it("keeps an open drawer safe and disabled when policy is revoked", () => {
    const client = new QueryClient();
    const view = render(<TestApp client={client} policy={fullPolicy} />);
    openDrawer();
    view.rerender(<TestApp client={client} policy={{ ...fullPolicy, enabled: false }} />);
    const dialog = screen.getByRole("dialog", { name: "AI Copilot" });
    expect(within(dialog).getByText("AI Copilot is currently disabled by your administrator.")).toBeInTheDocument();
    expect(within(dialog).getByRole("textbox", { name: "Message" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("renders starter chips filtered by RBAC and sends text prompt to copilotApi.planText", async () => {
    vi.mocked(copilotApi.planText).mockResolvedValue(skillPlan);
    mount();
    const dialog = openDrawer();
    const skillStarter = COPILOT_ACTIONS.find(({ id }) => id === "CREATE_SKILL")?.starterPrompt;
    const skillButton = within(dialog).getByRole("button", { name: "Create Skill" });
    expect(skillStarter).toBeTruthy();
    expect(skillButton).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Create User" })).not.toBeInTheDocument();
    fireEvent.click(skillButton);
    expect(within(dialog).getByRole("textbox", { name: "Message" })).toHaveValue(skillStarter);
    sendText(dialog, "Add skill K8S Kubernetes");

    expect(copilotApi.planText).toHaveBeenCalledExactlyOnceWith({
      message: "Add skill K8S Kubernetes",
      currentRoute: "/dashboard",
      allowedActionIds: ["CREATE_SKILL", "QUERY_DATA"],
      history: [],
    }, expect.any(AbortSignal));
    }, expect.any(AbortSignal));
    expect(await within(dialog).findByText(skillPlan.assistantMessage)).toBeInTheDocument();
    const card = within(dialog).getByRole("region", { name: "Action Confirmation" });
    expect(within(card).getByText("Create Skill")).toBeInTheDocument();
    expect(card).not.toHaveTextContent("/skills");
    expect(within(card).getByRole("row", { name: "Code K8S" })).toBeInTheDocument();
    expect(within(card).getByRole("row", { name: "Name Kubernetes" })).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Open & Prefill Form" })).toBeEnabled();
  });

  describe("direct create", () => {
    const first = { fields: { ...skillPlan.fields, categoryId: 97861 }, missingFields: [], warnings: [] };
    const second = { ...first, fields: { code: "S2", name: "Second", categoryId: 97862 } };
    const incomplete = { fields: { code: "S3" }, missingFields: ["categoryId"], warnings: ["internal catalog failure"] };
    const batch = { ...skillPlan, items: [first, second, incomplete] };
    const executeCreate = vi.fn<NonNullable<CopilotActionDefinition["executeCreate"]>>();
    const context = { hasGlobalPermission, isActive: expect.any(Function) };

    async function review(plan: CopilotPlanResponse) {
      const skill = COPILOT_ACTIONS.find(({ id }) => id === "CREATE_SKILL")!;
      actionDefinitions.value = [{ ...skill, executeCreate }];
      vi.mocked(copilotApi.planText).mockResolvedValue(plan);
      const client = new QueryClient();
      const invalidate = vi.spyOn(client, "invalidateQueries");
      const view = render(<TestApp client={client} />);
      const dialog = openDrawer();
      sendText(dialog, "Add skills");
      const card = await within(dialog).findByRole("region", { name: "Action Confirmation" });
      expect(executeCreate).not.toHaveBeenCalled();
      return { card, invalidate, view, client };
    }

    it("blocks direct creation for STAFF without roles while keeping form review available", async () => {
      access.granted = new Set(["USER_CREATE"]);
      const user = COPILOT_ACTIONS.find(({ id }) => id === "CREATE_USER")!;
      actionDefinitions.value = [{ ...user, executeCreate }];
      vi.mocked(copilotApi.planText).mockResolvedValue({
        ...skillPlan,
        actionId: "CREATE_USER",
        targetRoute: "/users/create",
        openMode: "page",
        fields: { userType: "STAFF", firstName: "An", email: "an@example.org" },
        missingFields: [],
      });
      mount();
      const dialog = openDrawer();
      sendText(dialog, "Create users");
      const card = await within(dialog).findByRole("region", { name: "Action Confirmation" });
      expect(card).toHaveTextContent("Still needed in form: Roles");
      expect(within(card).getByRole("button", { name: "Open & Prefill Form" })).toBeEnabled();
      expect(within(card).getByRole("button", { name: "Create Now" })).toBeDisabled();

      expect(executeCreate).not.toHaveBeenCalled();
      expect(lookups.userApi.create).not.toHaveBeenCalled();
    });

    it("unchecks STAFF batch items without roles but keeps ready trainees selected", async () => {
      access.granted = new Set(["USER_CREATE"]);
      const user = COPILOT_ACTIONS.find(({ id }) => id === "CREATE_USER")!;
      actionDefinitions.value = [{ ...user, executeCreate }];
      vi.mocked(copilotApi.planText).mockResolvedValue({
        ...skillPlan,
        actionId: "CREATE_USER",
        targetRoute: "/users/create",
        openMode: "page",
        fields: { userType: "STAFF", firstName: "An", email: "an@example.org" },
        missingFields: [],
        items: [
          { fields: { userType: "STAFF", firstName: "An", email: "an@example.org" }, missingFields: [], warnings: [] },
          { fields: { userType: "TRAINEE", firstName: "Binh", email: "binh@example.org" }, missingFields: [], warnings: [] },
        ],
      });
      mount();
      const dialog = openDrawer();
      sendText(dialog, "Create users");
      const card = await within(dialog).findByRole("region", { name: "Action Confirmation" });
      const staffSelection = within(card).getAllByRole("checkbox")[0];
      const traineeSelection = within(card).getAllByRole("checkbox")[1];
      expect(card).toHaveTextContent("Roles");
      expect(staffSelection).not.toBeChecked();
      expect(traineeSelection).toBeChecked();
      expect(within(card).getByRole("button", { name: "Create Selected (1)" })).toBeEnabled();
      expect(executeCreate).not.toHaveBeenCalled();
      expect(lookups.userApi.create).not.toHaveBeenCalled();
    });

    it("shows a safe count when requested batch items could not be prepared", async () => {
      const { card } = await review({ ...batch, omittedItemCount: 2 });
      expect(card).toHaveTextContent("2 requested items were omitted because it could not be prepared");
      expect(card).not.toHaveTextContent("categoryId");
    });

    it("waits for confirmation, locks both buttons and preserves success across reopening", async () => {
      let finish!: () => void;
      executeCreate.mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }));
      const { card, invalidate } = await review({ ...skillPlan, ...first });
      const create = within(card).getByRole("button", { name: "Create Now" });
      const form = within(card).getByRole("button", { name: "Open & Prefill Form" });
      expect(create.parentElement).toHaveClass("flex", "justify-center");
      expect(form).toBeEnabled();
      fireEvent.click(create);
      fireEvent.click(create);
      expect(create).toBeDisabled();
      expect(form).toBeDisabled();
      expect(executeCreate).toHaveBeenCalledExactlyOnceWith(first.fields, context);
      expect(invalidate).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Close AI Copilot" }));
      expect(within(openDrawer()).getByRole("button", { name: "Create Now" })).toBeDisabled();
      await act(async () => finish());
      expect(screen.getByText("Created")).toBeInTheDocument();
      for (const queryKey of [["skill"], ["relation"], ["user-edit-skill-options"]]) {
        expect(invalidate).toHaveBeenCalledWith({ queryKey });
      }
      fireEvent.click(screen.getByRole("button", { name: "Close AI Copilot" }));
      expect(within(openDrawer()).getByText("Created")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Create Now" })).not.toBeInTheDocument();
      expect(navigate).not.toHaveBeenCalled();
    });

    it("keeps the manual form available when required fields are missing", async () => {
      const { card } = await review({ ...skillPlan, ...incomplete, items: [incomplete] });
      expect(card).toHaveTextContent("Still needed in form: Category");
      expect(within(card).getByRole("button", { name: "Create Now" })).toBeDisabled();
      fireEvent.click(within(card).getByRole("button", { name: "Open & Prefill Form" }));
      expect(navigate).toHaveBeenCalledWith("/skills");
      expect(executeCreate).not.toHaveBeenCalled();
    });

    it("creates selected rows sequentially, conceals internal details and retries only failures", async () => {
      let finish!: () => void;
      executeCreate.mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }))
        .mockRejectedValueOnce(new Error("duplicate categoryId 97862 /skills"))
        .mockResolvedValueOnce(undefined);
      const { card, invalidate } = await review({ ...batch, assistantMessage: "categoryId=97861 /skills", warnings: ["unsafe"] });
      expect(card).toHaveTextContent("Some details or items were skipped.");
      expect(card).not.toHaveTextContent("unsafe");
      const [one, two, three] = within(card).getAllByRole("checkbox");
      expect(one).toHaveAccessibleName("Item 1");
      expect(one).toBeChecked();
      expect(two).toBeChecked();
      expect(three).not.toBeChecked();
      expect(three).toBeDisabled();
      expect(within(card).getAllByRole("row", { name: "Category Selected" })).toHaveLength(2);
      expect(card).toHaveTextContent("Still needed in form: Category");
      fireEvent.click(one);
      expect(within(card).getByRole("button", { name: "Create Selected (1)" })).toBeEnabled();
      fireEvent.click(one);
      const create = within(card).getByRole("button", { name: "Create Selected (2)" });
      fireEvent.click(create);
      fireEvent.click(create);
      expect(executeCreate).toHaveBeenCalledExactlyOnceWith(first.fields, context);
      expect(card).toHaveTextContent("Creating item 1 of 3");
      expect(two).toBeDisabled();
      await act(async () => finish());
      expect(executeCreate).toHaveBeenNthCalledWith(2, second.fields, context);
      expect(one).toBeDisabled();
      expect(within(card).getByText("Created")).toBeInTheDocument();
      expect(card).toHaveTextContent("Could not create");
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ["skill"] });
      expect(screen.getByRole("log")).not.toHaveTextContent(/categoryId|9786|\/skills|internal catalog failure|duplicate/);
      fireEvent.click(within(card).getByRole("button", { name: "Retry Failed" }));
      await waitFor(() => expect(within(card).getAllByText("Created")).toHaveLength(2));
      expect(executeCreate).toHaveBeenCalledTimes(3);
      expect(executeCreate).toHaveBeenLastCalledWith(second.fields, context);
      expect(within(card).queryByRole("button", { name: "Retry Failed" })).not.toBeInTheDocument();
    });

    it("continues after a failure, skips unchecked rows and opens only the requested draft", async () => {
      executeCreate.mockRejectedValueOnce(new Error("unsafe")).mockResolvedValueOnce(undefined);
      const { card } = await review({ ...batch, items: [first, second, incomplete, second] });
      fireEvent.click(within(card).getByRole("checkbox", { name: "Item 4" }));
      fireEvent.click(within(card).getByRole("button", { name: "Create Selected (2)" }));
      expect(await within(card).findByText("Created")).toBeInTheDocument();
      for (const [index, expected] of [[0, first], [2, incomplete]] as const) {
        const row = screen.getAllByRole("listitem")[index];
        fireEvent.click(within(row).getByRole("button", { name: "Open in form" }));
        expect(JSON.parse(screen.getByTestId("pending-draft").textContent ?? "").fields).toEqual(expected.fields);
        expect(navigate).toHaveBeenCalledWith("/skills");
        openDrawer();
      }
      expect(executeCreate).toHaveBeenCalledTimes(2);
    });

    it("rechecks permission at click time and stops queued writes after a session change", async () => {
      let finish!: () => void;
      executeCreate.mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }));
      const { card, view, client } = await review(batch);
      const create = within(card).getByRole("button", { name: "Create Selected (2)" });
      access.granted.clear();
      fireEvent.click(create);
      expect(executeCreate).not.toHaveBeenCalled();
      access.granted.add("SKILL_CREATE");
      fireEvent.click(create);
      expect(executeCreate).toHaveBeenCalledTimes(1);
      access.granted.add("ROLE_READ");
      view.rerender(<TestApp client={client} />);
      await act(async () => finish());
      expect(executeCreate).toHaveBeenCalledTimes(1);
      expect(within(openDrawer()).queryByText("Created")).not.toBeInTheDocument();
    });

    it("distinguishes a failed create from a successful create followed by a cache error", async () => {
      executeCreate.mockRejectedValueOnce(new Error("sensitive")).mockResolvedValueOnce(undefined);
      const { card, invalidate } = await review({ ...skillPlan, ...first });
      fireEvent.click(within(card).getByRole("button", { name: "Create Now" }));
      const retry = await within(card).findByRole("button", { name: "Retry Failed" });
      expect(card).not.toHaveTextContent("sensitive");
      expect(invalidate).not.toHaveBeenCalled();
      invalidate.mockRejectedValueOnce(new Error("cache error"));
      fireEvent.click(retry);
      expect(await within(card).findByText("Created")).toBeInTheDocument();
      expect(within(card).queryByRole("button")).not.toBeInTheDocument();
      expect(executeCreate).toHaveBeenCalledTimes(2);
    });

    it("stops queued writes when chat is cleared and never restores stale outcomes", async () => {
      let finish!: () => void;
      executeCreate.mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }));
      const { card } = await review(batch);
      fireEvent.click(within(card).getByRole("button", { name: "Create Selected (2)" }));
      fireEvent.click(screen.getByRole("button", { name: "Clear chat" }));
      await act(async () => finish());
      expect(executeCreate).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("log")).toBeEmptyDOMElement();
    });

    it.each(["role", "user department", "parent department"])(
      "stops the real executor if the session or chat changes during a %s lookup", async lookup => {
        const department = lookup === "parent department";
        access.granted = new Set([department ? "DEPARTMENT_CREATE" : "USER_CREATE"]);
        hasGlobalPermission.mockReturnValue(lookup === "role");
        const roles = [{ id: 3, name: "Trainee" }];
        const departments = [{ id: 8 }];
        lookups.userApi.getAssignableRoles.mockResolvedValue(roles);
        let release!: () => void;
        const pending = lookup === "role" ? lookups.userApi.getAssignableRoles : lookups.getDepartments;
        pending.mockReturnValueOnce(new Promise(resolve => {
          release = () => resolve(lookup === "role" ? roles : departments);
        }));
        vi.mocked(copilotApi.planText).mockResolvedValueOnce(department ? {
          ...departmentPlan, fields: { ...departmentPlan.fields, locationId: 5, parentDepartmentId: 8 },
        } : {
          ...skillPlan, actionId: "CREATE_USER", targetRoute: "/users/create", openMode: "page",
          fields: { userType: "TRAINEE", firstName: "Lan", email: "lan@example.org", dateOfBirth: "2001-05-01" },
        });
        const view = mount();
        sendText(openDrawer(), "Add a record");
        fireEvent.click(await screen.findByRole("button", { name: "Create Now" }));
        await waitFor(() => expect(pending).toHaveBeenCalledOnce());
        if (lookup === "user department") {
          fireEvent.click(screen.getByRole("button", { name: "Clear chat" }));
        } else {
          access.granted.add("ROLE_READ");
          view.rerender(<TestApp />);
        }
        await act(async () => release());
        expect(lookups.userApi.create).not.toHaveBeenCalled();
        expect(lookups.departmentApi.create).not.toHaveBeenCalled();
      },
    );

    it("masks shorthand references in batch fields and assistant replies regardless of language", async () => {
      const { card } = await review({
        ...batch, assistantMessage: "Linked to #97861",
        items: [first, { ...second, fields: { ...second.fields, description: "Liên kết phòng ban # 97862" } }],
      });
      expect(screen.getByRole("log")).not.toHaveTextContent(/97861|97862/);
      expect(within(card).getByRole("row", { name: "Description Provided" })).toBeInTheDocument();
    });

    it.each([undefined, 408, 502])("requires manual verification for ambiguous HTTP outcome %s", async status => {
      executeCreate.mockRejectedValueOnce({ isAxiosError: true, response: status ? { status } : undefined })
        .mockRejectedValueOnce({ isAxiosError: true, response: { status: 422 } })
        .mockResolvedValueOnce(undefined);
      const { card } = await review({ ...batch, items: [first, second] });
      fireEvent.click(within(card).getByRole("button", { name: "Create Selected (2)" }));
      const retry = await within(card).findByRole("button", { name: "Retry Failed" });
      const [row] = within(card).getAllByRole("listitem");
      expect(row).toHaveTextContent("Could not confirm creation");
      expect(within(row).getByRole("checkbox")).toBeDisabled();
      expect(within(row).queryByRole("button")).not.toBeInTheDocument();
      fireEvent.click(retry);
      expect(await within(card).findByText("Created")).toBeInTheDocument();
      expect(executeCreate).toHaveBeenCalledTimes(3);
      expect(executeCreate.mock.calls[2][0]).toEqual(second.fields);
      expect(within(card).queryByRole("button")).not.toBeInTheDocument();
    });

    it("never displays or forwards forbidden fields to generic executors", async () => {
      executeCreate.mockResolvedValueOnce(undefined);
      const fields = { ...first.fields, id: 99876, password: "hidden", confirmPassword: "hidden" };
      const { card } = await review({ ...skillPlan, fields });
      expect(card).not.toHaveTextContent(/password|hidden|99876/i);
      fireEvent.click(within(card).getByRole("button", { name: "Create Now" }));
      expect(await within(card).findByText("Created")).toBeInTheDocument();
      expect(executeCreate).toHaveBeenCalledExactlyOnceWith(first.fields, context);
    });
  });

  it("renders location and department confirmation cards and stages pending drafts", async () => {
    access.granted = new Set(["LOCATION_CREATE", "DEPARTMENT_CREATE"]);
    vi.mocked(copilotApi.planText).mockResolvedValueOnce(locationPlan).mockResolvedValueOnce(departmentPlan);
    mount();
    let dialog = openDrawer();
    expect(within(dialog).getByRole("button", { name: "Create Location" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Create Department" })).toBeInTheDocument();

    sendText(dialog, "Create Hanoi location");
    const locationCard = await within(dialog).findByRole("region", { name: "Action Confirmation" });
    expect(within(locationCard).getByText("Create Location")).toBeInTheDocument();
    fireEvent.click(within(locationCard).getByRole("button", { name: "Open & Prefill Form" }));
    expect(navigate).toHaveBeenCalledWith("/location-department");
    expect(JSON.parse(screen.getByTestId("pending-draft").textContent ?? "")).toMatchObject({
      actionId: "CREATE_LOCATION", targetRoute: "/location-department", openMode: "modal",
    });

    dialog = openDrawer();
    sendText(dialog, "Create Engineering department");
    await within(dialog).findByText(departmentPlan.assistantMessage);
    const departmentCards = await within(dialog).findAllByRole("region", { name: "Action Confirmation" });
    const departmentCard = departmentCards[departmentCards.length - 1];
    expect(within(departmentCard).getByText("Create Department")).toBeInTheDocument();
    fireEvent.click(within(departmentCard).getByRole("button", { name: "Open & Prefill Form" }));
    expect(navigate).toHaveBeenCalledWith("/location-department");
    expect(JSON.parse(screen.getByTestId("pending-draft").textContent ?? "")).toMatchObject({
      actionId: "CREATE_DEPARTMENT", targetRoute: "/location-department", openMode: "modal",
    });
  });

  it("clicking Open & Prefill Form stores pendingDraft and navigates to targetRoute without auto-submitting", async () => {
    vi.mocked(copilotApi.planText).mockResolvedValue(skillPlan);
    mount();
    const dialog = openDrawer();
    sendText(dialog, "Add skill K8S Kubernetes");

    expect(screen.getByTestId("pending-draft")).toHaveTextContent("null");
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.click(await within(dialog).findByRole("button", { name: "Open & Prefill Form" }));

    expect(JSON.parse(screen.getByTestId("pending-draft").textContent ?? "")).toMatchObject({
      id: expect.any(String),
      actionId: "CREATE_SKILL",
      targetRoute: "/skills",
      openMode: "modal",
      fields: { code: "K8S", name: "Kubernetes" },
      createdAt: expect.any(Number),
    });
    expect(navigate).toHaveBeenCalledExactlyOnceWith("/skills");
    expect(copilotApi.planText).toHaveBeenCalledTimes(1);
    for (const request of Object.values(writeRequest)) expect(request).not.toHaveBeenCalled();

    const reopened = openDrawer();
    expect(within(reopened).getByText(skillPlan.assistantMessage)).toBeInTheDocument();
  });

  it("moves focus to Cancel during microphone setup and returns it to Record on cancellation", async () => {
    let grantPermission!: () => void;
    startRecording.mockReturnValueOnce(new Promise<void>((resolve) => { grantPermission = resolve; }));
    mount();
    const dialog = within(openDrawer());
    const record = dialog.getByRole("button", { name: "Record voice" });
    record.focus();
    fireEvent.click(record);
    expect(dialog.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await act(async () => grantPermission());
    const cancel = dialog.getByRole("button", { name: "Cancel" });
    expect(cancel).toHaveFocus();
    fireEvent.click(cancel);
    expect(dialog.getByRole("button", { name: "Record voice" })).toHaveFocus();
  });

  it.each([true, false])("returns focus to the composer after Send recording now (success=%s)", async (success) => {
  it.each([true, false])("returns focus to the composer after Send recording now (success=%s)", async (success) => {
    if (success) vi.mocked(copilotApi.planAudio).mockResolvedValue(skillPlan);
    else vi.mocked(copilotApi.planAudio).mockRejectedValue(new Error("Offline"));
    mount();
    const dialog = within(openDrawer());
    await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Record voice" })));
    const stop = dialog.getByRole("button", { name: "Send recording now" });
    const stop = dialog.getByRole("button", { name: "Send recording now" });
    stop.focus();
    fireEvent.click(stop);
    await dialog.findByText(success ? skillPlan.assistantMessage : /could not complete the request/i);
    expect(dialog.getByRole("textbox", { name: "Message" })).toHaveFocus();
  });

  it("restores focus to the trigger when closing during recording", async () => {
    mount();
    const dialog = within(openDrawer());
    await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Record voice" })));
    dialog.getByRole("button", { name: "Cancel" }).focus();
    fireEvent.click(dialog.getByRole("button", { name: "Close AI Copilot" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Open AI Copilot" })).toHaveFocus());
  });

  it("shows the live recording status, timer and separate controls", async () => {
    mount();
    const dialog = openDrawer();
    await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Record voice" })));

    const status = within(dialog).getByRole("status", { name: "Voice recording active" });
    expect(status).toHaveTextContent("Recording voice…");
    expect(status.querySelector(".animate-bounce")).toHaveClass("motion-reduce:animate-none");
    const bars = status.querySelectorAll(".voice-overlay-bars .animate-bounce");
    expect(status.querySelector(".animate-bounce")).toHaveClass("motion-reduce:animate-none");
    const bars = status.querySelectorAll(".voice-overlay-bars .animate-bounce");
    expect(bars).toHaveLength(4);
    for (const bar of bars) expect(bar).toHaveClass("motion-reduce:animate-none");
    expect(within(dialog).getByText("00:00 / 01:00")).toHaveClass("tabular-nums");
    expect(within(dialog).getByRole("button", { name: "Cancel", exact: true })).toBeEnabled();
    expect(within(dialog).getByRole("button", { name: "Stop and transcribe" })).toBeEnabled();
    expect(within(dialog).getByRole("button", { name: "Send recording now" })).toBeEnabled();
  });

  it("persists the selected auto-stop duration and passes it to the recorder", async () => {
    localStorage.setItem("copilot.voice.maxDurationSeconds", "30");
    mount();
    const dialog = openDrawer();
    const selector = within(dialog).getByRole("combobox", { name: "Recording auto-stop duration" });
    expect(selector).toHaveValue("30");
    fireEvent.change(selector, { target: { value: "120" } });
    expect(localStorage.getItem("copilot.voice.maxDurationSeconds")).toBe("120");
    await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Record voice" })));
    expect(useAudioRecorder).toHaveBeenLastCalledWith(expect.objectContaining({ maxDurationSeconds: 120 }));
    expect(within(dialog).getByRole("progressbar", { name: "Recording progress" })).toBeInTheDocument();
  });

  it("offers every supported auto-stop duration and defaults fresh storage to 60 seconds", () => {
    localStorage.removeItem("copilot.voice.maxDurationSeconds");
    mount();
    const dialog = openDrawer();
    const selector = within(dialog).getByRole("combobox", { name: "Recording auto-stop duration" });
    expect(Array.from((selector as HTMLSelectElement).options, option => option.value)).toEqual(["15", "30", "60", "120"]);
    expect(selector).toHaveValue("60");
    expect(within(dialog).getByRole("button", { name: "Stop and transcribe" })).toBeEnabled();
    expect(within(dialog).getByRole("button", { name: "Send recording now" })).toBeEnabled();
  });

  it("persists the selected auto-stop duration and passes it to the recorder", async () => {
    localStorage.setItem("copilot.voice.maxDurationSeconds", "30");
    mount();
    const dialog = openDrawer();
    const selector = within(dialog).getByRole("combobox", { name: "Recording auto-stop duration" });
    expect(selector).toHaveValue("30");
    fireEvent.change(selector, { target: { value: "120" } });
    expect(localStorage.getItem("copilot.voice.maxDurationSeconds")).toBe("120");
    await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Record voice" })));
    expect(useAudioRecorder).toHaveBeenLastCalledWith(expect.objectContaining({ maxDurationSeconds: 120 }));
    expect(within(dialog).getByRole("progressbar", { name: "Recording progress" })).toBeInTheDocument();
  });

  it("offers every supported auto-stop duration and defaults fresh storage to 60 seconds", () => {
    localStorage.removeItem("copilot.voice.maxDurationSeconds");
    mount();
    const dialog = openDrawer();
    const selector = within(dialog).getByRole("combobox", { name: "Recording auto-stop duration" });
    expect(Array.from((selector as HTMLSelectElement).options, option => option.value)).toEqual(["15", "30", "60", "120"]);
    expect(selector).toHaveValue("60");
  });

  it.each(["Cancel", "Close AI Copilot"])("discards an active recording when clicking %s", async (cancelButton) => {
    mount();
    let dialog = openDrawer();
    await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Record voice" })));
    fireEvent.click(within(dialog).getByRole("button", { name: cancelButton, exact: true }));
    if (cancelButton === "Close AI Copilot") dialog = openDrawer();

    expect(clearRecording).toHaveBeenCalledTimes(1);
    expect(stopRecording).not.toHaveBeenCalled();
    expect(copilotApi.planAudio).not.toHaveBeenCalled();
    expect(within(dialog).queryByRole("status", { name: "Voice recording active" })).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Record voice" })).toBeEnabled();
  });

  it("stops recording and sends the audio to Copilot with Send recording now", async () => {
  it("stops recording and sends the audio to Copilot with Send recording now", async () => {
    vi.mocked(copilotApi.planAudio).mockResolvedValue({ ...skillPlan, transcript: "Create K8S by voice" });
    recordingElapsedSeconds = 5;
    mount();
    const dialog = openDrawer();
    await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Record voice" })));
    expect(startRecording).toHaveBeenCalledTimes(1);
    expect(within(dialog).getByText("00:05 / 01:00")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Send recording now" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Send recording now" }));

    expect(stopRecording).toHaveBeenCalledTimes(1);
    expect(clearRecording).not.toHaveBeenCalled();
    expect(copilotApi.planAudio).toHaveBeenCalledExactlyOnceWith(recordedAudio, {
      currentRoute: "/dashboard",
      allowedActionIds: ["CREATE_SKILL", "QUERY_DATA"],
      history: [],
    }, expect.any(AbortSignal));
    }, expect.any(AbortSignal));
    expect(await within(dialog).findByText("Create K8S by voice")).toBeInTheDocument();
    expect(within(dialog).getByRole("region", { name: "Action Confirmation" })).toBeInTheDocument();
  });

  it("Stop transcribes into the composer and never plans the recording", async () => {
    vi.mocked(copilotApi.transcribeAudio).mockResolvedValue({ transcript: "Create a Java skill" });
    mount();
    const dialog = within(openDrawer());
    await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Record voice" })));
    fireEvent.click(dialog.getByRole("button", { name: "Stop and transcribe" }));
    const composer = dialog.getByRole("textbox", { name: "Message" });
    await waitFor(() => expect(composer).toHaveValue("Create a Java skill"));
    expect(composer).toHaveFocus();
    expect(copilotApi.transcribeAudio).toHaveBeenCalledExactlyOnceWith(recordedAudio, expect.any(AbortSignal));
    expect(copilotApi.planAudio).not.toHaveBeenCalled();
  });

  it("Stop transcribes into the composer and never plans the recording", async () => {
    vi.mocked(copilotApi.transcribeAudio).mockResolvedValue({ transcript: "Create a Java skill" });
    mount();
    const dialog = within(openDrawer());
    await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Record voice" })));
    fireEvent.click(dialog.getByRole("button", { name: "Stop and transcribe" }));
    const composer = dialog.getByRole("textbox", { name: "Message" });
    await waitFor(() => expect(composer).toHaveValue("Create a Java skill"));
    expect(composer).toHaveFocus();
    expect(copilotApi.transcribeAudio).toHaveBeenCalledExactlyOnceWith(recordedAudio, expect.any(AbortSignal));
    expect(copilotApi.planAudio).not.toHaveBeenCalled();
  });

  it.each(["Cancel", "Close AI Copilot", "Clear chat"])(
    "makes text and voice available after %s cancels a pending microphone request",
    async (cancelButton) => {
      startRecording.mockReturnValueOnce(new Promise<void>(() => {}));
      vi.mocked(copilotApi.planText).mockResolvedValue(skillPlan);
      mount();
      let dialog = openDrawer();
      fireEvent.click(within(dialog).getByRole("button", { name: "Record voice" }));
      expect(within(dialog).getByText("Connecting microphone…")).toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: "Cancel", exact: true })).toBeEnabled();
      expect(within(dialog).queryByRole("button", { name: "Send recording now" })).not.toBeInTheDocument();
      expect(within(dialog).queryByRole("button", { name: "Send recording now" })).not.toBeInTheDocument();

      fireEvent.click(within(dialog).getByRole("button", { name: cancelButton, exact: true }));
      if (cancelButton === "Close AI Copilot") dialog = openDrawer();
      expect(clearRecording).toHaveBeenCalledTimes(1);
      expect(within(dialog).queryByText("Connecting microphone…")).not.toBeInTheDocument();
      sendText(dialog, "Add skill K8S Kubernetes");

      expect(await within(dialog).findByText(skillPlan.assistantMessage)).toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: "Record voice" })).toBeEnabled();
      expect(copilotApi.planAudio).not.toHaveBeenCalled();
    },
  );

  it("keeps a newer microphone request pending when a canceled start settles", async () => {
    let finishCanceledStart!: () => void;
    startRecording
      .mockReturnValueOnce(new Promise<void>((resolve) => { finishCanceledStart = resolve; }))
      .mockReturnValueOnce(new Promise<void>(() => {}));
    mount();
    const dialog = openDrawer();
    fireEvent.click(within(dialog).getByRole("button", { name: "Record voice" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel", exact: true }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Record voice" }));

    await act(async () => finishCanceledStart());

    expect(startRecording).toHaveBeenCalledTimes(2);
    expect(within(dialog).getByText("Connecting microphone…")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Cancel", exact: true })).toBeEnabled();
    expect(copilotApi.planAudio).not.toHaveBeenCalled();
  });

  it("handles API error gracefully without clearing chat history", async () => {
    vi.mocked(copilotApi.planText).mockResolvedValueOnce(skillPlan).mockRejectedValueOnce(
      Object.assign(new Error("Service unavailable"), { response: { status: 503 } }),
    );
    mount();
    const dialog = openDrawer();
    sendText(dialog, "Add skill K8S Kubernetes");
    await within(dialog).findByText(skillPlan.assistantMessage);

    sendText(dialog, "Try that again");
    expect(await within(dialog).findByText(/could not complete the request/i)).toBeInTheDocument();
    expect(within(dialog).getByText("Add skill K8S Kubernetes")).toBeInTheDocument();
    expect(within(dialog).getByText("Try that again")).toBeInTheDocument();
    expect(within(dialog).getByText(skillPlan.assistantMessage)).toBeInTheDocument();
  });

  it("renders the floating Copilot icon button and hides it until the drawer closes", async () => {
    mount();
    const trigger = screen.getByRole("button", { name: "Open AI Copilot" });
    expect(trigger).toHaveClass("fixed", "bottom-6", "right-6", "rounded-full");
    expect(trigger).toHaveAttribute("title", "AI Copilot (Ctrl+K)");

    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "AI Copilot" });
    expect(trigger).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close AI Copilot" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Open AI Copilot" })).toHaveFocus());
  });

  it("AiCopilotButton hides when user has zero allowed actions and opens drawer on Ctrl+K when allowed", async () => {
    access.granted.clear();
    const { unmount } = mount();
    expect(screen.queryByRole("button", { name: "Open AI Copilot" })).not.toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: "k", ctrlKey: true });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    unmount();

    access.granted.add("SKILL_CREATE");
    mount();
    for (const editable of [
      screen.getByRole("textbox", { name: "Outside input" }),
      screen.getByRole("textbox", { name: "Outside textarea" }),
      screen.getByText("Editable note"),
    ]) {
      fireEvent.keyDown(editable, { key: "k", ctrlKey: true });
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    }
    fireEvent.keyDown(document.body, { key: "k", ctrlKey: true });
    const dialog = screen.getByRole("dialog", { name: "AI Copilot" });
    expect(dialog).toContainElement(document.activeElement);
    fireEvent.keyDown(document.activeElement ?? dialog, { key: "Escape" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Open AI Copilot" })).toHaveFocus());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: "k", metaKey: true });
    expect(screen.getByRole("dialog", { name: "AI Copilot" })).toBeInTheDocument();
  });

  it("formats proposed user details, missing fields and warnings safely", async () => {
    access.granted = new Set(["USER_CREATE"]);
    vi.mocked(copilotApi.planText).mockResolvedValue({
      ...skillPlan,
      actionId: "CREATE_USER",
      targetRoute: "/users/create",
      openMode: "page",
      fields: { firstName: "Linh", email: "linh@example.com", departmentIds: [12], categoryId: 3 },
      missingFields: ["dateOfBirth", "categoryId"],
      warnings: ["Unscoped roleIds were dropped.", "Internal catalog failure."],
    });
    mount();
    const dialog = openDrawer();
    sendText(dialog, "Suggest a user");

    const card = await within(dialog).findByRole("region", { name: "Action Confirmation" });
    for (const row of ["First name Linh", "Work email linh@example.com", "Departments 1 selected", "Category Selected"]) {
      expect(within(card).getByRole("row", { name: row })).toBeInTheDocument();
    }
    expect(card).toHaveTextContent("Still needed in form: Date of birth, Category");
    expect(within(card).getAllByText("Some unverified details were skipped — please review in the form.")).toHaveLength(1);
    expect(card).not.toHaveTextContent(/\/users\/create|firstName|departmentIds|categoryId|dateOfBirth|\b12\b|\b3\b|Unscoped roleIds|Internal catalog failure/);
    const cta = within(card).getByRole("button", { name: "Open & Prefill Form" });
    expect(cta).toBeEnabled();
    expect(cta.parentElement).toHaveClass("flex", "justify-center");
    fireEvent.click(cta);
    expect(JSON.parse(screen.getByTestId("pending-draft").textContent ?? "")).toMatchObject({
      fields: { departmentIds: [12], categoryId: 3 },
    });
  });

  it("conceals serialized plans and routes in preview text while preserving the draft fields", async () => {
    access.granted = new Set(["USER_READ"]);
    const fields = { query: '{"targetRoute":"/roles","roleIds":[12]}', context: "Open /users/create" };
    vi.mocked(copilotApi.planText).mockResolvedValue({
      ...skillPlan,
      actionId: "SEARCH_USERS",
      targetRoute: "/users",
      openMode: "search",
      fields,
    });
    mount();
    const dialog = openDrawer();
    sendText(dialog, "Find users");

    const card = await within(dialog).findByRole("region", { name: "Action Confirmation" });
    expect(card).not.toHaveTextContent(/\/roles|\/users\/create|targetRoute|roleIds|\[12\]/);
    expect(within(card).getByRole("row", { name: "Search term Provided" })).toBeInTheDocument();
    expect(within(card).getByRole("row", { name: "Context Provided" })).toBeInTheDocument();

    fireEvent.click(within(card).getByRole("button", { name: "Open & Prefill Form" }));
    expect(JSON.parse(screen.getByTestId("pending-draft").textContent ?? "")).toMatchObject({ fields });
  });

  it("keeps the original search draft while masking internal details in the conversation", async () => {
    const query = 'Filter: {"roleIds":[12]}';
    access.granted = new Set(["USER_READ"]);
    vi.mocked(copilotApi.planText).mockResolvedValue({
      ...skillPlan, actionId: "SEARCH_USERS", targetRoute: "/users", openMode: "search",
      assistantMessage: "Unscoped roleIds were dropped.", fields: { query },
    });
    mount();
    const dialog = openDrawer();
    sendText(dialog, "Find users");
    const log = within(dialog).getByRole("log");
    const card = await within(log).findByRole("region", { name: "Action Confirmation" });
    expect(within(card).getByRole("row", { name: "Search term Provided" })).toBeInTheDocument();
    expect(log).toHaveTextContent("Please review the proposed action.");
    expect(log).toHaveTextContent("Find users");
    expect(log).not.toHaveTextContent(/roleIds|categoryId|secret|\/roles|\/users|\[12\]/);
    fireEvent.click(within(card).getByRole("button", { name: "Open & Prefill Form" }));
    expect(JSON.parse(screen.getByTestId("pending-draft").textContent ?? "").fields).toEqual({ query });
  });

  it("guards clarification and ready replies while retaining the user's text and localized guidance", async () => {
    const unsafe = "Please provide categoryId=3 for /skills";
    const safe = "Bạn muốn dùng tên nào cho kỹ năng này?";
    const user = "Tạo kỹ năng CI/CD";
    const fields = { name: "CI/CD", categoryId: 3 };
    vi.mocked(copilotApi.planText)
      .mockResolvedValueOnce({ ...skillPlan, status: "NEED_CLARIFICATION", assistantMessage: unsafe, fields: {} })
      .mockResolvedValueOnce({ ...skillPlan, status: "NEED_CLARIFICATION", assistantMessage: safe, fields: {} })
      .mockResolvedValueOnce({ ...skillPlan, assistantMessage: unsafe, fields });
    mount();
    const dialog = openDrawer();
    const log = within(dialog).getByRole("log");
    sendText(dialog, user);
    await within(log).findByText("Vui lòng cung cấp thêm thông tin.");
    expect(log).toHaveTextContent(user);
    expect(log).not.toHaveTextContent(/categoryId|\/skills|\b3\b/);
    sendText(dialog, "Mã CI");
    await within(log).findByText(safe);
    expect(vi.mocked(copilotApi.planText).mock.calls[1][0].history).toEqual([
      { role: "user", content: user },
      { role: "assistant", content: "Vui lòng cung cấp thêm thông tin." },
    ]);
    sendText(dialog, "Tên là CI/CD");
    await within(log).findByText("Vui lòng kiểm tra đề xuất.");
    expect(log).not.toHaveTextContent(/categoryId|\/skills|\b3\b/);
    fireEvent.click(within(log).getByRole("button", { name: "Open & Prefill Form" }));
    expect(JSON.parse(screen.getByTestId("pending-draft").textContent ?? "").fields).toEqual(fields);
  });

  it("uses the spoken language when voice clarification contains an internal route", async () => {
    vi.mocked(copilotApi.planAudio).mockResolvedValue({
      ...skillPlan, actionId: null, status: "NEED_CLARIFICATION", fields: {},
      transcript: "Tìm Mai", assistantMessage: "See https://example.com/users/create",
    });
    mount();
    const dialog = within(openDrawer());
    await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Record voice" })));
    fireEvent.click(dialog.getByRole("button", { name: "Send recording now" }));
    fireEvent.click(dialog.getByRole("button", { name: "Send recording now" }));
    const log = dialog.getByRole("log");
    await within(log).findByText("Vui lòng cung cấp thêm thông tin.");
    expect(log).toHaveTextContent("Tìm Mai");
    expect(log).not.toHaveTextContent(/\/users\/create/);
  });

  it("preserves the user's own text when it includes an internal path", async () => {
    vi.mocked(copilotApi.planText).mockResolvedValue(skillPlan);
    mount();
    const dialog = openDrawer();
    sendText(dialog, "Open /skills");
    await within(dialog).findByText(skillPlan.assistantMessage);
    expect(within(dialog).getByRole("log")).toHaveTextContent("Open /skills");
  });

  it("shows the starter's required-field hint until the prompt is cleared or sent", async () => {
    access.granted = new Set(["USER_CREATE"]);
    vi.mocked(copilotApi.planText).mockResolvedValue({
      ...skillPlan, status: "NEED_CLARIFICATION", actionId: null,
    });
    mount();
    const dialog = openDrawer();
    const starter = within(dialog).getByRole("button", { name: "Create User" });
    const textbox = within(dialog).getByRole("textbox", { name: "Message" });
    const labels = /User type, First name, Work email, Date of birth/;
    fireEvent.click(starter);
    expect(within(dialog).getByText(labels)).toBeInTheDocument();
    fireEvent.change(textbox, { target: { value: "" } });
    expect(within(dialog).queryByText(labels)).not.toBeInTheDocument();
    fireEvent.click(starter);
    fireEvent.click(within(dialog).getByRole("button", { name: "Clear chat" }));
    expect(within(dialog).queryByText(labels)).not.toBeInTheDocument();
    fireEvent.click(starter);
    sendText(dialog, "Create a user");
    expect(within(dialog).queryByText(labels)).not.toBeInTheDocument();
    await within(dialog).findByText(skillPlan.assistantMessage);
  });

  it.each([true, false])("shows clarification hints only for permitted actions (permitted=%s)", async (permitted) => {
    if (permitted) access.granted.add("USER_CREATE");
    vi.mocked(copilotApi.planText).mockResolvedValue({
      ...skillPlan,
      status: "NEED_CLARIFICATION",
      actionId: "CREATE_USER",
      targetRoute: null,
      openMode: null,
      fields: {},
    });
    mount();
    const dialog = openDrawer();
    sendText(dialog, "Create a user");

    await within(dialog).findByText(skillPlan.assistantMessage);
    const hint = within(dialog).queryByText(/User type, First name, Work email, Date of birth/);
    if (permitted) expect(hint).toBeInTheDocument();
    else expect(hint).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("region", { name: "Action Confirmation" })).not.toBeInTheDocument();
  });

  it("keeps the drawer open when refreshed permissions arrive in a different order", () => {
    access.granted = new Set(["SKILL_CREATE", "USER_READ"]);
    const view = mount();
    const composer = within(openDrawer()).getByRole("textbox", { name: "Message" });
    fireEvent.change(composer, { target: { value: "Add skill Kubernetes" } });

    access.granted = new Set(["USER_READ", "SKILL_CREATE"]);
    view.rerender(<TestApp />);

    expect(within(screen.getByRole("dialog", { name: "AI Copilot" }))
      .getByRole("textbox", { name: "Message" })).toHaveValue("Add skill Kubernetes");
  });

  it("hides the launcher when access verification fails with cached permissions", () => {
    const view = mount();
    openDrawer();

    access.failed = true;
    view.rerender(<TestApp />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open AI Copilot" })).not.toBeInTheDocument();
  });

  it("clears the conversation when access changes", async () => {
    vi.mocked(copilotApi.planText).mockResolvedValue(skillPlan);
    const view = mount();
    const dialog = openDrawer();
    sendText(dialog, "Add skill K8S Kubernetes");
    await within(dialog).findByText(skillPlan.assistantMessage);
    access.granted = new Set(["USER_READ"]);
    view.rerender(<TestApp />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(openDrawer()).not.toHaveTextContent(skillPlan.assistantMessage);
  });

  it("hides a roles link returned to a user without ROLE_READ", async () => {
    access.granted = new Set(["USER_READ"]);
    vi.mocked(copilotApi.planText).mockResolvedValue({
      ...skillPlan, actionId: "NAVIGATE", openMode: "navigate", targetRoute: "/roles", assistantMessage: "Roles response",
    });
    mount();
    const dialog = openDrawer();
    sendText(dialog, "Open roles");
    await within(dialog).findByText(/Roles response/);
    expect(within(dialog).queryByRole("button", { name: "Go to page" })).not.toBeInTheDocument();
  });

  it("uses an explicit page link for NAVIGATE without creating a draft", async () => {
    access.granted = new Set(["USER_READ", "ROLE_READ"]);
    vi.mocked(copilotApi.planText).mockResolvedValue({
      ...skillPlan, actionId: "NAVIGATE", openMode: "navigate", fields: { targetRoute: "/roles" }, targetRoute: "/roles",
    });
    mount();
    const dialog = openDrawer();
    sendText(dialog, "Open the users page");
    const card = await within(dialog).findByRole("region", { name: "Action Confirmation" });
    expect(card).not.toHaveTextContent(/\/roles|targetRoute/);
    expect(within(card).queryByRole("table")).not.toBeInTheDocument();
    const cta = within(card).getByRole("button", { name: "Go to page" });
    expect(cta.parentElement).toHaveClass("flex", "justify-center");
    fireEvent.click(cta);

    expect(navigate).toHaveBeenCalledExactlyOnceWith("/roles");
    expect(screen.getByTestId("pending-draft")).toHaveTextContent("null");
  });

  it("ignores null, undefined, and empty menu URLs while preserving navigation permission checks", async () => {
    access.granted = new Set(["USER_READ", "ROLE_READ"]);
    access.modules = [
      { url: null },
      { url: undefined },
      { url: "" },
      { url: "   " },
      { url: "/roles", requiredPermissionCode: "ROLE_READ" },
      { url: "/courses/42", requiredPermissionCode: "COURSE_READ" },
    ];
    vi.mocked(copilotApi.planText)
      .mockResolvedValueOnce({
        ...skillPlan, actionId: "NAVIGATE", openMode: "navigate", targetRoute: "", assistantMessage: "Empty route",
      })
      .mockResolvedValueOnce({
        ...skillPlan, actionId: "NAVIGATE", openMode: "navigate", targetRoute: "   ", assistantMessage: "Blank route",
      })
      .mockResolvedValueOnce({
        ...skillPlan, actionId: "NAVIGATE", openMode: "navigate", targetRoute: "/courses/42", assistantMessage: "Forbidden route",
      })
      .mockResolvedValueOnce({
        ...skillPlan, actionId: "NAVIGATE", openMode: "navigate", targetRoute: "/roles", assistantMessage: "Allowed route",
      });
    mount();
    const dialog = openDrawer();

    sendText(dialog, "Open empty route");
    await within(dialog).findByText("Empty route");
    expect(within(dialog).queryByRole("button", { name: "Go to page" })).not.toBeInTheDocument();

    sendText(dialog, "Open blank route");
    await within(dialog).findByText("Blank route");
    expect(within(dialog).queryByRole("button", { name: "Go to page" })).not.toBeInTheDocument();

    sendText(dialog, "Open forbidden route");
    await within(dialog).findByText("Forbidden route");
    expect(within(dialog).queryByRole("button", { name: "Go to page" })).not.toBeInTheDocument();

    sendText(dialog, "Open allowed route");
    await within(dialog).findByText("Allowed route");
    fireEvent.click(within(dialog).getByRole("button", { name: "Go to page" }));
    expect(navigate).toHaveBeenCalledExactlyOnceWith("/roles");
  });

  it("handles dynamic navigation for a non-User action by its openMode", async () => {
    const courseAction: CopilotActionDefinition = {
      id: "OPEN_COURSE_DETAIL",
      label: "Open Course",
      requiredPermission: "COURSE_READ",
      targetRoute: "/courses",
      openMode: "navigate",
      domain: "course",
      starterPrompt: "Open a course",
    };
    actionDefinitions.value = [courseAction];
    access.granted = new Set(["COURSE_READ"]);
    vi.mocked(copilotApi.planText).mockResolvedValue({
      ...skillPlan,
      actionId: courseAction.id,
      targetRoute: "/courses/42",
      openMode: "navigate",
      fields: {},
    });
    mount();
    const dialog = openDrawer();
    fireEvent.click(within(dialog).getByRole("button", { name: courseAction.label }));
    expect(within(dialog).getByRole("textbox", { name: "Message" })).toHaveValue(courseAction.starterPrompt);
    sendText(dialog, "Open course 42");

    const confirmation = await within(dialog).findByRole("region", { name: "Action Confirmation" });
    fireEvent.click(within(confirmation).getByRole("button", { name: "Go to page" }));

    expect(navigate).toHaveBeenCalledExactlyOnceWith("/courses/42");
    expect(screen.getByTestId("pending-draft")).toHaveTextContent("null");
    for (const request of Object.values(writeRequest)) expect(request).not.toHaveBeenCalled();
  });

  it("toggles between normal and expanded drawer widths accessibly", () => {
    mount();
    const dialog = openDrawer();
    const expand = within(dialog).getByRole("button", { name: "Expand AI Copilot" });
    expect(expand).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(expand);
    const collapse = within(dialog).getByRole("button", { name: "Collapse AI Copilot" });
    expect(collapse).toHaveAttribute("aria-pressed", "true");
    expect(dialog).toHaveClass("lg:w-[760px]", "max-w-[92vw]");
    fireEvent.click(collapse);
    expect(dialog).toHaveClass("lg:w-[420px]");
  });

  it("starts and switches isolated chat sessions with a user-derived title", async () => {
    vi.mocked(copilotApi.planText).mockResolvedValue(skillPlan);
    mount();
    const dialog = openDrawer();
    sendText(dialog, "Create a skill called Kubernetes");
    await within(dialog).findByText(skillPlan.assistantMessage);
    fireEvent.click(within(dialog).getByRole("button", { name: "New chat" }));
    const activeDialog = screen.getByRole("dialog", { name: "AI Copilot" });
    expect(within(activeDialog).getByRole("log", { name: "Conversation" })).not.toHaveTextContent("Create a skill called Kubernetes");
    fireEvent.click(within(activeDialog).getByRole("button", { name: "Sessions" }));
    fireEvent.click(within(activeDialog).getByRole("button", { name: "Create a skill called Kubernetes" }));
    expect(within(activeDialog).getByRole("log", { name: "Conversation" })).toHaveTextContent("Create a skill called Kubernetes");
  });

  it("aborts an in-flight planner request when starting a new session", async () => {
    let signal: AbortSignal | undefined;
    let finish!: (response: CopilotPlanResponse) => void;
    vi.mocked(copilotApi.planText).mockImplementation((_payload, requestSignal) => {
      signal = requestSignal;
      return new Promise(resolve => { finish = resolve; });
    });
    mount();
    const dialog = openDrawer();
    sendText(dialog, "old session request");
    await waitFor(() => expect(signal).toBeInstanceOf(AbortSignal));
    fireEvent.click(within(dialog).getByRole("button", { name: "New chat" }));
    expect(signal?.aborted).toBe(true);
    finish(skillPlan);
    await waitFor(() => expect(within(dialog).getByRole("log", { name: "Conversation" })).not.toHaveTextContent(skillPlan.assistantMessage));
  });

  it("clears an active recording without planning when starting a new session", async () => {
    mount();
    const dialog = openDrawer();
    fireEvent.click(within(dialog).getByRole("button", { name: "Record voice" }));
    expect(await within(dialog).findByRole("status", { name: "Voice recording active" })).toBeInTheDocument();
    clearRecording.mockClear();
    fireEvent.click(within(dialog).getByRole("button", { name: "New chat" }));
    expect(clearRecording).toHaveBeenCalledOnce();
    expect(copilotApi.planAudio).not.toHaveBeenCalled();
    expect(copilotApi.transcribeAudio).not.toHaveBeenCalled();
  });

  it("toggles between normal and expanded drawer widths accessibly", () => {
    mount();
    const dialog = openDrawer();
    const expand = within(dialog).getByRole("button", { name: "Expand AI Copilot" });
    expect(expand).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(expand);
    const collapse = within(dialog).getByRole("button", { name: "Collapse AI Copilot" });
    expect(collapse).toHaveAttribute("aria-pressed", "true");
    expect(dialog).toHaveClass("lg:w-[760px]", "max-w-[92vw]");
    fireEvent.click(collapse);
    expect(dialog).toHaveClass("lg:w-[420px]");
  });

  it("starts and switches isolated chat sessions with a user-derived title", async () => {
    vi.mocked(copilotApi.planText).mockResolvedValue(skillPlan);
    mount();
    const dialog = openDrawer();
    sendText(dialog, "Create a skill called Kubernetes");
    await within(dialog).findByText(skillPlan.assistantMessage);
    fireEvent.click(within(dialog).getByRole("button", { name: "New chat" }));
    const activeDialog = screen.getByRole("dialog", { name: "AI Copilot" });
    expect(within(activeDialog).getByRole("log", { name: "Conversation" })).not.toHaveTextContent("Create a skill called Kubernetes");
    fireEvent.click(within(activeDialog).getByRole("button", { name: "Sessions" }));
    fireEvent.click(within(activeDialog).getByRole("button", { name: "Create a skill called Kubernetes" }));
    expect(within(activeDialog).getByRole("log", { name: "Conversation" })).toHaveTextContent("Create a skill called Kubernetes");
  });

  it("aborts an in-flight planner request when starting a new session", async () => {
    let signal: AbortSignal | undefined;
    let finish!: (response: CopilotPlanResponse) => void;
    vi.mocked(copilotApi.planText).mockImplementation((_payload, requestSignal) => {
      signal = requestSignal;
      return new Promise(resolve => { finish = resolve; });
    });
    mount();
    const dialog = openDrawer();
    sendText(dialog, "old session request");
    await waitFor(() => expect(signal).toBeInstanceOf(AbortSignal));
    fireEvent.click(within(dialog).getByRole("button", { name: "New chat" }));
    expect(signal?.aborted).toBe(true);
    finish(skillPlan);
    await waitFor(() => expect(within(dialog).getByRole("log", { name: "Conversation" })).not.toHaveTextContent(skillPlan.assistantMessage));
  });

  it("clears an active recording without planning when starting a new session", async () => {
    mount();
    const dialog = openDrawer();
    fireEvent.click(within(dialog).getByRole("button", { name: "Record voice" }));
    expect(await within(dialog).findByRole("status", { name: "Voice recording active" })).toBeInTheDocument();
    clearRecording.mockClear();
    fireEvent.click(within(dialog).getByRole("button", { name: "New chat" }));
    expect(clearRecording).toHaveBeenCalledOnce();
    expect(copilotApi.planAudio).not.toHaveBeenCalled();
    expect(copilotApi.transcribeAudio).not.toHaveBeenCalled();
  });
});
