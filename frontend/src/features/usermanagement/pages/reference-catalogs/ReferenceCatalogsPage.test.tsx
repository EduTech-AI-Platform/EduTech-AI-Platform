import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import ReferenceCatalogsPage from "./ReferenceCatalogsPage";

vi.mock("@/shared/components/page/PageScaffold", () => ({
  PageScaffold: ({ title, children }: { title: string; children: ReactNode }) => <main><h1>{title}</h1>{children}</main>,
}));
vi.mock("@/shared/hooks/useCurrentAccess", () => ({
  useCurrentAccess: () => ({
    data: {
      menuGroups: [{
        id: 1,
        name: "User Management",
        modules: [{ id: 1, title: "Skills", url: "/skills", requiredPermissionCode: "SKILL_READ" }],
      }],
    },
    isPending: false,
    isError: false,
  }),
}));
vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({ hasPermission: (permission: string) => permission === "SKILL_READ" }),
}));

describe("ReferenceCatalogsPage", () => {
  it("only lists catalog screens the server placed in the current access menu", () => {
    render(<MemoryRouter><ReferenceCatalogsPage /></MemoryRouter>);

    expect(screen.getByRole("link", { name: "Skills" })).toHaveAttribute("href", "/skills");
    expect(screen.queryByRole("link", { name: /Locations & Departments/ })).not.toBeInTheDocument();
  });
});
