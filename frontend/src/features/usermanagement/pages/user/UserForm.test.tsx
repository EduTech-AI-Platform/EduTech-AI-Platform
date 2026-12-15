import { departmentApi, levelApi, roleApi, skillApi, userApi } from "@/features/usermanagement/api";
import { trainingClassApi } from "@/features/coursemanagement/api/training-class.api";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import UserCreatePage from "./UserCreatePage";
import UserEditPage from "./UserEditPage";

const permissionFixture = vi.hoisted(() => ({ global: true }));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode; }) => <main>{children}</main> }));
vi.mock("@/features/usermanagement/api", () => ({ userApi: { create: vi.fn(), update: vi.fn(), getById: vi.fn(), checkAvailability: vi.fn(), getAssignableRoles: vi.fn() }, roleApi: { getPage: vi.fn() }, departmentApi: { getTree: vi.fn() }, levelApi: { getPage: vi.fn() }, skillApi: { getPage: vi.fn() } }));
vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    hasGlobalPermission: (permission: string) => permissionFixture.global && ["USER_UPDATE", "USER_ASSIGN_ROLE", "USER_CREATE"].includes(permission),
    hasPermission: (permission: string) => ["USER_UPDATE", "USER_LEVEL_READ", "SKILL_READ"].includes(permission),
  }),
}));
vi.mock("@/features/coursemanagement/api/training-class.api", () => ({ trainingClassApi: { getPage: vi.fn() } }));
vi.mock("@/shared/components/datatable/modal/form/MultiRelationSelect", () => ({ MultiRelationSelect: ({ field, value, onChange }: { field: { label: string }; value: Array<string | number>; onChange: (value: Array<string | number>) => void; }) => <input aria-label={field.label} value={value.join(",")} onChange={event => onChange(event.target.value.split(",").filter(Boolean).map(v => (/^\d+$/.test(v) ? Number(v) : v)))} /> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
function page<T>(content: T[]) { return { content, items: content, page: 0, size: 500, totalPages: 1, totalElements: content.length, hasNext: false, hasPrevious: false }; }
function mount(edit = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[edit ? "/users/7/edit" : "/users/create"]}><Routes>
    <Route path="/users/create" element={<UserCreatePage />} /><Route path="/users/:id/edit" element={<UserEditPage />} /><Route path="/users" element={<p>User list destination</p>} />
  </Routes></MemoryRouter></QueryClientProvider>);
}
describe("Shared User form sections", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permissionFixture.global = true;
    vi.mocked(roleApi.getPage).mockResolvedValue(page([{ id: 2, name: "Trainer", code: "TRAINER" }]));
    vi.mocked(departmentApi.getTree).mockResolvedValue([
      { id: 1, code: "ENG", name: "Engineering", children: [] },
      { id: 11, code: "ENG-CHILD", name: "Engineering Child", children: [] },
    ]);
    vi.mocked(levelApi.getPage).mockResolvedValue(page([
      { id: 10, code: "LV_JUNIOR", name: "Junior", type: "Staff" },
      { id: 11, code: "LV_SENIOR", name: "Senior", type: "Staff" },
    ]));
    vi.mocked(skillApi.getPage).mockResolvedValue(page([{ id: 22, code: "JAVA", name: "Java" }]));
    vi.mocked(trainingClassApi.getPage).mockResolvedValue(page([
      { id: 101, code: "JAVA-01", name: "Java Fullstack 01" } as never,
    ]));
    vi.mocked(userApi.checkAvailability).mockResolvedValue({ emailTaken: false, accountTaken: false });
  });
  it("creates a user with a single userType and multiple role/department payload", async () => {
    vi.mocked(userApi.create).mockResolvedValue({ id: 8 });
    mount();
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: " Khoa " } });
    fireEvent.change(screen.getByLabelText(/Date of Birth/), { target: { value: "2000-01-01" } });
    fireEvent.change(screen.getByLabelText(/Work Email/), { target: { value: "khoa@example.com" } });
    fireEvent.click(await screen.findByRole("checkbox", { name: /Trainer/ }));
    fireEvent.change(screen.getByLabelText("System Levels"), { target: { value: "10,11" } });
    fireEvent.change(screen.getByLabelText("Departments"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("radio", { name: /Trainee/ }));
    fireEvent.change(screen.getByLabelText("Classes"), { target: { value: "101" } });
    fireEvent.change(screen.getByLabelText(/University/), { target: { value: " FPT " } });
    const save = screen.getByRole("button", { name: "Create and send invitation" });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(userApi.create).toHaveBeenCalledWith(expect.objectContaining({ firstName: "Khoa", dateOfBirth: "2000-01-01", email: "khoa@example.com", userType: "TRAINEE", classIds: [101], levelIds: [10, 11], university: "FPT", roleIds: [2], departmentIds: [1] })));
    expect(await screen.findByText("User list destination")).toBeInTheDocument();
  });

  it("keeps Account Type and System Roles above Department Assignment and the conditional profile card", async () => {
    vi.mocked(roleApi.getPage).mockResolvedValue(page([
      { id: 3, name: "Trainee", code: "TRAINEE" },
      { id: 4, name: "Instructor", code: "INSTRUCTOR" },
    ]));
    mount();

    const accountType = await screen.findByText("Account Type", { exact: true });
    const systemRoles = screen.getByText("System Roles", { exact: true });
    const department = screen.getByText(/Department Assignment/);
    fireEvent.click(screen.getByRole("radio", { name: /Trainee/ }));
    const traineeProfile = screen.getByText("Trainee Profile", { exact: true });

    expect(accountType.compareDocumentPosition(systemRoles) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(systemRoles.compareDocumentPosition(department) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(department.compareDocumentPosition(traineeProfile) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("explains that Staff has no subtype profile fields", () => {
    mount();
    expect(screen.getByText(/Staff accounts use Basic Information only/)).toBeInTheDocument();
  });

  it("auto-selects and recommends the matching portal role on create", async () => {
    vi.mocked(roleApi.getPage).mockResolvedValue(page([
      { id: 3, name: "Trainee", code: "TRAINEE" },
      { id: 4, name: "Instructor", code: "INSTRUCTOR" },
    ]));
    mount();

    await screen.findByRole("checkbox", { name: /Trainee/ });
    fireEvent.click(screen.getByRole("radio", { name: /Trainee/ }));

    expect(await screen.findByRole("checkbox", { name: /Trainee/ })).toBeChecked();
    expect(screen.getByText("Recommended")).toBeInTheDocument();
  });

  it("preserves a manually selected role when account type changes", async () => {
    vi.mocked(roleApi.getPage).mockResolvedValue(page([
      { id: 2, name: "Trainer", code: "TRAINER" },
      { id: 3, name: "Trainee", code: "TRAINEE" },
    ]));
    mount();

    fireEvent.click(await screen.findByRole("checkbox", { name: /Trainer/ }));
    fireEvent.click(screen.getByRole("radio", { name: /Trainee/ }));

    expect(screen.getByRole("checkbox", { name: /Trainer/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Trainee/ })).not.toBeChecked();
  });

  it("shows a non-blocking warning when account type and selected role differ", async () => {
    vi.mocked(roleApi.getPage).mockResolvedValue(page([
      { id: 4, name: "Instructor", code: "INSTRUCTOR" },
      { id: 3, name: "Trainee", code: "TRAINEE" },
    ]));
    mount();
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: "Khoa" } });
    fireEvent.change(screen.getByLabelText(/Date of Birth/), { target: { value: "2000-01-01" } });
    fireEvent.change(screen.getByLabelText(/Work Email/), { target: { value: "khoa@example.com" } });
    await screen.findByText("Email is available");
    fireEvent.click(await screen.findByRole("checkbox", { name: /Instructor/ }));
    fireEvent.click(screen.getByRole("radio", { name: /Trainee/ }));

    const warning = await screen.findByText(/Trainee system role is not selected/);
    expect(warning.closest('[role="status"]')).not.toBeNull();
    expect(screen.getByRole("button", { name: "Create and send invitation" })).toBeEnabled();
  });
  it("keeps Edit sections in the same order and recommends the matching role", async () => {
    vi.mocked(roleApi.getPage).mockResolvedValue(page([
      { id: 3, name: "Trainee", code: "TRAINEE" },
      { id: 4, name: "Instructor", code: "INSTRUCTOR" },
    ]));
    vi.mocked(userApi.getById).mockResolvedValue({
      id: 7, firstName: "Khoa", lastName: "Tran", dateOfBirth: "2000-01-01", email: "khoa@example.com",
      userType: "INSTRUCTOR", levelIds: [10], roleIds: [4], roles: [{ id: 4, name: "Instructor" }], departmentIds: [1], specialization: "Java",
    });
    mount(true);

    await screen.findByRole("heading", { name: "Edit User: Khoa Tran" });
    const accountType = screen.getByText("Account Type", { exact: true });
    const systemRoles = screen.getByText("System Roles", { exact: true });
    const department = screen.getByText("Department Assignment", { exact: true });
    const profile = screen.getByText("Instructor Profile", { exact: true });

    expect(accountType.compareDocumentPosition(systemRoles) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(systemRoles.compareDocumentPosition(department) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(department.compareDocumentPosition(profile) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText("Recommended")).toBeInTheDocument();
  });

  it("explains Staff profile behavior on Edit", async () => {
    vi.mocked(userApi.getById).mockResolvedValue({
      id: 7, firstName: "Khoa", dateOfBirth: "2000-01-01", email: "khoa@example.com", userType: "STAFF", roleIds: [2], departmentIds: [1],
    });
    mount(true);

    expect(await screen.findByText(/Staff accounts use Basic Information only/)).toBeInTheDocument();
  });

  it("does not change Edit roles when account type changes and shows a warning", async () => {
    vi.mocked(roleApi.getPage).mockResolvedValue(page([
      { id: 3, name: "Trainee", code: "TRAINEE" },
      { id: 4, name: "Instructor", code: "INSTRUCTOR" },
    ]));
    vi.mocked(userApi.getById).mockResolvedValue({
      id: 7, firstName: "Khoa", lastName: "Tran", dateOfBirth: "2000-01-01", email: "khoa@example.com",
      userType: "INSTRUCTOR", levelIds: [10], roleIds: [4], roles: [{ id: 4, name: "Instructor" }], departmentIds: [1], specialization: "Java",
    });
    vi.mocked(userApi.update).mockResolvedValue({ id: 7 });
    mount(true);

    await screen.findByRole("heading", { name: "Edit User: Khoa Tran" });
    fireEvent.click(screen.getByRole("radio", { name: /Trainee/ }));

    expect((await screen.findByText(/Trainee system role is not selected/)).closest('[role="status"]')).not.toBeNull();
    expect(screen.getByRole("checkbox", { name: /Instructor/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Trainee/ })).not.toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(userApi.update).toHaveBeenCalledWith("7", expect.objectContaining({ userType: "TRAINEE", roleIds: [4] })));
  });

  it("keeps Account Type and System Roles read-only for department admins while allowing scoped profile editing", async () => {
    permissionFixture.global = false;
    vi.mocked(userApi.getById).mockResolvedValue({
      id: 7, firstName: "Khoa", lastName: "Tran", dateOfBirth: "2000-01-01", email: "khoa@example.com", account: "khoa.tran",
      userType: "TRAINEE", roleIds: [3], roles: [{ id: 3, name: "Trainee" }], departmentIds: [1], university: "FPT University",
    });
    mount(true);

    await screen.findByRole("heading", { name: "Edit User: Khoa Tran" });
    expect(screen.getByText("Account Type", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("System Roles", { exact: true })).toBeInTheDocument();
    expect(screen.getByText(/Role Assignments/)).toBeInTheDocument();
    expect(screen.getByText("Department Assignment", { exact: true })).toBeInTheDocument();
    expect(screen.getByText("Trainee Profile", { exact: true })).toBeInTheDocument();
    expect(screen.getByLabelText("University / School")).toBeEnabled();
    expect(screen.queryByRole("radio", { name: /Trainee/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Work Email/)).toHaveAttribute("readonly");
  });

  it("uses the GPA scale of 4 on both Create and Edit forms", async () => {
    const createView = mount();
    fireEvent.click(screen.getByRole("radio", { name: /Trainee/ }));
    const createGpa = await screen.findByLabelText("GPA (Scale 4)");
    expect(createGpa).toHaveAttribute("min", "0");
    expect(createGpa).toHaveAttribute("max", "4");
    createView.unmount();

    vi.mocked(userApi.getById).mockResolvedValue({
      id: 7, firstName: "Khoa", dateOfBirth: "2000-01-01", email: "khoa@example.com", userType: "TRAINEE", roleIds: [3], departmentIds: [1], gpa: 3.5,
    });
    mount(true);
    await screen.findByRole("heading", { name: /Edit User: Khoa/ });
    const editGpa = screen.getByLabelText("GPA (Scale 4)");
    expect(editGpa).toHaveAttribute("min", "0");
    expect(editGpa).toHaveAttribute("max", "4");
    expect(editGpa).toHaveValue(3.5);
  });

  it("preserves loaded values, allows updating userType, and submits editing payload", async () => {
    vi.mocked(userApi.getById).mockResolvedValue({ id: 7, firstName: "Khoa", lastName: "Tran", dateOfBirth: "2000-01-01", email: "khoa@example.com", userType: "INSTRUCTOR", levelIds: [10, 11], roleIds: [2], departmentIds: [1], specialization: "Java" });
    vi.mocked(userApi.update).mockResolvedValue({ id: 7 });
    const { container } = mount(true);
    expect(await screen.findByRole("heading", { level: 1, name: "Edit User: Khoa Tran" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Instructor/ })).toBeEnabled();
    expect(screen.getByRole("radio", { name: /Trainee/ })).toBeEnabled();
    expect(screen.getByRole("radio", { name: /Staff/ })).toBeEnabled();
    expect(screen.getByLabelText(/Specialization/)).toHaveValue("Java");
    expect(screen.getByLabelText("System Levels")).toHaveValue("10,11");
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: " Updated " } });
    fireEvent.click(screen.getByRole("radio", { name: /Trainee/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(userApi.update).toHaveBeenCalledWith("7", expect.objectContaining({ firstName: "Updated", dateOfBirth: "2000-01-01", userType: "TRAINEE", levelIds: [10, 11], roleIds: [2], departmentIds: [1] })));
    expect(userApi.checkAvailability).not.toHaveBeenCalled();
    expect(container.querySelectorAll("form form")).toHaveLength(0);
  });
  it("retains native required fields and prevents saving without a role", async () => {
    mount();
    const save = screen.getByRole("button", { name: "Create and send invitation" });
    expect(save).toBeDisabled();
    fireEvent.click(await screen.findByRole("checkbox", { name: /Trainer/ }));
    fireEvent.change(screen.getByLabelText(/Work Email/), { target: { value: "valid@example.com" } });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    expect(userApi.create).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/First name/)).toBeInvalid();
  });
  it("blocks whitespace-only names before POST even when native required accepts them", async () => {
    const { container } = mount();
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: "   " } });
    fireEvent.change(screen.getByLabelText(/Work Email/), { target: { value: "valid@example.com" } });
    fireEvent.click(await screen.findByRole("checkbox", { name: /Trainer/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Create and send invitation" })).toBeEnabled());
    fireEvent.submit(container.querySelector("form")!);
    expect(userApi.create).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/First name/)).toHaveAttribute("aria-invalid", "true");
  });
  it("does not POST while identifier validation is pending or when it reports duplicates", async () => {
    let resolve!: (value: { emailTaken: boolean; accountTaken: boolean }) => void;
    vi.mocked(userApi.checkAvailability).mockImplementation(() => new Promise(done => { resolve = done; }));
    const { container } = mount();
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: "Khoa" } });
    fireEvent.change(screen.getByLabelText(/Work Email/), { target: { value: "duplicate@example.com" } });
    fireEvent.click(await screen.findByRole("checkbox", { name: /Trainer/ }));
    await waitFor(() => expect(userApi.checkAvailability).toHaveBeenCalled());
    fireEvent.submit(container.querySelector("form")!);
    expect(userApi.create).not.toHaveBeenCalled();
    resolve({ emailTaken: true, accountTaken: false });
    await waitFor(() => expect(screen.getByLabelText(/Work Email/)).toHaveAttribute("aria-invalid", "true"));
    expect(screen.getByRole("button", { name: "Create and send invitation" })).toBeDisabled();
    expect(userApi.create).not.toHaveBeenCalled();
  });
  it("maps backend data validation errors on edit without losing the entered values", async () => {
    vi.mocked(userApi.getById).mockResolvedValue({ id: 7, firstName: "Khoa", dateOfBirth: "2000-01-01", email: "khoa@example.com", userType: "STAFF", roleIds: [2], departmentIds: [1] });
    vi.mocked(userApi.update).mockRejectedValue({ isAxiosError: true, response: { status: 400, data: { message: "Validation failed", data: { firstName: ["Name is invalid"] } } } });
    mount(true);
    await screen.findByRole("heading", { name: /Edit User: Khoa/ });
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: "Updated" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.getByLabelText(/First name/)).toHaveAttribute("aria-invalid", "true"));
    expect(screen.getByLabelText(/First name/)).toHaveValue("Updated");
    expect(screen.queryByText("User list destination")).not.toBeInTheDocument();
  });

  it("scoped user editing can change department membership without changing identity or roles", async () => {
    permissionFixture.global = false;
    vi.mocked(userApi.getById).mockResolvedValue({
      id: 7,
      firstName: "Khoa",
      lastName: "Tran",
      dateOfBirth: "2000-01-01",
      email: "khoa@example.com",
      account: "khoa.tran",
      userType: "STAFF",
      phone: "0900000000",
      gender: "MALE",
      address: "Ha Noi",
      levelIds: [10],
      skillIds: [22],
      roleIds: [2],
      departmentIds: [1],
      status: "ACTIVE",
    });
    vi.mocked(userApi.update).mockResolvedValue({ id: 7 });
    mount(true);

    await screen.findByRole("heading", { level: 1, name: "Edit User: Khoa Tran" });
    expect(screen.getByLabelText(/Work Email/)).toHaveAttribute("readonly");
    expect(screen.getByLabelText("Account")).toHaveAttribute("readonly");
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: "Updated" } });
    expect(screen.getByLabelText("Departments")).toHaveValue("1");
    fireEvent.change(screen.getByLabelText("Departments"), { target: { value: "11" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(userApi.update).toHaveBeenCalledWith("7", expect.objectContaining({
      firstName: "Updated",
      lastName: "Tran",
      dateOfBirth: "2000-01-01",
      phone: "0900000000",
      gender: "MALE",
      address: "Ha Noi",
      levelIds: [10],
      skillIds: [22],
      departmentIds: [11],
    })));
    const payload = vi.mocked(userApi.update).mock.calls.at(-1)?.[1] as Record<string, unknown>;
    for (const protectedField of ["email", "account", "userType", "roleIds", "password", "status"]) {
      expect(payload).not.toHaveProperty(protectedField);
    }
  });

  it("allows a scoped admin to edit an instructor profile without changing identity", async () => {
    permissionFixture.global = false;
    vi.mocked(userApi.getById).mockResolvedValue({
      id: 7,
      firstName: "Khoa",
      lastName: "Tran",
      dateOfBirth: "2000-01-01",
      email: "khoa@example.com",
      account: "khoa.tran",
      userType: "INSTRUCTOR",
      roleIds: [2],
      departmentIds: [1],
      specialization: "Java",
    });
    vi.mocked(userApi.update).mockResolvedValue({ id: 7 });
    mount(true);

    await screen.findByRole("heading", { level: 1, name: "Edit User: Khoa Tran" });
    const specialization = screen.getByLabelText(/Specialization/);
    expect(specialization).toBeEnabled();
    fireEvent.change(specialization, { target: { value: "Cloud architecture" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(userApi.update).toHaveBeenCalledWith("7", expect.objectContaining({
      specialization: "Cloud architecture",
    })));
    const payload = vi.mocked(userApi.update).mock.calls.at(-1)?.[1] as Record<string, unknown>;
    for (const protectedField of ["email", "account", "userType", "roleIds", "password", "status"]) {
      expect(payload).not.toHaveProperty(protectedField);
    }
    expect(payload.departmentIds).toEqual([1]);
  });

  it("never describes malformed email as available or sends it to the availability API", async () => {
    mount();
    fireEvent.change(screen.getByLabelText(/Work Email/), { target: { value: "fsdsgfgferghg" } });
    expect(screen.getByLabelText(/Work Email/)).toHaveAttribute("aria-invalid", "true");
    await new Promise(resolve => setTimeout(resolve, 400));
    expect(screen.queryByText("Email is available")).not.toBeInTheDocument();
    expect(userApi.checkAvailability).not.toHaveBeenCalled();
    expect(userApi.create).not.toHaveBeenCalled();
  });

});
