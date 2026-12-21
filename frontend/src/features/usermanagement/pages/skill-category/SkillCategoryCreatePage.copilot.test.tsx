import { skillCategoryApi } from "@/features/usermanagement/api";
import { CopilotProvider, useCopilot } from "@/shared/components/copilot/CopilotContext";
import type { CopilotPendingDraft } from "@/shared/components/copilot/copilot.types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect, type ReactNode } from "react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SkillCategoryCreatePage from "./SkillCategoryCreatePage";

const access = vi.hoisted(() => ({ canCreate: true }));

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    hasPermission: (permission: string) => permission === "SKILL_CATEGORY_CREATE" && access.canCreate,
  }),
}));

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

type PublishDraft = (draft: CopilotPendingDraft) => void;

function DraftPublisher({ register }: { register: (publish: PublishDraft) => void }) {
  const { setPendingDraft } = useCopilot();
  useEffect(() => register(setPendingDraft), [register, setPendingDraft]);
  return <Link to="/skill-categories/create">Open category form</Link>;
}

function mount(path: string) {
  let publish!: PublishDraft;
  const register = (setter: PublishDraft) => { publish = setter; };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <CopilotProvider>
          <DraftPublisher register={register} />
          <Routes>
            <Route path="/skill-categories/create" element={<SkillCategoryCreatePage />} />
            <Route path="/skill-categories/:id/edit" element={<SkillCategoryCreatePage />} />
            <Route path="/skill-categories" element={<p>Categories destination</p>} />
          </Routes>
        </CopilotProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return () => act(() => publish({
    id: "category",
    actionId: "CREATE_SKILL_CATEGORY",
    targetRoute: "/skill-categories/create",
    openMode: "page",
    fields: { id: 7, name: "Platform Engineering", description: "Cloud infrastructure", isActive: false },
    createdAt: Date.now(),
  }));
}

const nameInput = () => screen.getByPlaceholderText(/Enter category name/);
const descriptionInput = () => screen.getByPlaceholderText(/Enter a brief description/);

function assertNoMutations() {
  expect(skillCategoryApi.create).not.toHaveBeenCalled();
  expect(skillCategoryApi.update).not.toHaveBeenCalled();
  expect(skillCategoryApi.delete).not.toHaveBeenCalled();
}

beforeEach(() => {
  access.canCreate = true;
  vi.spyOn(skillCategoryApi, "getById").mockResolvedValue({
    id: 7, name: "Existing category", description: "Existing description", isActive: false,
  });
  vi.spyOn(skillCategoryApi, "create").mockResolvedValue({ id: 8 });
  vi.spyOn(skillCategoryApi, "update").mockResolvedValue({ id: 7 });
  vi.spyOn(skillCategoryApi, "delete").mockResolvedValue(undefined);
});

afterEach(() => vi.restoreAllMocks());

describe("SkillCategoryCreatePage Copilot drafts", () => {
  it("prefills and highlights a category draft on Create and creates only after manual submission", async () => {
    const publish = mount("/skill-categories");
    publish();
    fireEvent.click(screen.getByRole("link", { name: "Open category form" }));

    expect(await screen.findByText("Prefilled by AI Copilot — Review before creating")).toBeInTheDocument();
    expect(nameInput()).toHaveValue("Platform Engineering");
    expect(descriptionInput()).toHaveValue("Cloud infrastructure");
    expect(nameInput().closest('[data-copilot-prefilled="true"]')).not.toBeNull();
    expect(descriptionInput().closest('[data-copilot-prefilled="true"]')).not.toBeNull();
    assertNoMutations();

    fireEvent.click(screen.getByRole("button", { name: "Create Category" }));
    expect(await screen.findByText("Categories destination")).toBeInTheDocument();
    expect(skillCategoryApi.create).toHaveBeenCalledExactlyOnceWith({
      name: "Platform Engineering", description: "Cloud infrastructure", isActive: true,
    });
    expect(skillCategoryApi.update).not.toHaveBeenCalled();
    expect(skillCategoryApi.delete).not.toHaveBeenCalled();
  });

  it("leaves the existing Edit form alone and holds the draft for the Create route", async () => {
    const publish = mount("/skill-categories/7/edit");
    await waitFor(() => expect(nameInput()).toHaveValue("Existing category"));
    publish();
    expect(nameInput()).toHaveValue("Existing category");
    expect(descriptionInput()).toHaveValue("Existing description");
    expect(screen.queryByText(/Prefilled by AI Copilot/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Open category form" }));
    await waitFor(() => expect(nameInput()).toHaveValue("Platform Engineering"));
    expect(screen.getByRole("button", { name: "Create Category" })).toBeInTheDocument();
    assertNoMutations();
  });

  it("does not prefill without SKILL_CATEGORY_CREATE permission", () => {
    access.canCreate = false;
    const publish = mount("/skill-categories/create");
    publish();
    expect(nameInput()).toHaveValue("");
    expect(descriptionInput()).toHaveValue("");
    expect(screen.queryByText(/Prefilled by AI Copilot/)).not.toBeInTheDocument();
    assertNoMutations();
  });
});
