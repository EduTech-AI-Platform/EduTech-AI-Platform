import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PeerReviewAssignmentsContent } from "./PeerReviewAssignmentsPage";
import { createReviewAssignmentPreviewGateway } from "../../api/peer_review_preview.api";

function show(gateway = createReviewAssignmentPreviewGateway()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><PeerReviewAssignmentsContent gateway={gateway} /></QueryClientProvider>);
  return gateway;
}
async function openDetail() { fireEvent.click(await screen.findByRole("button", { name: /Java OOP Assignment/ })); }
async function openCreate() { fireEvent.click(await screen.findByRole("button", { name: "Create review" })); return screen.getByRole("dialog", { name: "Create review" }); }

describe("Assessment review management", () => {
  it("lists assigned assessments and opens their detailed assignments", async () => {
    show();
    expect(await screen.findByRole("heading", { name: "Assessments with review requests" })).toBeInTheDocument();
    expect(screen.queryByText("REV-001")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Java Practice Assignment/ })).not.toBeInTheDocument();
    await openDetail();
    expect(screen.getByRole("heading", { name: "Java OOP Assignment" })).toBeInTheDocument();
    expect(screen.getByText("REV-001")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Assessment list" }));
    expect(screen.queryByText("REV-001")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search assessments"), { target: { value: "missing" } });
    expect(screen.getByText(/No matching assessments/)).toBeInTheDocument();
  });

  it("creates a selected assessment in a modal and navigates to its details", async () => {
    const gateway = show();
    const dialog = await openCreate();
    fireEvent.change(within(dialog).getByLabelText("Assessment to review"), { target: { value: "java-practice" } });
    fireEvent.change(within(dialog).getByLabelText(/Deadline/), { target: { value: "" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create review" }));
    expect(await screen.findByText("Created: 2 assignments")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Java Practice Assignment" })).toBeInTheDocument();
    expect((await gateway.load()).assignments["java-practice"].every(row => row.author.id !== row.reviewer.id && row.dueAt === null)).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Assessment list" }));
    expect(screen.getByRole("button", { name: /Java Practice Assignment/ })).toBeInTheDocument();
  });

  it("does not change the list when cancelling creation and retains failed input", async () => {
    const gateway = show();
    vi.spyOn(gateway, "allocate").mockRejectedValueOnce(new Error("Mất kết nối"));
    let dialog = await openCreate();
    fireEvent.change(within(dialog).getByLabelText("Assessment to review"), { target: { value: "java-practice" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect((await gateway.load()).assignments["java-practice"]).toBeUndefined();
    dialog = await openCreate();
    fireEvent.change(within(dialog).getByLabelText("Assessment to review"), { target: { value: "java-practice" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create review" }));
    expect(await screen.findByText(/Mất kết nối/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Assessment to review")).toHaveValue("java-practice");
    fireEvent.click(within(dialog).getByRole("button", { name: "Create review" }));
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled());
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(await screen.findByText("Created: 2 assignments")).toBeInTheDocument();
  });

  it("validates deadline and submits the rubric bound to the selected assessment", async () => {
    const gateway = show();
    const allocate = vi.spyOn(gateway, "allocate");
    const dialog = await openCreate();
    fireEvent.change(within(dialog).getByLabelText(/Deadline/), { target: { value: "2020-01-01T12:00" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create review" }));
    expect(screen.getByText("The deadline must be in the future.")).toBeInTheDocument();
    expect(allocate).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByLabelText(/Deadline/), { target: { value: "" } });
    expect(within(dialog).queryByLabelText("Version áp dụng")).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText("Rubric đánh giá")).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Create review" }));
    await waitFor(() => expect(allocate).toHaveBeenCalledWith(expect.objectContaining({ rubricId: "java-rubric", versionNumber: 1 })));
    expect(await screen.findByText("Retained: 2 existing assignments")).toBeInTheDocument();
    expect((await gateway.load()).assignments["java-oop"].every(row => row.versionNumber === 1)).toBe(true);
  });

  it("creates SELF and cancels it without cancelling PEER", async () => {
    const gateway = show();
    const dialog = await openCreate();
    fireEvent.click(within(dialog).getByRole("radio", { name: /SELF/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Create review" }));
    expect(await screen.findByText("Created: 2 assignments")).toBeInTheDocument();
    expect((await gateway.load()).assignments["java-oop"].filter(row => row.type === "SELF").every(row => row.author.id === row.reviewer.id)).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Cancel request SELF" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }));
    expect(await screen.findAllByText("Cancelled")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "PEER — Peer review" }));
    expect(screen.getByRole("button", { name: "Cancel request PEER" })).toBeEnabled();
  });

  it("edits deadlines and soft cancels completed reviews from details", async () => {
    const gateway = show(createReviewAssignmentPreviewGateway({ "java-oop-peer-bob": 3 }));
    await openDetail();
    expect(screen.queryByRole("columnheader", { name: "Thao tác" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Edit deadline" }));
    expect(screen.queryByLabelText("Phân công cần sửa hạn")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("New deadline (Optional)"), { target: { value: "2030-12-01T23:59" } });
    fireEvent.click(screen.getByRole("button", { name: "Save deadline" }));
    expect(await screen.findByText("Shared deadline updated for incomplete assignments (demo).")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel request PEER" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }));
    expect(await screen.findAllByText("Cancelled")).toHaveLength(3);
    expect((await gateway.load()).assignments["java-oop"][1].reviewedAnswers).toBe(3);
  });

  it("updates rubric preview and enforces SELF anonymity while retaining PEER configuration", async () => {
    const gateway = show();
    const dialog = await openCreate();
    const anonymous = within(dialog).getByRole("checkbox", { name: /Hide reviewer and author identities/ });
    fireEvent.click(anonymous);
    expect(anonymous).toBeChecked();
    fireEvent.click(within(dialog).getByRole("radio", { name: /SELF/ }));
    expect(anonymous).not.toBeChecked();
    expect(anonymous).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("radio", { name: /PEER/ }));
    expect(anonymous).toBeEnabled();
    fireEvent.click(anonymous);
    fireEvent.change(within(dialog).getByLabelText("Assessment to review"), { target: { value: "java-practice" } });
    expect(within(dialog).getAllByText("4.0 points")).toHaveLength(2);
    fireEvent.click(within(dialog).getByRole("button", { name: "Create review" }));
    expect(await screen.findByText("Created: 2 assignments")).toBeInTheDocument();
    expect(screen.getByText("Double-blind review")).toBeInTheDocument();
    expect((await gateway.load()).assignments["java-practice"].every(row => row.anonymous && row.versionNumber === 2)).toBe(true);
  });

  it("updates every pending assignment of the selected assessment and type", async () => {
    const gateway = show();
    const update = vi.spyOn(gateway, "updateDeadline");
    await openDetail();
    fireEvent.click(screen.getByRole("button", { name: "Edit deadline" }));
    expect(screen.queryByLabelText("Phân công cần sửa hạn")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("New deadline (Optional)"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save deadline" }));
    await waitFor(() => expect(update).toHaveBeenCalledWith(expect.objectContaining({ assessmentId: "java-oop", type: "PEER", expectedVersion: 0, dueAt: null })));
    expect(await screen.findByText("Shared deadline updated for incomplete assignments (demo).")).toBeInTheDocument();
    const rows = (await gateway.load()).assignments["java-oop"];
    expect(rows.find(row => row.author.id === "bob")?.dueAt).toBeNull();
    expect(rows.find(row => row.author.id === "alice")?.dueAt).toBeNull();
  });

  it("shows unconfigured SELF as empty and filters assignment details", async () => {
    show();
    await openDetail();
    fireEvent.click(screen.getByRole("button", { name: "SELF — Self-assessment" }));
    expect(screen.getByText("Review not configured: SELF for this assessment")).toBeInTheDocument();
    expect(screen.queryByText("REV-001")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "PEER — Peer review" }));
    fireEvent.change(screen.getByLabelText("Search assignments"), { target: { value: "missing learner" } });
    expect(screen.queryByText("REV-001")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search assignments"), { target: { value: "" } });
    expect(screen.getByText("REV-001")).toBeInTheDocument();
  });


  it("blocks creation when the assessment rubric binding is missing", async () => {
    const gateway = createReviewAssignmentPreviewGateway();
    const options = await gateway.load();
    options.assessments[0].rubricId = null;
    options.assessments[0].rubricVersionNumber = null;
    vi.spyOn(gateway, "load").mockResolvedValue(options);
    const allocate = vi.spyOn(gateway, "allocate");
    show(gateway);
    const dialog = await openCreate();
    expect(within(dialog).getByText("No valid rubric for this assessment")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Create review" })).toBeDisabled();
    expect(within(dialog).queryByRole("region", { name: "Rubric preview" })).not.toBeInTheDocument();
    expect(allocate).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByLabelText("Assessment to review"), { target: { value: "java-practice" } });
    expect(within(dialog).getByRole("button", { name: "Create review" })).toBeEnabled();
    expect(within(dialog).getAllByText("4.0 points")).toHaveLength(2);
  });

  it("retries failed configuration loading", async () => {
    const gateway = createReviewAssignmentPreviewGateway();
    vi.spyOn(gateway, "load").mockRejectedValueOnce(new Error("Tạm gián đoạn"));
    show(gateway);
    expect(await screen.findByText("Unable to load assignment configuration")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("button", { name: /Java OOP Assignment/ })).toBeInTheDocument();
  });
});
