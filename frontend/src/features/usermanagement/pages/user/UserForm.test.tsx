import { departmentApi, levelApi, roleApi, userApi } from "@/features/usermanagement/api";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import UserCreatePage from "./UserCreatePage";
import UserEditPage from "./UserEditPage";

vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode; }) => <main>{children}</main> }));
vi.mock("@/features/usermanagement/api", () => ({ userApi: { create: vi.fn(), update: vi.fn(), getById: vi.fn(), checkAvailability: vi.fn() }, roleApi: { getPage: vi.fn() }, departmentApi: { getTree: vi.fn() }, levelApi: { getPage: vi.fn() } }));
vi.mock("@/shared/components/datatable/modal/form/MultiRelationSelect", () => ({ MultiRelationSelect: ({ value, onChange }: { value: number[]; onChange: (value: number[]) => void; }) => <input aria-label="Departments" value={value.join(",")} onChange={event => onChange(event.target.value.split(",").filter(Boolean).map(Number))} /> }));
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
    vi.mocked(roleApi.getPage).mockResolvedValue(page([{ id: 2, name: "Trainer", code: "TRAINER" }]));
    vi.mocked(departmentApi.getTree).mockResolvedValue([{ id: 1, code: "ENG", name: "Engineering", children: [] }]);
    vi.mocked(levelApi.getPage).mockResolvedValue(page([]));
    vi.mocked(userApi.checkAvailability).mockResolvedValue({ emailTaken: false, userCodeTaken: false });
  });
  it("creates a user with a single userType and multiple role/department payload", async () => {
    vi.mocked(userApi.create).mockResolvedValue({ id: 8 });
    mount();
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: " Khoa " } });
    fireEvent.change(screen.getByLabelText(/Date of Birth/), { target: { value: "2000-01-01" } });
    fireEvent.change(screen.getByLabelText(/Work Email/), { target: { value: "khoa@example.com" } });
    fireEvent.click(await screen.findByRole("checkbox", { name: /Trainer/ }));
    fireEvent.change(screen.getByLabelText("Departments"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("radio", { name: /Trainee/ }));
    fireEvent.change(screen.getByLabelText(/University/), { target: { value: " FPT " } });
    const save = screen.getByRole("button", { name: "Create and send invitation" });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(userApi.create).toHaveBeenCalledWith(expect.objectContaining({ firstName: "Khoa", dateOfBirth: "2000-01-01", email: "khoa@example.com", userType: "TRAINEE", userTypes: ["TRAINEE"], university: "FPT", roleIds: [2], departmentIds: [1] })));
    expect(await screen.findByText("User list destination")).toBeInTheDocument();
  });
  it("preserves loaded values, disables userType editing, and submits editing payload", async () => {
    vi.mocked(userApi.getById).mockResolvedValue({ id: 7, firstName: "Khoa", lastName: "Tran", dateOfBirth: "2000-01-01", email: "khoa@example.com", userType: "INSTRUCTOR", userTypes: ["INSTRUCTOR"], roleIds: [2], departmentIds: [1], specialization: "Java" });
    vi.mocked(userApi.update).mockResolvedValue({ id: 7 });
    const { container } = mount(true);
    expect(await screen.findByRole("heading", { level: 1, name: "Edit User: Khoa Tran" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Instructor/ })).toBeDisabled();
    expect(screen.getByRole("radio", { name: /Trainee/ })).toBeDisabled();
    expect(screen.getByRole("radio", { name: /Staff/ })).toBeDisabled();
    expect(screen.getByLabelText(/Specialization/)).toHaveValue("Java");
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: " Updated " } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(userApi.update).toHaveBeenCalledWith("7", expect.objectContaining({ firstName: "Updated", dateOfBirth: "2000-01-01", specialization: "Java", userType: "INSTRUCTOR", userTypes: ["INSTRUCTOR"], roleIds: [2], departmentIds: [1] })));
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
    let resolve!: (value: { emailTaken: boolean; userCodeTaken: boolean }) => void;
    vi.mocked(userApi.checkAvailability).mockImplementation(() => new Promise(done => { resolve = done; }));
    const { container } = mount();
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: "Khoa" } });
    fireEvent.change(screen.getByLabelText(/Work Email/), { target: { value: "duplicate@example.com" } });
    fireEvent.click(await screen.findByRole("checkbox", { name: /Trainer/ }));
    await waitFor(() => expect(userApi.checkAvailability).toHaveBeenCalled());
    fireEvent.submit(container.querySelector("form")!);
    expect(userApi.create).not.toHaveBeenCalled();
    resolve({ emailTaken: true, userCodeTaken: false });
    await waitFor(() => expect(screen.getByLabelText(/Work Email/)).toHaveAttribute("aria-invalid", "true"));
    expect(screen.getByRole("button", { name: "Create and send invitation" })).toBeDisabled();
    expect(userApi.create).not.toHaveBeenCalled();
  });
  it("maps backend data validation errors on edit without losing the entered values", async () => {
    vi.mocked(userApi.getById).mockResolvedValue({ id: 7, firstName: "Khoa", dateOfBirth: "2000-01-01", email: "khoa@example.com", userType: "STAFF", userTypes: ["STAFF"], roleIds: [2], departmentIds: [1] });
    vi.mocked(userApi.update).mockRejectedValue({ isAxiosError: true, response: { status: 400, data: { message: "Validation failed", data: { firstName: ["Name is invalid"] } } } });
    mount(true);
    await screen.findByRole("heading", { name: /Edit User: Khoa/ });
    fireEvent.change(screen.getByLabelText(/First name/), { target: { value: "Updated" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.getByLabelText(/First name/)).toHaveAttribute("aria-invalid", "true"));
    expect(screen.getByLabelText(/First name/)).toHaveValue("Updated");
    expect(screen.queryByText("User list destination")).not.toBeInTheDocument();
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
