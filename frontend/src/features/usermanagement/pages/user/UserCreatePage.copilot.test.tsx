import { departmentApi, levelApi, roleApi, userApi } from "@/features/usermanagement/api";
import { trainingClassApi } from "@/features/coursemanagement/api/training-class.api";
import { CopilotProvider, useCopilot } from "@/shared/components/copilot/CopilotContext";
import type { CopilotPendingDraft } from "@/shared/components/copilot/copilot.types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect, type ReactNode } from "react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UserCreatePage from "./UserCreatePage";

const access = vi.hoisted(() => ({ canCreate: true, globalCreate: true }));

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    hasPermission: (permission: string) => permission === "USER_CREATE" && access.canCreate,
    hasGlobalPermission: (permission: string) => permission === "USER_CREATE" && access.globalCreate,
  }),
}));

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

vi.mock("@/shared/components/datatable/modal/form/MultiRelationSelect", () => ({
  MultiRelationSelect: ({ field, value }: { field: { label: string }; value: Array<string | number> }) => (
    <input aria-label={field.label} value={value.join(",")} readOnly />
  ),
}));

function page<T>(content: T[]) {
  return { content, items: content, page: 0, size: 10, totalPages: 1, totalElements: content.length };
}

type PublishDraft = (draft: CopilotPendingDraft) => void;

function DraftPublisher({ register }: { register: (publish: PublishDraft) => void }) {
  const { setPendingDraft } = useCopilot();
  useEffect(() => register(setPendingDraft), [register, setPendingDraft]);
  return null;
}

function mount(initialPath = "/users/create") {
  let publish!: PublishDraft;
  let draftId = 0;
  const register = (setter: PublishDraft) => { publish = setter; };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialPath]}>
        <CopilotProvider>
          <DraftPublisher register={register} />
          <Routes>
            <Route path="/dashboard" element={<Link to="/users/create">Open user form</Link>} />
            <Route path="/users/create" element={<UserCreatePage />} />
            <Route path="/users" element={<p>Users destination</p>} />
          </Routes>
        </CopilotProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return (fields: Record<string, unknown>) => act(() => publish({
    id: String(++draftId),
    actionId: "CREATE_USER",
    targetRoute: "/users/create",
    openMode: "page",
    fields,
    createdAt: Date.now(),
  }));
}

function assertNoMutations() {
  expect(userApi.create).not.toHaveBeenCalled();
  expect(userApi.update).not.toHaveBeenCalled();
  expect(userApi.delete).not.toHaveBeenCalled();
}

beforeEach(() => {
  access.canCreate = true;
  access.globalCreate = true;
  vi.spyOn(roleApi, "getPage").mockResolvedValue(page([
    { id: 2, name: "Instructor", code: "INSTRUCTOR" },
    { id: 3, name: "Trainee", code: "TRAINEE" },
  ]));
  vi.spyOn(userApi, "getAssignableRoles").mockResolvedValue([]);
  vi.spyOn(departmentApi, "getTree").mockResolvedValue([{ id: 1, code: "ENG", name: "Engineering", children: [] }]);
  vi.spyOn(levelApi, "getPage").mockResolvedValue(page([{ id: 10, code: "LV", name: "Level", type: "Staff" }]));
  vi.spyOn(trainingClassApi, "getPage").mockResolvedValue(page([]));
  vi.spyOn(userApi, "checkAvailability").mockResolvedValue({ emailTaken: false, accountTaken: false });
  vi.spyOn(userApi, "create").mockResolvedValue({ id: 8 });
  vi.spyOn(userApi, "update").mockResolvedValue({ id: 8 });
  vi.spyOn(userApi, "delete").mockResolvedValue(undefined);
});

afterEach(() => vi.restoreAllMocks());

describe("UserCreatePage typography", () => {
  it.each([
    ["Trainee", "Academic history, class enrollment, and student credentials."],
    ["Instructor", "Professional specialization, teaching experience, and credentials."],
  ])("matches the other card headers for the %s profile", async (profile, description) => {
    mount();
    fireEvent.click(screen.getByRole("radio", { name: new RegExp(profile) }));
    await screen.findByRole("checkbox", { name: /Instructor/ });

    const title = screen.getByRole("heading", { level: 3, name: profile + " Profile" });
    const subtitle = screen.getByText(description);
    const header = title.closest('[data-slot="card-header"]');
    expect(title).toHaveClass("text-base", "font-semibold");
    expect(subtitle).toHaveClass("text-sm", "text-muted-foreground");
    expect(header).toHaveClass("border-b", "pb-4");
    expect(header).toContainElement(subtitle);
    expect(header?.nextElementSibling).toHaveClass("pt-6");
  });

  it.each([
    ["Staff", 6],
    ["Trainee", 14],
    ["Instructor", 11],
  ])("uses consistent typography for the %s form controls", async (profile, count) => {
    mount();
    fireEvent.click(screen.getByRole("radio", { name: new RegExp(profile) }));
    await screen.findByRole("checkbox", { name: /Instructor/ });

    const fields = screen.getByRole("main").querySelectorAll(
      'input[name]:not([type="radio"]):not([type="checkbox"]), select[name], textarea[name]',
    );
    expect(fields).toHaveLength(count);
    for (const field of fields) {
      expect(field, field.getAttribute("name") ?? undefined).toHaveClass("font-sans", "text-sm", "font-normal");
    }
  });
});

describe("UserCreatePage Copilot drafts", () => {
  it("consumes a pending Instructor draft, highlights the fields, and restores the form on Undo without submitting", async () => {
    const publish = mount("/dashboard");
    publish({
      userType: "INSTRUCTOR",
      firstName: "Minh Tuan",
      lastName: "Tran",
      email: "tuan.tm@fpt.edu.vn",
      account: "tuantm",
      bio: "Spring Boot specialist",
    });
    fireEvent.click(screen.getByRole("link", { name: "Open user form" }));

    expect(await screen.findByText("Prefilled by AI Copilot — Review before creating")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Instructor/ })).toBeChecked();
    expect(screen.getByLabelText(/First name/)).toHaveValue("Minh Tuan");
    expect(screen.getByLabelText(/Last name/)).toHaveValue("Tran");
    expect(screen.getByLabelText(/Work Email/)).toHaveValue("tuan.tm@fpt.edu.vn");
    expect(screen.getByLabelText(/Work Email/)).toHaveClass("ring-2");
    expect(screen.getByLabelText(/Account/)).toHaveValue("tuantm");
    expect(screen.getByLabelText(/Account/)).toHaveClass("ring-2");
    const biography = screen.getByLabelText("Biography & Introduction");
    expect(biography).toHaveValue("Spring Boot specialist");
    expect(biography.closest('[data-copilot-prefilled="true"]')).not.toBeNull();
    assertNoMutations();

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByRole("radio", { name: /Staff/ })).toBeChecked();
    expect(screen.getByLabelText(/First name/)).toHaveValue("");
    expect(screen.getByLabelText(/Last name/)).toHaveValue("");
    expect(screen.getByLabelText(/Work Email/)).toHaveValue("");
    expect(screen.getByLabelText(/Account/)).toHaveValue("");
    expect(screen.queryByLabelText("Biography & Introduction")).not.toBeInTheDocument();
    expect(screen.queryByText(/Prefilled by AI Copilot/)).not.toBeInTheDocument();
    assertNoMutations();
  });

  it("consumes new drafts while /users/create stays mounted and creates only after the user submits", async () => {
    const publish = mount();
    const firstName = screen.getByLabelText(/First name/);
    const instructorRole = await screen.findByRole("checkbox", { name: /Instructor/ });
    fireEvent.change(firstName, { target: { value: "Manual name" } });

    publish({ userType: "INSTRUCTOR", firstName: "Instructor draft", experienceYears: 5 });
    expect(screen.getByLabelText(/First name/)).toBe(firstName);
    expect(firstName).toHaveValue("Instructor draft");
    expect(screen.getByLabelText(/Experience in Years/i)).toHaveValue(5);
    expect(instructorRole).toBeChecked();

    publish({
      userType: "TRAINEE",
      firstName: "Trainee draft",
      email: "trainee@example.test",
      dateOfBirth: "2001-05-20",
      departmentIds: [1],
      levelIds: [10],
      university: "FPT",
      major: "Computer Science",
      gpa: 3.6,
      academicStatus: "GRADUATED",
      nationalId: "0123456789",
      password: "fake-secret",
      confirmPassword: "fake-secret",
      roleIds: [2, 999],
      id: 999,
    });
    expect(firstName).toHaveValue("Trainee draft");
    expect(screen.getByRole("radio", { name: /Trainee/ })).toBeChecked();
    expect(screen.getByLabelText(/Date of Birth/)).toHaveValue("2001-05-20");
    expect(screen.getByLabelText(/Date of Birth/)).toHaveClass("ring-2");
    const academicStatus = screen.getByLabelText(/Academic Status/);
    expect(academicStatus).toHaveClass("flex");
    expect(academicStatus).toHaveClass("ring-2");
    expect(await screen.findByLabelText("Departments")).toHaveValue("1");
    expect(screen.getByLabelText("System Levels")).toHaveValue("10");
    expect(screen.getByLabelText(/University/)).toHaveValue("FPT");
    expect(screen.getByLabelText(/Major/)).toHaveValue("Computer Science");
    expect(screen.getByLabelText(/GPA/)).toHaveValue(3.6);
    expect(screen.getByLabelText(/Academic Status/)).toHaveValue("GRADUATED");
    expect(screen.getByLabelText(/National ID/)).toHaveValue("0123456789");
    expect(instructorRole).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Trainee/ })).not.toBeChecked();
    assertNoMutations();

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(firstName).toHaveValue("Instructor draft");
    expect(instructorRole).toBeChecked();
    expect(screen.getByLabelText(/Experience in Years/i)).toHaveValue(5);
    expect(screen.getByLabelText("Departments")).toHaveValue("");
    expect(screen.getByLabelText("System Levels")).toHaveValue("");

    publish({ firstName: "Confirmed", email: "confirmed@example.test", dateOfBirth: "2001-05-20" });
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(firstName).toHaveValue("Confirmed");
    expect(firstName.closest('[data-copilot-prefilled="true"]')).toBeNull();
    const submit = screen.getByRole("button", { name: "Create and send invitation" });
    await waitFor(() => expect(submit).toBeEnabled());
    assertNoMutations();
    fireEvent.click(submit);

    expect(await screen.findByText("Users destination")).toBeInTheDocument();
    expect(userApi.create).toHaveBeenCalledOnce();
    const payload = vi.mocked(userApi.create).mock.calls[0][0];
    expect(payload).toMatchObject({ firstName: "Confirmed", userType: "INSTRUCTOR", roleIds: [2], experienceYears: 5 });
    expect(payload.nationalId).toBeUndefined();
    expect(payload).not.toHaveProperty("password");
    expect(payload).not.toHaveProperty("confirmPassword");
    expect(payload).not.toHaveProperty("id");
    expect(userApi.update).not.toHaveBeenCalled();
    expect(userApi.delete).not.toHaveBeenCalled();
  });

  it("prefills Trainee extended fields (enrollmentDate, graduationDate, personalEmail, gitlabUsername), evidenced nationalId, departmentIds, and highlights them", async () => {
    const publish = mount();
    publish({ userType: "TRAINEE", enrollmentDate: "2024-09-01", graduationDate: "2026-06", personalEmail: "trainee@example.test", gitlabUsername: "trainee", nationalId: "0123456789", departmentIds: [1], academicStatus: "GRADUATED" });
    await screen.findByRole("radio", { name: /Trainee/ });
    for (const [label, value] of [[/Enrollment Date/, "2024-09-01"], [/Graduation Date/, "2026-06"], [/Personal Email/, "trainee@example.test"], [/GitLab Username/, "trainee"], [/National ID/, "0123456789"]] as const) {
      const input = await screen.findByLabelText(label);
      expect(input).toHaveValue(value);
      expect(input).toHaveClass("ring-2");
    }
    const academicStatus = screen.getByLabelText(/Academic Status/);
    expect(academicStatus).toHaveClass("flex");
    expect(academicStatus).toHaveClass("ring-2");
    expect(await screen.findByLabelText("Departments")).toHaveValue("1");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByRole("radio", { name: /Staff/ })).toBeChecked();
    expect(screen.getByLabelText(/National ID/)).toHaveValue("");
    expect(screen.getByLabelText("Departments")).toHaveValue("");
    publish({ userType: "TRAINEE" });
    for (const label of [/Enrollment Date/, /Graduation Date/, /Personal Email/, /GitLab Username/] as const) expect(await screen.findByLabelText(label)).toHaveValue("");
    expect(screen.getByLabelText("Departments")).toHaveValue("");
  });

  it("applies scoped roleIds and ignores roles not in assignable roles list, even when rolesQuery resolves asynchronously", async () => {
    access.globalCreate = false;
    let resolveRoles!: (roles: never[]) => void;
    vi.mocked(userApi.getAssignableRoles).mockImplementation(() => new Promise((resolve) => { resolveRoles = resolve; }));
    const publish = mount();
    publish({ userType: "INSTRUCTOR", roleIds: [2, 999] });
    await waitFor(() => expect(resolveRoles).toBeDefined());
    await act(async () => { resolveRoles([{ id: 2, name: "INSTRUCTOR" }] as never[]); });
    const instructorRole = await screen.findByRole("checkbox", { name: /INSTRUCTOR/ });
    expect(instructorRole).toBeChecked();
    expect(screen.queryByRole("checkbox", { name: /999/ })).not.toBeInTheDocument();
    expect(screen.getByText("System Roles").closest('[data-copilot-prefilled="true"]')).not.toBeNull();
    assertNoMutations();
  });

  it("applies default role for userType when draft has userType without explicit roleIds and rolesQuery resolves asynchronously", async () => {
    let resolveRoles!: (roles: never[]) => void;
    vi.mocked(roleApi.getPage).mockImplementation(() => new Promise((resolve) => { resolveRoles = resolve; }));
    const publish = mount();
    publish({ userType: "TRAINEE" });
    await waitFor(() => expect(resolveRoles).toBeDefined());
    await act(async () => { resolveRoles(page([{ id: 3, name: "Trainee", code: "TRAINEE" }]) as never[]); });
    expect(await screen.findByRole("checkbox", { name: /Trainee/ })).toBeChecked();
    assertNoMutations();
  });

  it("still ignores password, confirmPassword, and id", () => {
    const publish = mount();
    publish({ password: "secret", confirmPassword: "secret", id: 42 });
    expect(screen.getByLabelText(/First name/)).toHaveValue("");
    assertNoMutations();
  });

  it("keeps a manual role toggle authoritative while role options are still resolving", async () => {
    let resolveRoles!: (roles: never[]) => void;
    vi.mocked(roleApi.getPage).mockImplementation(() => new Promise((resolve) => { resolveRoles = resolve; }));
    const publish = mount();
    publish({ userType: "INSTRUCTOR", roleIds: [3] });
    await waitFor(() => expect(resolveRoles).toBeDefined());
    // Once the role options become available, a direct user toggle clears pending Copilot intent.
    await waitFor(() => expect(resolveRoles).toBeDefined());
    await act(async () => { resolveRoles(page([{ id: 2, name: "Instructor", code: "INSTRUCTOR" }, { id: 3, name: "Trainee", code: "TRAINEE" }]) as never[]); });
    const traineeRole = await screen.findByRole("checkbox", { name: /Trainee/ });
    fireEvent.click(traineeRole);
    expect(traineeRole).not.toBeChecked();
    assertNoMutations();
  });

  it("does not prefill without USER_CREATE permission", () => {
    access.canCreate = false;
    const publish = mount();
    publish({ firstName: "Unauthorized draft" });
    expect(screen.getByLabelText(/First name/)).toHaveValue("");
    expect(screen.queryByText(/Prefilled by AI Copilot/)).not.toBeInTheDocument();
    assertNoMutations();
  });

  it("does not render the legacy per-page Voice input header button", () => {
    mount();
    expect(screen.getByRole("heading", { name: "Create New User" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Voice input" })).not.toBeInTheDocument();
  });
});
