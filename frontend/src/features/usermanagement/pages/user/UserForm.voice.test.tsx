import { departmentApi, levelApi, roleApi, skillApi, userApi } from "@/features/usermanagement/api";
import { trainingClassApi } from "@/features/coursemanagement/api/training-class.api";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UserCreatePage from "./UserCreatePage";
import UserEditPage from "./UserEditPage";

const permissionFixture = vi.hoisted(() => ({ global: true, subtype: true }));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
vi.mock("@/features/usermanagement/api", () => ({
  userApi: { create: vi.fn(), update: vi.fn(), getById: vi.fn(), checkAvailability: vi.fn(), getAssignableRoles: vi.fn() },
  roleApi: { getPage: vi.fn() },
  departmentApi: { getTree: vi.fn() },
  levelApi: { getPage: vi.fn() },
  skillApi: { getPage: vi.fn() },
}));
vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    hasGlobalPermission: (permission: string) => permissionFixture.global && ["USER_UPDATE", "USER_ASSIGN_ROLE", "USER_CREATE"].includes(permission),
    hasPermission: (permission: string) => permissionFixture.subtype && ["USER_UPDATE", "USER_LEVEL_READ", "SKILL_READ"].includes(permission),
  }),
}));
vi.mock("@/features/coursemanagement/api/training-class.api", () => ({ trainingClassApi: { getPage: vi.fn() } }));
vi.mock("@/shared/components/datatable/modal/form/MultiRelationSelect", () => ({
  MultiRelationSelect: ({ field, value, onChange }: { field: { label: string }; value: Array<string | number>; onChange: (value: Array<string | number>) => void }) =>
    <input aria-label={field.label} value={value.join(",")} onChange={event => onChange(event.target.value.split(",").filter(Boolean))} />,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

type SpeechItem = { isFinal: boolean; 0: { transcript: string } };
class MockSpeechRecognition {
  static instances: MockSpeechRecognition[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 0;
  onresult: ((event: { resultIndex: number; results: SpeechItem[] }) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() { MockSpeechRecognition.instances.push(this); }
}

function page<T>(content: T[]) {
  return { content, items: content, page: 0, size: 500, totalPages: 1, totalElements: content.length, hasNext: false, hasPrevious: false };
}

function installBrowserMocks() {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  MockSpeechRecognition.instances = [];
  Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: MockSpeechRecognition });
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockImplementation((media: string) => ({
      matches: false,
      media,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024 });
}

function mount(edit = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[edit ? "/users/7/edit" : "/users/create"]}>
        <Routes>
          <Route path="/users/create" element={<UserCreatePage />} />
          <Route path="/users/:id/edit" element={<UserEditPage />} />
          <Route path="/users" element={<p>User list destination</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function userField(name: string) {
  const field = document.querySelector<HTMLElement>(`#user-create-form [name="${name}"], #user-edit-form [name="${name}"]`);
  if (!field) throw new Error(`User field ${name} was not rendered`);
  return field;
}

function voiceAssistant() {
  const assistant = screen.getByRole("region", { name: "Voice input assistant" });
  return within(assistant);
}

function emitFinal(recognition: MockSpeechRecognition, resultIndex: number, transcripts: string[]) {
  actSpeech(() => recognition.onresult?.({
    resultIndex,
    results: transcripts.map((transcript) => ({ isFinal: true, 0: { transcript } })),
  }));
}

function actSpeech(callback: () => void) {
  act(callback);
}

beforeEach(() => {
  vi.clearAllMocks();
  permissionFixture.global = true;
  permissionFixture.subtype = true;
  vi.mocked(roleApi.getPage).mockResolvedValue(page([
    { id: 2, name: "Instructor", code: "INSTRUCTOR" },
    { id: 3, name: "Trainee", code: "TRAINEE" },
  ]));
  vi.mocked(departmentApi.getTree).mockResolvedValue([{ id: 1, code: "ENG", name: "Engineering", children: [] }]);
  vi.mocked(levelApi.getPage).mockResolvedValue(page([{ id: 10, code: "LV", name: "Level", type: "Staff" }]));
  vi.mocked(skillApi.getPage).mockResolvedValue(page([{ id: 22, code: "JAVA", name: "Java" }]));
  vi.mocked(trainingClassApi.getPage).mockResolvedValue(page([]));
  vi.mocked(userApi.getAssignableRoles).mockResolvedValue([{ id: 2, name: "Instructor", code: "INSTRUCTOR" }]);
  vi.mocked(userApi.checkAvailability).mockResolvedValue({ emailTaken: false, accountTaken: false });
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, "SpeechRecognition");
  Reflect.deleteProperty(window, "webkitSpeechRecognition");
  Reflect.deleteProperty(window, "matchMedia");
});

describe("User Management voice integration", () => {
  it("creates an Instructor draft from selected voice fields without auto-submitting", async () => {
    installBrowserMocks();
    mount();
    fireEvent.click(screen.getByRole("radio", { name: /Instructor/ }));
    fireEvent.click(screen.getByRole("button", { name: "Voice input" }));

    for (const field of ["Last name", "Specialization", "Degree / qualification", "Contract type"]) {
      fireEvent.click(screen.getByRole("checkbox", { name: field }));
    }
    fireEvent.click(screen.getByRole("button", { name: /start voice session/i }));
    await waitFor(() => expect(userField("firstName")).toHaveAttribute("data-voice-active", "true"));

    fireEvent.click(screen.getByRole("button", { name: /start dictation/i }));
    const recognition = MockSpeechRecognition.instances.at(-1)!;
    emitFinal(recognition, 0, ["An"]);
    fireEvent.click(screen.getByRole("button", { name: /confirm & next/i }));
    expect(screen.getByText(/Step 2\/2 · Biography/)).toBeInTheDocument();
    emitFinal(recognition, 1, ["An", "Java instructor"]);
    fireEvent.click(screen.getByRole("button", { name: /review changes/i }));
    fireEvent.click(screen.getByRole("button", { name: /apply to form/i }));

    expect(userField("firstName")).toHaveValue("An");
    expect(userField("bio")).toHaveValue("Java instructor");
    expect(userApi.create).not.toHaveBeenCalled();
  });

  it("inserts inline biography dictation at the cursor without erasing existing text", () => {
    installBrowserMocks();
    mount();
    fireEvent.click(screen.getByRole("radio", { name: /Instructor/ }));
    const biography = userField("bio");
    fireEvent.change(biography, { target: { value: "Java mentor" } });
    fireEvent.click(screen.getByRole("button", { name: /start voice input for biography/i }));
    const recognition = MockSpeechRecognition.instances.at(-1)!;
    emitFinal(recognition, 0, ["with 8 years experience"]);
    expect(userField("bio")).toHaveValue("Java mentor with 8 years experience");
  });

  it("keeps the Create biography microphone outside the field label", () => {
    mount();
    fireEvent.click(screen.getByRole("radio", { name: /Instructor/ }));

    const microphone = screen.getByRole("button", { name: /voice input for biography/i });
    expect(microphone.closest("label")).toBeNull();
    expect(userField("bio")).toHaveAccessibleName("Biography & Introduction");
  });

  it("keeps the Edit address microphone outside the field label", async () => {
    vi.mocked(userApi.getById).mockResolvedValue({
      id: 7, firstName: "An", dateOfBirth: "2000-01-01", email: "an@example.com",
      account: "an.nguyen", userType: "STAFF", roleIds: [2], departmentIds: [1], address: "Hanoi",
    });
    mount(true);
    await screen.findByRole("heading", { name: /Edit User: An/ });

    const microphone = screen.getByRole("button", { name: /voice input for address/i });
    expect(microphone.closest("label")).toBeNull();
    expect(userField("address")).toHaveAccessibleName("Address");
  });

  it("lets an editor choose Address and Biography, preserves other values, and does not submit", async () => {
    installBrowserMocks();
    vi.mocked(userApi.getById).mockResolvedValue({
      id: 7, firstName: "An", lastName: "Nguyen", dateOfBirth: "2000-01-01", email: "an@example.com",
      account: "an.nguyen", userType: "INSTRUCTOR", address: "Hanoi", bio: "Old biography",
      roleIds: [2], departmentIds: [1], levelIds: [10], specialization: "Java",
    });
    mount(true);
    await screen.findByRole("heading", { name: "Edit User: An Nguyen" });
    fireEvent.click(screen.getByRole("button", { name: "Voice input" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Address" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Biography" }));
    fireEvent.click(screen.getByRole("button", { name: /start voice session/i }));
    expect(screen.getByText(/Step 1\/2 · Address/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Replace" }));
    fireEvent.change(voiceAssistant().getByRole("textbox", { name: "Address" }), { target: { value: "Ho Chi Minh City" } });
    fireEvent.click(screen.getByRole("button", { name: /confirm & next/i }));
    fireEvent.change(voiceAssistant().getByRole("textbox", { name: "Biography" }), { target: { value: "Senior instructor" } });
    fireEvent.click(screen.getByRole("button", { name: /review changes/i }));
    fireEvent.click(screen.getByRole("button", { name: /apply to form/i }));

    expect(userField("address")).toHaveValue("Ho Chi Minh City");
    expect(userField("bio")).toHaveValue("Old biography Senior instructor");
    expect(userField("firstName")).toHaveValue("An");
    expect(userApi.update).not.toHaveBeenCalled();
  });

  it("hides subtype and read-only identity fields from a department-scoped editor", async () => {
    installBrowserMocks();
    permissionFixture.global = false;
    permissionFixture.subtype = false;
    vi.mocked(userApi.getById).mockResolvedValue({
      id: 7, firstName: "An", lastName: "Nguyen", dateOfBirth: "2000-01-01", email: "an@example.com",
      account: "an.nguyen", userType: "INSTRUCTOR", roleIds: [2], departmentIds: [1], bio: "Private profile",
    });
    mount(true);
    await screen.findByRole("heading", { name: "Edit User: An Nguyen" });
    fireEvent.click(screen.getByRole("button", { name: "Voice input" }));

    expect(screen.queryByRole("checkbox", { name: "Biography" })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Specialization" })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Email" })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Account" })).not.toBeInTheDocument();
    expect(userField("email")).toHaveAttribute("readonly");
    expect(userField("account")).toHaveAttribute("readonly");
  });

  it("aborts active recognition when navigating away from the user form", async () => {
    installBrowserMocks();
    vi.mocked(userApi.getById).mockResolvedValue({
      id: 7, firstName: "An", dateOfBirth: "2000-01-01", email: "an@example.com", userType: "STAFF", roleIds: [2], departmentIds: [1],
    });
    mount(true);
    await screen.findByRole("heading", { name: /Edit User: An/ });
    fireEvent.click(screen.getByRole("button", { name: "Voice input" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "First name" }));
    fireEvent.click(screen.getByRole("button", { name: /start voice session/i }));
    fireEvent.click(screen.getByRole("button", { name: /start dictation/i }));
    const recognition = MockSpeechRecognition.instances.at(-1)!;
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await screen.findByText("User list destination");
    expect(recognition.abort).toHaveBeenCalledOnce();
  });
});
