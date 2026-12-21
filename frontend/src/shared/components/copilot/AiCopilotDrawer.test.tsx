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
import type { CopilotActionDefinition, CopilotPlanResponse } from "./copilot.types";

const access = vi.hoisted(() => ({ granted: new Set(["SKILL_CREATE"]), failed: false }));
const navigate = vi.hoisted(() => vi.fn());
const writeRequest = vi.hoisted(() => ({
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));
const actionDefinitions = vi.hoisted(() => ({ value: null as unknown }));

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    hasPermission: (code: string) => access.granted.has(code),
    isAccessError: access.failed,
    access: { permissionCodes: [...access.granted], menuGroups: [
      { modules: [
        { url: "/roles", requiredPermissionCode: "ROLE_READ" },
        { url: "/courses/42", requiredPermissionCode: "COURSE_READ" },
      ] },
    ] },
  }),
}));
vi.mock("@/shared/hooks/useAudioRecorder", () => ({ useAudioRecorder: vi.fn() }));
vi.mock("@/shared/api/axios", () => ({ default: writeRequest }));
vi.mock("./copilot.api", () => ({ copilotApi: { planText: vi.fn(), planAudio: vi.fn() } }));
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
    maxDurationSeconds: 60,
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

function TestApp() {
  return (
    <MemoryRouter initialEntries={["/dashboard"]}>
      <CopilotProvider>
        <AiCopilotButton />
        <AiCopilotDrawer />
        <DraftProbe />
        <input aria-label="Outside input" />
        <textarea aria-label="Outside textarea" />
        <div contentEditable suppressContentEditableWarning><span>Editable note</span></div>
      </CopilotProvider>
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
    recordingElapsedSeconds = 0;
    vi.mocked(useAudioRecorder).mockImplementation(useMockAudioRecorder);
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
    });
    expect(await within(dialog).findByText(skillPlan.assistantMessage)).toBeInTheDocument();
    const card = within(dialog).getByRole("region", { name: "Action Confirmation" });
    expect(within(card).getByText("Create Skill")).toBeInTheDocument();
    expect(card).not.toHaveTextContent("/skills");
    expect(within(card).getByRole("row", { name: "Code K8S" })).toBeInTheDocument();
    expect(within(card).getByRole("row", { name: "Name Kubernetes" })).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Open & Prefill Form" })).toBeEnabled();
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

  it.each([true, false])("returns focus to the composer after Stop & send (success=%s)", async (success) => {
    if (success) vi.mocked(copilotApi.planAudio).mockResolvedValue(skillPlan);
    else vi.mocked(copilotApi.planAudio).mockRejectedValue(new Error("Offline"));
    mount();
    const dialog = within(openDrawer());
    await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Record voice" })));
    const stop = dialog.getByRole("button", { name: "Stop & send" });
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
    expect(status.querySelector(".animate-pulse")).toHaveClass("motion-reduce:animate-none");
    const bars = status.querySelectorAll(".animate-bounce");
    expect(bars).toHaveLength(4);
    for (const bar of bars) expect(bar).toHaveClass("motion-reduce:animate-none");
    expect(within(dialog).getByText("00:00 / 01:00")).toHaveClass("tabular-nums");
    expect(within(dialog).getByRole("button", { name: "Cancel", exact: true })).toBeEnabled();
    expect(within(dialog).getByRole("button", { name: "Stop & send" })).toBeEnabled();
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

  it("stops recording and sends the audio to Copilot with Stop & send", async () => {
    vi.mocked(copilotApi.planAudio).mockResolvedValue({ ...skillPlan, transcript: "Create K8S by voice" });
    recordingElapsedSeconds = 5;
    mount();
    const dialog = openDrawer();
    await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Record voice" })));
    expect(startRecording).toHaveBeenCalledTimes(1);
    expect(within(dialog).getByText("00:05 / 01:00")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Stop & send" }));

    expect(stopRecording).toHaveBeenCalledTimes(1);
    expect(clearRecording).not.toHaveBeenCalled();
    expect(copilotApi.planAudio).toHaveBeenCalledExactlyOnceWith(recordedAudio, {
      currentRoute: "/dashboard",
      allowedActionIds: ["CREATE_SKILL", "QUERY_DATA"],
      history: [],
    });
    expect(await within(dialog).findByText("Create K8S by voice")).toBeInTheDocument();
    expect(within(dialog).getByRole("region", { name: "Action Confirmation" })).toBeInTheDocument();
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
      expect(within(dialog).queryByRole("button", { name: "Stop & send" })).not.toBeInTheDocument();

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
    fireEvent.click(dialog.getByRole("button", { name: "Stop & send" }));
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
});
