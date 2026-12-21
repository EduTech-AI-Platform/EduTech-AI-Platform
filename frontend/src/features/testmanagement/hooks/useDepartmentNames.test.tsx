import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { departmentApi } from "@/features/usermanagement/api/department.api";
import { useDepartmentNames } from "./useDepartmentNames";

const viewer = vi.hoisted(() => ({ email: "instructor@example.com" }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ user: { email: viewer.email } }) }));
vi.mock("@/features/usermanagement/api/department.api", () => ({ departmentApi: { getTree: vi.fn() } }));

function Names({ ids, enabled = true }: { ids: (number | null)[]; enabled?: boolean }) {
  const { departmentName } = useDepartmentNames(enabled);
  return <ul>{ids.map((id, index) => <li key={index}>{departmentName(id)}</li>)}</ul>;
}

function mount(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  viewer.email = "instructor@example.com";
  vi.mocked(departmentApi.getTree).mockResolvedValue([
    { id: 1, code: "IT", name: "Information Technology", children: [
      { id: 5, code: "JAVA", name: "Java Training", parentId: 1, children: [] },
    ] },
  ]);
});
afterEach(cleanup);

it("resolves both root and nested department names without displaying their IDs", async () => {
  mount(<Names ids={[1, 5, 999, null]} />);
  expect(await screen.findByText("Information Technology")).toBeInTheDocument();
  expect(screen.getByText("Java Training")).toBeInTheDocument();
  expect(screen.getByText("Department unavailable")).toBeInTheDocument();
  expect(screen.getByText("Not specified")).toBeInTheDocument();
  for (const id of ["1", "5", "999"]) expect(screen.queryByText(id, { exact: true })).not.toBeInTheDocument();
});

it("shares one directory request between consumers", async () => {
  mount(<><Names ids={[1]} /><Names ids={[5]} /></>);
  expect(await screen.findByText("Java Training")).toBeInTheDocument();
  expect(screen.getByText("Information Technology")).toBeInTheDocument();
  expect(departmentApi.getTree).toHaveBeenCalledTimes(1);
});

it("shows an explicit unavailable state when the directory cannot be loaded", async () => {
  vi.mocked(departmentApi.getTree).mockRejectedValue(new Error("Directory unavailable"));
  mount(<Names ids={[123]} />);
  expect(screen.getByText("Loading department...")).toBeInTheDocument();
  expect(await screen.findByText("Department unavailable")).toBeInTheDocument();
  expect(screen.queryByText("123", { exact: true })).not.toBeInTheDocument();
});

it("does not fetch the directory when there is no data to display", () => {
  mount(<Names ids={[null]} enabled={false} />);
  expect(screen.getByText("Not specified")).toBeInTheDocument();
  expect(departmentApi.getTree).not.toHaveBeenCalled();
});

it("does not reuse another account's cached department names", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(<QueryClientProvider client={client}><Names ids={[1]} /></QueryClientProvider>);
  expect(await screen.findByText("Information Technology")).toBeInTheDocument();
  viewer.email = "another-instructor@example.com";
  vi.mocked(departmentApi.getTree).mockResolvedValue([{ id: 1, code: "ENG", name: "Engineering", children: [] }]);
  view.rerender(<QueryClientProvider client={client}><Names ids={[1]} /></QueryClientProvider>);
  await waitFor(() => expect(screen.getByText("Engineering")).toBeInTheDocument());
  expect(screen.queryByText("Information Technology")).not.toBeInTheDocument();
  expect(departmentApi.getTree).toHaveBeenCalledTimes(2);
});
