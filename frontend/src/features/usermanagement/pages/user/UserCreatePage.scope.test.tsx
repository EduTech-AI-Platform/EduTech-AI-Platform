import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { FormEvent, ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import UserCreatePage from "./UserCreatePage";

const api = vi.hoisted(() => ({
  userCreate: vi.fn(),
  checkAvailability: vi.fn(),
  getAssignableRoles: vi.fn(),
  getRolePage: vi.fn(),
  getDepartmentTree: vi.fn(),
  getLevelPage: vi.fn(),
  getTrainingClassPage: vi.fn(),
}));

vi.mock("@/features/usermanagement/api", () => ({
  userApi: {
    create: api.userCreate,
    checkAvailability: api.checkAvailability,
    getAssignableRoles: api.getAssignableRoles,
  },
  roleApi: { getPage: api.getRolePage },
  departmentApi: { getTree: api.getDepartmentTree },
  levelApi: { getPage: api.getLevelPage },
}));
vi.mock("@/features/coursemanagement/api/training-class.api", () => ({
  trainingClassApi: { getPage: api.getTrainingClassPage },
}));
vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    hasPermission: () => true,
    hasGlobalPermission: (permission: string) => permission !== "USER_CREATE",
  }),
}));
vi.mock("@/shared/components/form/FormPageScaffold", () => ({
  FormPageScaffold: ({ title, formId, onSubmit, children, actions }: {
    title: string;
    formId: string;
    onSubmit: (event: FormEvent<HTMLFormElement>) => void;
    children: ReactNode;
    actions: ReactNode;
  }) => (
    <main>
      <h1>{title}</h1>
      <form id={formId} onSubmit={onSubmit}>{children}</form>
      <footer>{actions}</footer>
    </main>
  ),
}));
vi.mock("@/shared/components/datatable/modal/form/MultiRelationSelect", () => ({
  MultiRelationSelect: ({ field, value, items, onChange }: {
    field: { label: string };
    value: Array<string | number>;
    items: Array<{ id?: number; name?: string }>;
    onChange: (value: Array<string | number>) => void;
  }) => (
    <label>
      {field.label}
      <input
        aria-label={field.label}
        data-options={items.map((item) => item.name).join(",")}
        value={value.join(",")}
        onChange={(event) => onChange(event.target.value.split(",").filter(Boolean).map(Number))}
      />
    </label>
  ),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function page<T>(content: T[]) {
  return { content, items: content, page: 0, size: 500, totalPages: 1, totalElements: content.length };
}

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/users/create"]}>
        <Routes>
          <Route path="/users/create" element={<UserCreatePage />} />
          <Route path="/users" element={<p>User list destination</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText(/First name/), { target: { value: "Khoa" } });
  fireEvent.change(screen.getByLabelText(/Date of Birth/), { target: { value: "2000-01-01" } });
  fireEvent.change(screen.getByLabelText(/Work Email/), { target: { value: "khoa@example.test" } });
  fireEvent.click((await screen.findAllByRole("checkbox"))[0]);
  await screen.findByText("Email is available");
}

describe("Department Admin user creation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.userCreate.mockResolvedValue({ id: 9 });
    api.checkAvailability.mockResolvedValue({ emailTaken: false, accountTaken: false });
    api.getAssignableRoles.mockResolvedValue([
      { id: 2, name: "Trainee role", description: "Trainee access" },
      { id: 3, name: "Instructor role", description: "Instructor access" },
    ]);
    api.getRolePage.mockResolvedValue(page([{ id: 1, name: "Global admin" }]));
    api.getDepartmentTree.mockResolvedValue([{ id: 11, code: "TEAM-A", name: "Team A", children: [] }]);
    api.getLevelPage.mockResolvedValue(page([]));
    api.getTrainingClassPage.mockResolvedValue(page([]));
  });

  it("loads scoped role options and auto-selects the only assigned department", async () => {
    mount();

    expect(await screen.findByLabelText(/Departments/)).toHaveValue("11");
    expect(screen.getByLabelText(/Departments/)).toHaveAttribute("data-options", "Team A");
    expect(api.getAssignableRoles).toHaveBeenCalledOnce();
    expect(api.getRolePage).not.toHaveBeenCalled();
    expect(screen.getByRole("radio", { name: /Staff/ })).toBeChecked();
    expect(screen.getByText("Trainee role")).toBeInTheDocument();
    expect(screen.getByText("Instructor role")).toBeInTheDocument();
    expect(screen.getByText(/Scoped to your assigned department and sub-departments/)).toBeInTheDocument();
    expect(screen.getByText(/Department admins can only assign non-administrative roles/)).toBeInTheDocument();
  });

  it("blocks submit when the scoped user has no department", async () => {
    mount();
    await fillRequiredFields();
    fireEvent.change(screen.getByLabelText(/Departments/), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Create and send invitation" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Select at least one department in your assigned scope.");
    expect(api.userCreate).not.toHaveBeenCalled();
  });

  it("allows create when optional training-class lookup is forbidden", async () => {
    api.getTrainingClassPage.mockRejectedValue({ response: { status: 403 } });
    mount();
    await fillRequiredFields();
    fireEvent.click(screen.getByRole("radio", { name: /Trainee/ }));
    await waitFor(() => expect(api.getTrainingClassPage).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Create and send invitation" }));

    await waitFor(() => expect(api.userCreate).toHaveBeenCalledWith(expect.objectContaining({
      email: "khoa@example.test",
      roleIds: [2],
      departmentIds: [11],
      userType: "TRAINEE",
    })));
  });
});
