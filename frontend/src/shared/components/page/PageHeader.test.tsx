import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PageHeader } from "./PageHeader";

describe("PageHeader", () => {
    it("exposes one heading, description, back control, status and caller-owned actions", () => {
        const create = vi.fn();
        render(<PageHeader title="Users" description="Manage user accounts."
            leading={<button aria-label="Back to users">Back</button>} badge={<span>Global scope</span>}
            meta={<span>Applies to the selected department</span>}
            actions={<button>Import users</button>} primaryAction={<button onClick={create}>Create user</button>} />);
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        expect(screen.getByRole("heading", { name: "Users" })).toBeInTheDocument();
        expect(screen.getByText("Manage user accounts.")).toBeInTheDocument();
        expect(screen.getByText("Applies to the selected department")).toBeInTheDocument();
        expect(screen.getByRole("group", { name: "Users actions" })).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Create user" }));
        expect(create).toHaveBeenCalledOnce();
        expect(screen.getByRole("button", { name: "Back to users" })).toBeInTheDocument();
    });
    it("does not render empty description or action regions", () => {
        const { container } = render(<PageHeader title="Audit Log" />);
        expect(screen.queryByRole("group")).not.toBeInTheDocument();
        expect(container.querySelector(".app-page-header__description")).not.toBeInTheDocument();
    });
});
