import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, vi, expect, beforeEach } from "vitest";
import { SessionReviewActions } from "./SessionReviewActions";
import { candidateGroupApi } from "../../api/candidateGroup.api";
import { inviteLinkApi } from "../../api/inviteLink.api";
import { assessmentApi } from "../../api/assessment.api";
vi.mock("../../api/inviteLink.api", () => ({ inviteLinkApi: { participants: vi.fn() } }));
vi.mock("../../api/candidateGroup.api", () => ({ candidateGroupApi: { close: vi.fn() } }));
vi.mock("../../api/assessment.api", () => ({ assessmentApi: { getById: vi.fn() } }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ hasPermission: () => true }) }));
vi.mock("./AssessmentCreateReviewAction", () => ({ AssessmentCreateReviewAction: ({ candidateGroupId }: { candidateGroupId: string }) => <div>Review for {candidateGroupId}</div> }));
function show(phase: string, active = true) { return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SessionReviewActions assessmentId="assessment" groupId="morning" name="Morning session" phase={phase} active={active} /></QueryClientProvider>); }
beforeEach(() => { vi.clearAllMocks(); vi.mocked(inviteLinkApi.participants).mockResolvedValue([]); });
describe("Session review actions", () => {
  it.each(["UPCOMING", "ONGOING"])("keeps both review buttons visible and disabled for %s sessions", phase => {
    show(phase);
    expect(screen.getByRole("button", { name: "Create review" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Manage reviews" })).toBeDisabled();
    expect(assessmentApi.getById).not.toHaveBeenCalled();
  });
  it("keeps both review buttons visible for an inactive session", () => {
    show("ENDED", false);
    expect(screen.getByRole("button", { name: "Create review" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Manage reviews" })).toBeDisabled();
    expect(assessmentApi.getById).not.toHaveBeenCalled();
  });
  it("keeps both review buttons visible while loading assessment information", () => {
    vi.mocked(assessmentApi.getById).mockReturnValue(new Promise(() => {}));
    show("ENDED");
    expect(screen.getByRole("button", { name: "Create review" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Manage reviews" })).toBeDisabled();
    expect(screen.getByRole("status", { name: "Loading review availability" })).toBeInTheDocument();
  });
  it("keeps both review buttons visible when assessment loading fails", async () => {
    vi.mocked(assessmentApi.getById).mockRejectedValue(new Error("Unavailable"));
    show("ENDED");
    await screen.findByRole("button", { name: "Retry review availability" });
    expect(screen.getByRole("button", { name: "Create review" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Manage reviews" })).toBeDisabled();
  });
  it("requires confirmation before closing and never closes merely by opening the dialog", async () => {
    vi.mocked(candidateGroupApi.close).mockResolvedValue();
    show("ONGOING");
    fireEvent.click(screen.getByRole("button", { name: "Close session early" }));
    expect(candidateGroupApi.close).not.toHaveBeenCalled();
    expect(screen.getByText(/Answers already saved/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: /^Close session$/ })).toBeEnabled());
    expect(screen.getByRole("group", { name: "Submitted" })).toHaveTextContent("0");
    fireEvent.click(screen.getByRole("button", { name: /^Close session$/ }));
    await waitFor(() => expect(candidateGroupApi.close).toHaveBeenCalledExactlyOnceWith("morning"));
    expect(assessmentApi.getById).not.toHaveBeenCalled();
  });
  it("offers only the ended session to review and no early close", async () => {
    vi.mocked(assessmentApi.getById).mockResolvedValue({ id: "assessment" } as Awaited<ReturnType<typeof assessmentApi.getById>>);
    show("ENDED");
    expect(await screen.findByText("Review for morning")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close session early" })).not.toBeInTheDocument();
  });
});
