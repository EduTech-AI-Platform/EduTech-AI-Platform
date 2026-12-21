import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { UserMoreActions } from "./UserMoreActions";

vi.mock("@/features/usermanagement/pages/user/UserImportActions", () => ({
  UserInvitationAction: ({ showLabel }: { showLabel?: boolean }) => <button>{showLabel ? "Resend invitation" : "Invitation icon"}</button>,
  UserUnlockAction: ({ showLabel }: { showLabel?: boolean }) => <button>{showLabel ? "Unlock account" : "Unlock icon"}</button>,
}));
vi.mock("@/features/usermanagement/components/user-sessions/UserSessionsAction", () => ({
  UserSessionsAction: () => <button>Sessions</button>,
}));
vi.mock("@/features/usermanagement/components/account-state/UserAccountStateAction", () => ({
  UserAccountStateAction: () => <button>Account state</button>,
}));

describe("UserMoreActions", () => {
  it("keeps secondary actions out of the row and opens an accessible panel for the correct user", () => {
    render(<UserMoreActions user={{ id: 2, email: "trainee@example.test" }} />);
    expect(screen.queryByRole("button", { name: "Sessions" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "More actions for trainee@example.test" }));
    expect(screen.getByRole("dialog", { name: "Manage user" })).toBeInTheDocument();
    expect(screen.getByText("trainee@example.test")).toBeInTheDocument();
    for (const name of ["Resend invitation", "Unlock account", "Sessions", "Account state"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("does not activate the table row and restores focus after Escape", async () => {
    const onRowClick = vi.fn();
    render(<div onClick={onRowClick}><UserMoreActions user={{ id: 3, email: "staff@example.test" }} /></div>);
    const trigger = screen.getByRole("button", { name: "More actions for staff@example.test" });
    trigger.focus();
    fireEvent.click(trigger);
    expect(onRowClick).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});
