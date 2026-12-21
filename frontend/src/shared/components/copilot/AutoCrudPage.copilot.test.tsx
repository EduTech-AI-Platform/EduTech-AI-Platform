import {
  departmentApi,
  levelApi,
  roleApi,
  skillApi,
  skillCategoryApi,
  userApi,
  userManagementListApi,
} from "@/features/usermanagement/api";
import { entityConfig as levelConfig } from "@/features/usermanagement/crud-configs/level.config";
import { entityConfig as skillConfig } from "@/features/usermanagement/crud-configs/skill.config";
import { entityConfig as userConfig } from "@/features/usermanagement/crud-configs/user.config";
import { AutoCrudPage } from "@/shared/components/crud/AutoCrudPage";
import { FormModal } from "@/shared/components/datatable/modal/form/FormModal";
import type { EntityConfig } from "@/shared/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useEffect, type ReactNode } from "react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CopilotPendingDraft } from "./copilot.types";
import { CopilotProvider, useCopilot } from "./CopilotContext";

const access = vi.hoisted(() => ({ canCreateSkill: true }));

vi.mock("@/shared/hooks/usePermissions", () => {
  const hasPermission = (permission: string) => permission !== "SKILL_CREATE" || access.canCreateSkill;
  return {
    usePermissions: () => ({
      activeRole: "ADMIN",
      hasPermission,
      hasAnyPermission: (permissions: string[]) => permissions.some(hasPermission),
      hasAllPermissions: (permissions: string[]) => permissions.every(hasPermission),
    }),
  };
});

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

function page<T>(content: T[] = []) {
  return {
    content,
    items: content,
    page: 0,
    size: 10,
    totalPages: 1,
    totalElements: content.length,
    hasNext: false,
    hasPrevious: false,
  };
}

type PublishDraft = (draft: CopilotPendingDraft) => void;

function DraftPublisher({ register }: { register: (publish: PublishDraft) => void }) {
  const { setPendingDraft } = useCopilot();
  useEffect(() => register(setPendingDraft), [register, setPendingDraft]);
  return null;
}

function renderPage(entity: EntityConfig, initialPath = entity.path) {
  let publish!: PublishDraft;
  const register = (setter: PublishDraft) => { publish = setter; };
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <CopilotProvider>
          <DraftPublisher register={register} />
          <Routes>
            <Route path="/" element={<Link to={entity.path}>Open destination</Link>} />
            <Route path={entity.path} element={<AutoCrudPage entity={entity} />} />
          </Routes>
        </CopilotProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return (draft: Omit<CopilotPendingDraft, "createdAt" | "id">) =>
    act(() => publish({ ...draft, id: draft.actionId, createdAt: Date.now() }));
}

function assertNoMutations(api: { create: unknown; update: unknown; delete: unknown }) {
  expect(api.create).not.toHaveBeenCalled();
  expect(api.update).not.toHaveBeenCalled();
  expect(api.delete).not.toHaveBeenCalled();
}

beforeEach(() => {
  access.canCreateSkill = true;
  vi.spyOn(departmentApi, "getPage").mockResolvedValue(page());
  vi.spyOn(levelApi, "getPage").mockResolvedValue(page());
  vi.spyOn(roleApi, "getPage").mockResolvedValue(page());
  vi.spyOn(skillApi, "getPage").mockResolvedValue(page());
  vi.spyOn(skillCategoryApi, "getPage").mockResolvedValue(page([{ id: 7, name: "Cloud" }]));
  vi.spyOn(userApi, "getPage").mockResolvedValue(page());
  vi.spyOn(userManagementListApi, "getPage").mockResolvedValue(page());
});

afterEach(() => vi.restoreAllMocks());

describe("Copilot drafts in AutoCrudPage", () => {
  it("opens the Skill Create sheet from a pending draft and only creates on Save", async () => {
    vi.spyOn(skillApi, "create").mockResolvedValue({ id: 8 });
    vi.spyOn(skillApi, "update").mockResolvedValue({ id: 8 });
    vi.spyOn(skillApi, "delete").mockResolvedValue(undefined);

    const publish = renderPage(skillConfig, "/");
    publish({
      actionId: "CREATE_SKILL",
      targetRoute: "/skills",
      openMode: "modal",
      fields: { code: "K8S", name: "Kubernetes" },
    });
    fireEvent.click(screen.getByRole("link", { name: "Open destination" }));

    const dialog = within(await screen.findByRole("dialog", { name: "Create Skill" }));
    expect(dialog.getByLabelText("Code")).toHaveValue("K8S");
    expect(dialog.getByLabelText("Skill Name")).toHaveValue("Kubernetes");
    expect(dialog.getByLabelText("Code").closest("[data-copilot-prefilled]")).toHaveAttribute("data-copilot-prefilled", "true");
    expect(dialog.queryByRole("button", { name: /voice input/i })).not.toBeInTheDocument();
    assertNoMutations(skillApi);

    // The draft omits the required category, so the reviewer selects it before saving.
    const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = vi.fn();
    try {
      fireEvent.click(dialog.getByRole("combobox", { name: "Category" }));
      fireEvent.click(await screen.findByRole("option", { name: "Cloud" }));
    } finally {
      HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
    }
    fireEvent.click(dialog.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(skillApi.create).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      code: "K8S", name: "Kubernetes", categoryId: "7",
    }));
    expect(skillApi.update).not.toHaveBeenCalled();
    expect(skillApi.delete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    const nextDialog = within(screen.getByRole("dialog", { name: "Create Skill" }));
    expect(nextDialog.getByLabelText("Code")).toHaveValue("");
    expect(nextDialog.getByLabelText("Code").closest("[data-copilot-prefilled]")).toBeNull();
    expect(nextDialog.getByLabelText("Skill Name")).toHaveValue("");
  });

  it("prefills the Skill category and clears the draft on Cancel without saving", async () => {
    vi.spyOn(skillApi, "create").mockResolvedValue({ id: 8 });
    vi.spyOn(skillApi, "update").mockResolvedValue({ id: 8 });
    vi.spyOn(skillApi, "delete").mockResolvedValue(undefined);

    const publish = renderPage(skillConfig);
    publish({
      actionId: "CREATE_SKILL",
      targetRoute: "/skills",
      openMode: "modal",
      fields: { code: "K8S", name: "Kubernetes", categoryId: 7 },
    });

    const dialog = within(await screen.findByRole("dialog", { name: "Create Skill" }));
    const category = dialog.getByRole("combobox", { name: "Category" });
    await waitFor(() => expect(category).toHaveTextContent("Cloud"));
    expect(category.closest("[data-copilot-prefilled]")).toHaveAttribute("data-copilot-prefilled", "true");

    fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    assertNoMutations(skillApi);

    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    const nextDialog = within(screen.getByRole("dialog", { name: "Create Skill" }));
    expect(nextDialog.getByLabelText("Code")).toHaveValue("");
    expect(nextDialog.getByRole("combobox", { name: "Category" })).toHaveTextContent("Select category...");
  });

  it("receives a User Level draft on the already mounted route and switches an open Edit sheet to Create", async () => {
    vi.mocked(levelApi.getPage).mockResolvedValue(page([{
      id: 3, code: "JUNIOR", name: "Junior", type: "ENGINEERING", description: "Current level", isActive: true,
    }]));
    vi.spyOn(levelApi, "create").mockResolvedValue({ id: 4 });
    vi.spyOn(levelApi, "update").mockResolvedValue({ id: 3 });
    vi.spyOn(levelApi, "delete").mockResolvedValue(undefined);

    const publish = renderPage(levelConfig);
    const heading = screen.getByRole("heading", { name: "User Levels" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    const editDialog = within(screen.getByRole("dialog", { name: "Edit User Level" }));
    expect(editDialog.getByLabelText("Code")).toHaveValue("JUNIOR");

    const fields = {
      code: "SENIOR", name: "Senior", type: "ENGINEERING", description: "Draft description", isActive: false,
    };
    publish({
      actionId: "CREATE_USER_LEVEL",
      targetRoute: "/user-levels",
      openMode: "modal",
      fields,
    });

    expect(screen.getByText("User Levels", { selector: "h1" })).toBe(heading);
    const dialog = within(await screen.findByRole("dialog", { name: "Create User Level" }));
    expect(dialog.getByLabelText("Code")).toHaveValue("SENIOR");
    expect(dialog.getByLabelText("Name")).toHaveValue("Senior");
    expect(dialog.getByLabelText("Description")).toHaveValue("Draft description");
    expect(dialog.getByLabelText("Type")).toHaveValue("ENGINEERING");
    expect(dialog.getByRole("switch", { name: "Status" })).not.toBeChecked();
    assertNoMutations(levelApi);

    fireEvent.click(dialog.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(levelApi.create).toHaveBeenCalledExactlyOnceWith(fields);
    expect(levelApi.update).not.toHaveBeenCalled();
    expect(levelApi.delete).not.toHaveBeenCalled();
  });

  it("populates the User search box from a pending SEARCH_USERS draft", async () => {
    const publish = renderPage(userConfig, "/");
    publish({
      actionId: "SEARCH_USERS",
      targetRoute: "/users",
      openMode: "search",
      fields: { query: "Nguyen" },
    });
    fireEvent.click(screen.getByRole("link", { name: "Open destination" }));

    expect(screen.getByPlaceholderText("Search...")).toHaveValue("Nguyen");
    await waitFor(() => expect(userManagementListApi.getPage).toHaveBeenCalledWith(
      expect.any(Object), "Nguyen", expect.any(Object),
    ));
  });

  it("requires create permission before opening a draft", async () => {
    access.canCreateSkill = false;
    vi.spyOn(skillApi, "create").mockResolvedValue({ id: 8 });
    vi.spyOn(skillApi, "update").mockResolvedValue({ id: 8 });
    vi.spyOn(skillApi, "delete").mockResolvedValue(undefined);

    const publish = renderPage(skillConfig);
    publish({
      actionId: "CREATE_SKILL",
      targetRoute: "/skills",
      openMode: "modal",
      fields: { code: "K8S", name: "Kubernetes", categoryId: 7 },
    });

    expect(await screen.findByRole("heading", { name: "Skills" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    assertNoMutations(skillApi);
  });
});

it("highlights the prefilled editable fields and omits the legacy modal Voice input button", () => {
  const onSubmit = vi.fn();
  const schema = {
    entityName: "skill",
    idField: "id",
    fields: [
      { name: "code", label: "Code", type: "text", voice: true },
      { name: "name", label: "Name", type: "text", defaultValue: "Default skill" },
      { name: "id", label: "ID", type: "number", editable: false },
    ],
  };

  render(<FormModal open initial={null} onClose={vi.fn()} schema={schema} onSubmit={onSubmit}
    prefill={{ code: "K8S", id: 999, other: "ignored" }} prefilledFields={["code", "id", "other"]} />);

  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByLabelText("Code")).toHaveValue("K8S");
  expect(dialog.getByLabelText("Code").closest("[data-copilot-prefilled]")).toHaveAttribute("data-copilot-prefilled", "true");
  expect(dialog.getByLabelText("Name")).toHaveValue("Default skill");
  expect(dialog.getByLabelText("Name").closest("[data-copilot-prefilled]")).toBeNull();
  expect(dialog.queryByRole("button", { name: /voice input/i })).not.toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();

  fireEvent.click(dialog.getByRole("button", { name: "Save" }));
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ code: "K8S", name: "Default skill" });
});
