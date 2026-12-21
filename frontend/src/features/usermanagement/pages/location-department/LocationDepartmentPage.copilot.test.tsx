import { departmentApi, locationApi } from "@/features/usermanagement/api";
import { CopilotProvider, useCopilot } from "@/shared/components/copilot/CopilotContext";
import type { CopilotPendingDraft } from "@/shared/components/copilot/copilot.types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useEffect, type ReactNode } from "react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LocationDepartmentPage from "./LocationDepartmentPage";

const access = vi.hoisted(() => ({ locationCreate: true, departmentCreate: true }));
const toastInfo = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast: { info: toastInfo, success: vi.fn(), error: vi.fn() } }));
vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    access: null,
    hasPermission: (permission: string) => permission === "LOCATION_CREATE" ? access.locationCreate : permission === "DEPARTMENT_CREATE" ? access.departmentCreate : true,
    hasAnyPermission: () => true,
    hasGlobalPermission: () => true,
  }),
}));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
vi.mock("@/features/usermanagement/pages/location-department/components/DepartmentImportAction", () => ({ DepartmentImportAction: () => null }));

function page<T>(content: T[]) { return { content, items: content, page: 0, size: 10, totalPages: 1, totalElements: content.length }; }
type PublishDraft = (draft: CopilotPendingDraft) => void;
function DraftPublisher({ register }: { register: (publish: PublishDraft) => void }) {
  const { setPendingDraft } = useCopilot();
  useEffect(() => register(setPendingDraft), [register, setPendingDraft]);
  return null;
}
function mount(initialPath = "/location-department") {
  let publish!: PublishDraft;
  let id = 0;
  const register = (setter: PublishDraft) => { publish = setter; };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[initialPath]}><CopilotProvider><DraftPublisher register={register} /><Routes>
    <Route path="/dashboard" element={<Link to="/location-department">Open organization</Link>} />
    <Route path="/location-department" element={<LocationDepartmentPage />} />
  </Routes></CopilotProvider></MemoryRouter></QueryClientProvider>);
  return (actionId: string, fields: Record<string, unknown>) => act(() => publish({ id: String(++id), actionId, targetRoute: "/location-department", openMode: "modal", fields, createdAt: Date.now() }));
}
beforeEach(() => {
  access.locationCreate = true; access.departmentCreate = true;
  vi.spyOn(locationApi, "getPage").mockResolvedValue(page([{ id: 5, locationCode: "HN-01", locationName: "Hanoi Campus", address: "Hoa Lac" }]) as never);
  vi.spyOn(locationApi, "create").mockResolvedValue({ id: 6 } as never);
  vi.spyOn(locationApi, "update").mockResolvedValue({ id: 6 } as never);
  vi.spyOn(locationApi, "delete").mockResolvedValue(undefined);
  vi.spyOn(departmentApi, "getPage").mockResolvedValue(page([]) as never);
  vi.spyOn(departmentApi, "getTree").mockResolvedValue([]);
  vi.spyOn(departmentApi, "getParentOptions").mockResolvedValue(page([]) as never);
  vi.spyOn(departmentApi, "create").mockResolvedValue({ id: 9 } as never);
  vi.spyOn(departmentApi, "update").mockResolvedValue({ id: 9 } as never);
});
afterEach(() => vi.restoreAllMocks());

describe("LocationDepartmentPage Copilot drafts", () => {
  it("consumes CREATE_LOCATION draft, opens LocationModal in Create mode, prefills and highlights fields, and submits via locationApi.create (not update)", async () => {
    const publish = mount("/dashboard");
    publish("CREATE_LOCATION", { id: 999, locationCode: "HN-01", locationName: "Hanoi Campus", address: "Hoa Lac" });
    fireEvent.click(screen.getByRole("link", { name: "Open organization" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Create Location" })).toBeInTheDocument();
    for (const [name, value] of [["locationCode", "HN-01"], ["locationName", "Hanoi Campus"], ["address", "Hoa Lac"]]) {
      const input = dialog.querySelector(`[name="${name}"]`)!;
      expect(input).toHaveValue(value);
      expect(input).toHaveAttribute("data-copilot-prefilled", "true");
    }
    expect(locationApi.create).not.toHaveBeenCalled();
    expect(locationApi.update).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Create Location" }));
    await waitFor(() => expect(locationApi.create).toHaveBeenCalledOnce());
    expect(locationApi.update).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Add new location" }));
    const reopened = await screen.findByRole("dialog");
    expect(reopened.querySelector('[name="locationCode"]')).toHaveValue("");
    expect(reopened.querySelector('[name="locationName"]')).not.toHaveAttribute("data-copilot-prefilled", "true");
    expect(locationApi.create).toHaveBeenCalledOnce();
  });

  it("consumes CREATE_DEPARTMENT draft with locationId, auto-selects location, opens Department FormModal in Create mode, prefills fields, and submits via departmentApi.create", async () => {
    const publish = mount();
    publish("CREATE_DEPARTMENT", { id: 999, password: "blocked", confirmPassword: "blocked", code: "DEV1", name: "Backend Team", locationId: 5, description: "Core APIs" });
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Create Department" })).toBeInTheDocument();
    for (const [name, value] of [["code", "DEV1"], ["name", "Backend Team"], ["description", "Core APIs"]]) {
      const input = dialog.querySelector(`[name="${name}"]`)!;
      expect(input).toHaveValue(value);
      expect(input.closest("[data-copilot-prefilled='true']")).not.toBeNull();
    }
    await waitFor(() => expect(dialog.querySelector('[name="locationId"]')).toBeTruthy());
    expect(departmentApi.create).not.toHaveBeenCalled();
    expect(departmentApi.update).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: /Create|Save/ }));
    await waitFor(() => expect(departmentApi.create).toHaveBeenCalledOnce());
    expect(departmentApi.update).not.toHaveBeenCalled();
    expect(vi.mocked(departmentApi.create).mock.calls[0][0]).toMatchObject({ locationId: 5, code: "DEV1", name: "Backend Team" });
    expect(vi.mocked(departmentApi.create).mock.calls[0][0]).not.toHaveProperty("id");
    expect(vi.mocked(departmentApi.create).mock.calls[0][0]).not.toHaveProperty("password");
    expect(vi.mocked(departmentApi.create).mock.calls[0][0]).not.toHaveProperty("confirmPassword");
  });

  it("defers a locationless department draft on route arrival until the locations query resolves to one location", async () => {
    toastInfo.mockClear();
    let resolveLocations!: (value: never) => void;
    vi.mocked(locationApi.getPage).mockImplementation(
      () => new Promise((resolve) => { resolveLocations = resolve as (value: never) => void; }) as never,
    );

    const publish = mount("/dashboard");
    publish("CREATE_DEPARTMENT", { code: "OPS", name: "Operations", description: "Shared services" });
    fireEvent.click(screen.getByRole("link", { name: "Open organization" }));
    await waitFor(() => expect(locationApi.getPage).toHaveBeenCalledOnce());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await act(async () => {
      resolveLocations(page([{ id: 5, locationCode: "HN-01", locationName: "Hanoi Campus" }]) as never);
    });

    const dialog = await screen.findByRole("dialog");
    expect(screen.getByText("Departments in Hanoi Campus (HN-01)")).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: "Create Department" })).toBeInTheDocument();
    for (const [name, value] of [["code", "OPS"], ["name", "Operations"], ["description", "Shared services"]]) {
      const input = dialog.querySelector('[name="' + name + '"]')!;
      expect(input).toHaveValue(value);
      expect(input.closest("[data-copilot-prefilled='true']")).not.toBeNull();
    }
    expect(toastInfo).not.toHaveBeenCalled();
    expect(departmentApi.create).not.toHaveBeenCalled();
    expect(departmentApi.update).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: /Create|Save/ }));
    await waitFor(() => expect(departmentApi.create).toHaveBeenCalledOnce());
    expect(departmentApi.update).not.toHaveBeenCalled();
    expect(vi.mocked(departmentApi.create).mock.calls[0][0]).toMatchObject({ locationId: 5, code: "OPS", name: "Operations" });
  });

  it("consumes CREATE_DEPARTMENT without locationId when multiple locations exist: prompts user to pick a location and opens prefilled Create modal once a location is clicked", async () => {
    vi.mocked(locationApi.getPage).mockResolvedValue(page([{ id: 5, locationCode: "HN", locationName: "Hanoi" }, { id: 6, locationCode: "HCM", locationName: "Ho Chi Minh" }]) as never);
    const publish = mount();
    publish("CREATE_DEPARTMENT", { code: "DEV1", name: "Backend Team", description: "Core APIs" });
    await waitFor(() => expect(toastInfo).toHaveBeenCalledWith("Select a location on the left to continue creating this department."));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(await screen.findByText("Hanoi"));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.querySelector('[name="code"]')).toHaveValue("DEV1");
    expect(dialog.querySelector('[name="name"]')).toHaveValue("Backend Team");
    expect(departmentApi.create).not.toHaveBeenCalled();
    expect(departmentApi.update).not.toHaveBeenCalled();
  });

  it("ignores CREATE_LOCATION / CREATE_DEPARTMENT draft when caller lacks LOCATION_CREATE / DEPARTMENT_CREATE permission", async () => {
    access.locationCreate = false; access.departmentCreate = false;
    const publish = mount();
    publish("CREATE_LOCATION", { locationCode: "NOPE", locationName: "Unauthorized" });
    publish("CREATE_DEPARTMENT", { code: "NOPE", name: "Unauthorized" });
    expect(await screen.findByText("Please select a location from the left panel")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(locationApi.create).not.toHaveBeenCalled();
    expect(departmentApi.create).not.toHaveBeenCalled();
  });

  it("uses the full-height department workspace without the page's reserved bottom padding", async () => {
    mount();
    const page = await screen.findByRole("heading", { name: "Location & Department" });
    expect(page.closest(".um-location-department-page")).toHaveClass("app-page");
  });
});
