import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, it, vi } from "vitest";
import RubricManagementPreviewPage from "./RubricManagementPreviewPage";

const gateway = vi.hoisted(() => {
  const rubric = {
    id: "r-1", kind: "INTERVIEW", owner: "me", shared: false, archived: false, usage: [],
    versions: [{ number: 1, title: "Backend", description: "", date: "2026-12-11", author: "Teacher", authorId: 5,
      criteria: [{ id: "c-1", name: "Java", description: "Independent reasoning", points: "10", targetLevel: "INTERN" }] }],
  };
  return { live: true, supportsArchive: true, save: vi.fn().mockResolvedValue(rubric),
    list: vi.fn().mockResolvedValue([rubric]), get: vi.fn().mockResolvedValue(rubric) };
});
vi.mock("../../api/rubric_http.api", () => ({ createRubricHttpGateway: () => gateway }));
vi.mock("@/shared/auth/context/RoleSwitchContext", () => ({ useRoleSwitch: () => ({ activeRole: "INSTRUCTOR" }) }));
vi.mock("@/shared/auth/context/AuthContext", () => ({ useAuth: () => ({ user: { token: `header.${btoa(JSON.stringify({ uid: 5 }))}.signature` } }) }));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

it("allows a server-authorized rubric editor when the JWT omits the department claim", async () => {
  render(<MemoryRouter initialEntries={["/rubrics/r-1/edit"]}><Routes>
    <Route path="/rubrics/:rubricId/edit" element={<RubricManagementPreviewPage />} />
  </Routes></MemoryRouter>);
  expect(await screen.findByLabelText("Target competence level")).toHaveValue("INTERN");
  expect(gateway.get).toHaveBeenCalledWith("r-1");
  expect(gateway.list).not.toHaveBeenCalled();
  expect(screen.queryByText(/Your account has no department/)).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save new version" })).toBeEnabled();
  fireEvent.change(screen.getByLabelText("Target competence level"), { target: { value: "TEAM_LEAD" } });
  fireEvent.click(screen.getByRole("button", { name: "Save new version" }));
  await waitFor(() => expect(gateway.save).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ criteria: [expect.objectContaining({ targetLevel: "TEAM_LEAD" })] })));
});
