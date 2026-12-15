import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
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

function createAfterPreview(dialog: HTMLElement) {
  const next = within(dialog).queryByRole("button", { name: "Next" });
  if (next) fireEvent.click(next);
  fireEvent.click(within(dialog).getByRole("button", { name: "Create review" }));
}

describe("Assessment review management", () => {
  it("previews the question rubric one question at a time before the final Create action", async () => {
    const gateway = createReviewAssignmentPreviewGateway();
    const initial = await gateway.load();
    const rubric = initial.rubrics[0];
    initial.assessments[0].questionRubrics = [
      { questionId: "q1", questionOrder: 1, questionContent: "Explain encapsulation", rubric, versionNumber: 1 },
      { questionId: "q2", questionOrder: 2, questionContent: "Compare composition and inheritance", rubric, versionNumber: 2 },
    ];
    gateway.load = async () => structuredClone(initial);
    const allocate = vi.spyOn(gateway, "allocate");
    show(gateway);
    const dialog = await openCreate();
    fireEvent.click(within(dialog).getByRole("button", { name: "Next" }));
    expect(within(dialog).getByText("Question 1 of 2")).toBeInTheDocument();
    expect(within(dialog).getByText("Explain encapsulation")).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Create review" })).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Previous question" })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Next question" }));
    expect(within(dialog).getByText("Question 2 of 2")).toBeInTheDocument();
    expect(within(dialog).getByText("Compare composition and inheritance")).toBeInTheDocument();
    expect(within(dialog).getAllByText(/Meet the requirements and handle all relevant edge cases/)).toHaveLength(2);
    expect(allocate).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Previous question" }));
    expect(within(dialog).getByText("Explain encapsulation")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Next question" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Create review" }));
    await waitFor(() => expect(allocate).toHaveBeenCalledTimes(1));
  });
  it("requires every rubric to be viewed even when jumping directly to the final question", async () => {
    const gateway = createReviewAssignmentPreviewGateway();
    const initial = await gateway.load();
    const rubric = initial.rubrics[0];
    initial.assessments[0].questionRubrics = [1,2,3].map(number => ({ questionId: `q${number}`, questionOrder: number,
      questionContent: `Question content ${number}`, rubric, versionNumber: 1 }));
    gateway.load = async () => structuredClone(initial);
    const allocate = vi.spyOn(gateway, "allocate");
    show(gateway);
    const dialog = await openCreate();
    fireEvent.click(within(dialog).getByRole("button", { name: "Next" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "View rubric for question 3" }));
    expect(within(dialog).getByRole("button", { name: "Create review" })).toBeDisabled();
    expect(within(dialog).getByText("2 of 3 rubrics viewed")).toBeInTheDocument();
    expect(allocate).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "View rubric for question 2" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Next question" }));
    expect(within(dialog).getByRole("button", { name: "Create review" })).toBeEnabled();
    expect(within(dialog).getByRole("table", { name: "Rubric criteria and maximum points" })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Back" }));
    fireEvent.click(within(dialog).getByRole("radio", { name: /SELF/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Next" }));
    expect(within(dialog).getByText("1 of 3 rubrics viewed")).toBeInTheDocument();
  });
  it("restores the selected assessment and review details when returning from Check review", async () => {
    const gateway = createReviewAssignmentPreviewGateway();
    const initial = await gateway.load();
    const assessment = initial.assessments[0];
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><PeerReviewAssignmentsContent gateway={gateway}
      initialSelection={{ assessmentId: assessment.id, type: "PEER", round: 1 }} /></QueryClientProvider>);
    expect(await screen.findByRole("heading", { name: /Review assignment details/ })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Assessment list" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: assessment.title })).toBeInTheDocument();
  });
  it("requires Next and rubric preview before creating and retains fields when going Back", async () => {
    const gateway = show();
    const allocate = vi.spyOn(gateway, "allocate");
    const dialog = await openCreate();
    expect(within(dialog).queryByRole("button", { name: "Create review" })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("region", { name: "Rubric preview" })).not.toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/End date/), { target: { value: "" } });
    fireEvent.click(within(dialog).getByRole("checkbox", { name: /Hide reviewer and author identities/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Next" }));
    expect(allocate).not.toHaveBeenCalled();
    expect(within(dialog).getByRole("region", { name: "Rubric preview" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Create review" })).toBeEnabled();
    expect(within(dialog).queryByLabelText("Assessment to review")).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Back" }));
    expect(within(dialog).getByLabelText(/End date/)).toHaveValue("");
    expect(within(dialog).getByRole("checkbox", { name: /Hide reviewer and author identities/ })).toBeChecked();
    expect(within(dialog).queryByRole("button", { name: "Create review" })).not.toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText("Assessment to review"), { target: { value: "java-practice" } });
    createAfterPreview(dialog);
    expect(await screen.findByText("Created: 2 assignments")).toBeInTheDocument();
    expect(allocate).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ assessmentId: "java-practice", dueAt: null, anonymous: true }));
  });
  it("renders management before creation configuration loads and blocks submit until verified", async () => {
    const gateway = createReviewAssignmentPreviewGateway();
    const initial = await gateway.load();
    let resolveCatalog!: (value: typeof initial) => void;
    gateway.configuration = {
      loadCatalog: vi.fn(() => new Promise<typeof initial>(resolve => { resolveCatalog = resolve; })),
      loadAssessment: vi.fn().mockResolvedValue(initial),
    };
    show(gateway);
    expect(await screen.findByRole("heading", { name: "Assessments with review requests" })).toBeInTheDocument();
    expect(gateway.configuration!.loadCatalog).not.toHaveBeenCalled();
    const dialog = await openCreate();
    expect(within(dialog).getByRole("button", { name: "Next" })).toBeDisabled();
    expect(within(dialog).getByText("Loading review configuration...")).toBeInTheDocument();
    await act(async () => resolveCatalog(initial));
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Next" })).toBeEnabled());
  });
  it("loads choices on demand even when no assessments have assigned reviews", async () => {
    const gateway = createReviewAssignmentPreviewGateway();
    const initial = await gateway.load();
    vi.spyOn(gateway, "load").mockResolvedValue({ assessments: [], rubrics: [], assignments: {} });
    gateway.configuration = { loadCatalog: vi.fn().mockResolvedValue(initial), loadAssessment: vi.fn().mockResolvedValue(initial) };
    show(gateway);
    expect(await screen.findByText("No review requests yet")).toBeInTheDocument();
    const dialog = await openCreate();
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Next" })).toBeEnabled());
    expect(within(dialog).getByLabelText("Assessment to review")).toHaveValue(initial.assessments[0].id);
  });
  it("reloads the management catalog after creating the first review and shows it without a page refresh", async () => {
    const gateway = createReviewAssignmentPreviewGateway();
    const initial = await gateway.load();
    const originalLoad = gateway.load;
    const load = vi.spyOn(gateway, "load").mockResolvedValueOnce({ assessments: [], rubrics: [], assignments: {} })
      .mockImplementation(originalLoad);
    gateway.configuration = { loadCatalog: vi.fn().mockResolvedValue(initial), loadAssessment: vi.fn().mockResolvedValue(initial) };
    show(gateway);
    expect(await screen.findByText("No review requests yet")).toBeInTheDocument();
    const dialog = await openCreate();
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Next" })).toBeEnabled());
    createAfterPreview(dialog);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Create review" })).not.toBeInTheDocument());
    expect(load).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: "Assessment list" }));
    expect(await screen.findByRole("button", { name: /Java OOP Assignment/ })).toBeInTheDocument();
    expect(screen.queryByText("No review requests yet")).not.toBeInTheDocument();
  });
  it("a late response for the previous selection cannot replace the current rubric", async () => {
    const gateway = createReviewAssignmentPreviewGateway();
    const initial = await gateway.load();
    let resolveFirst!: (value: typeof initial) => void;
    gateway.configuration = {
      loadCatalog: vi.fn().mockResolvedValue(initial),
      loadAssessment: vi.fn((id: string) => id === initial.assessments[0].id ? new Promise<typeof initial>(resolve => { resolveFirst = resolve; }) : Promise.resolve(initial)),
    };
    const allocate = vi.spyOn(gateway, "allocate");
    show(gateway);
    const dialog = await openCreate();
    await waitFor(() => expect(gateway.configuration!.loadAssessment).toHaveBeenCalledWith(initial.assessments[0].id));
    fireEvent.change(within(dialog).getByLabelText("Assessment to review"), { target: { value: "java-practice" } });
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Next" })).toBeEnabled());
    await act(async () => resolveFirst({ ...initial, assessments: initial.assessments.filter(item => item.id !== "java-practice") }));
    createAfterPreview(dialog);
    const selected = initial.assessments.find(item => item.id === "java-practice")!;
    await waitFor(() => expect(allocate).toHaveBeenCalledWith(expect.objectContaining({ assessmentId: selected.id, rubricId: selected.rubricId, versionNumber: selected.rubricVersionNumber })));
  });
  it("lists assigned assessments and opens their detailed assignments", async () => {
    show();
    expect(await screen.findByRole("heading", { name: "Assessments with review requests" })).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Java Practice Assignment/ })).not.toBeInTheDocument();
    await openDetail();
    expect(screen.getByRole("heading", { name: "Java OOP Assignment" })).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Assessment list" }));
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search assessments"), { target: { value: "missing" } });
    expect(screen.getByText(/No matching assessments/)).toBeInTheDocument();
  });

  it("creates a selected assessment in a modal and navigates to its details", async () => {
    const gateway = show();
    const dialog = await openCreate();
    fireEvent.change(within(dialog).getByLabelText("Assessment to review"), { target: { value: "java-practice" } });
    fireEvent.change(within(dialog).getByLabelText(/End date/), { target: { value: "" } });
    createAfterPreview(dialog);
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
    createAfterPreview(dialog);
    expect(await screen.findByText(/Mất kết nối/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Back" }));
    expect(within(dialog).getByLabelText("Assessment to review")).toHaveValue("java-practice");
    createAfterPreview(dialog);
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled());
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(await screen.findByText("Created: 2 assignments")).toBeInTheDocument();
  });

  it("validates deadline and submits the rubric bound to the selected assessment", async () => {
    const gateway = show();
    const allocate = vi.spyOn(gateway, "allocate");
    const dialog = await openCreate();
    fireEvent.change(within(dialog).getByLabelText(/End date/), { target: { value: "2020-01-01T12:00" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Next" }));
    expect(screen.getByText("End date must be in the future.")).toBeInTheDocument();
    expect(allocate).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByLabelText(/End date/), { target: { value: "" } });
    expect(within(dialog).queryByLabelText("Version áp dụng")).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText("Rubric đánh giá")).not.toBeInTheDocument();
    createAfterPreview(dialog);
    await waitFor(() => expect(allocate).toHaveBeenCalledWith(expect.objectContaining({ rubricId: "java-rubric", versionNumber: 1 })));
    expect(await screen.findByText("Retained: 2 existing assignments")).toBeInTheDocument();
    expect((await gateway.load()).assignments["java-oop"].every(row => row.versionNumber === 1)).toBe(true);
  });

  it("creates SELF and cancels it without cancelling PEER", async () => {
    const gateway = show();
    const dialog = await openCreate();
    fireEvent.click(within(dialog).getByRole("radio", { name: /SELF/ }));
    createAfterPreview(dialog);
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
    fireEvent.click(screen.getByRole("button", { name: "Edit schedule" }));
    expect(screen.queryByLabelText("Phân công cần sửa hạn")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("End date (Optional)"), { target: { value: "2030-12-01T23:59" } });
    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
    expect(await screen.findByText("Review schedule updated for incomplete assignments (demo).")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel request PEER" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }));
    expect(await screen.findAllByText("Cancelled")).toHaveLength(3);
    expect((await gateway.load()).assignments["java-oop"][1].reviewedAnswers).toBe(3);
  });

  it("creates a new round after cancellation and keeps history read-only", async () => {
    const gateway = show(createReviewAssignmentPreviewGateway({ "java-oop-peer-bob": 3 }));
    await openDetail();
    fireEvent.click(screen.getByRole("button", { name: "Cancel request PEER" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }));
    fireEvent.click(await screen.findByRole("button", { name: "Create new round" }));
    createAfterPreview(screen.getByRole("dialog", { name: "Create review" }));
    expect(await screen.findByText("Created: 2 assignments")).toBeInTheDocument();
    expect(screen.getByLabelText("Review round")).toHaveValue("2");
    expect(screen.getByRole("button", { name: "Cancel request PEER" })).toBeEnabled();
    const rows = (await gateway.load()).assignments["java-oop"];
    expect(rows).toHaveLength(4);
    expect(rows.filter(row => row.roundNumber === 1).every(row => row.status === "CANCELLED")).toBe(true);
    expect(rows.filter(row => row.roundNumber === 2).every(row => row.reviewedAnswers === 0)).toBe(true);
    fireEvent.change(screen.getByLabelText("Review round"), { target: { value: "1" } });
    expect(screen.getByText("Read-only history")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel request PEER" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Edit schedule" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Create new round" })).not.toBeInTheDocument();
    expect(rows.find(row => row.assignmentId === "java-oop-peer-bob")?.reviewedAnswers).toBe(3);
    fireEvent.click(screen.getByRole("button", { name: /Assessment list/ }));
    expect(screen.getByRole("button", { name: /Java OOP Assignment/ })).toHaveTextContent("2 assignments");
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
    fireEvent.click(within(dialog).getByRole("button", { name: "Next" }));
    expect(within(dialog).getAllByText("4.0 pts")).toHaveLength(2);
    createAfterPreview(dialog);
    expect(await screen.findByText("Created: 2 assignments")).toBeInTheDocument();
    expect(screen.getByText("Double-blind review")).toBeInTheDocument();
    expect((await gateway.load()).assignments["java-practice"].every(row => row.anonymous && row.versionNumber === 2)).toBe(true);
  });

  it("updates every pending assignment of the selected assessment and type", async () => {
    const gateway = show();
    const update = vi.spyOn(gateway, "updateDeadline");
    await openDetail();
    fireEvent.click(screen.getByRole("button", { name: "Edit schedule" }));
    expect(screen.queryByLabelText("Phân công cần sửa hạn")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("End date (Optional)"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
    await waitFor(() => expect(update).toHaveBeenCalledWith(expect.objectContaining({ assessmentId: "java-oop", type: "PEER", expectedVersion: 0, dueAt: null })));
    expect(await screen.findByText("Review schedule updated for incomplete assignments (demo).")).toBeInTheDocument();
    const rows = (await gateway.load()).assignments["java-oop"];
    expect(rows.find(row => row.author.id === "bob")?.dueAt).toBeNull();
    expect(rows.find(row => row.author.id === "alice")?.dueAt).toBeNull();
  });

  it("shows unconfigured SELF as empty and filters assignment details", async () => {
    show();
    await openDetail();
    fireEvent.click(screen.getByRole("button", { name: "SELF — Self-assessment" }));
    expect(screen.getByText("Review not configured: SELF for this assessment")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "PEER — Peer review" }));
    fireEvent.change(screen.getByLabelText("Search assignments"), { target: { value: "missing learner" } });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search assignments"), { target: { value: "" } });
    expect(screen.getByRole("table")).toBeInTheDocument();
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
    expect(within(dialog).getByRole("button", { name: "Next" })).toBeDisabled();
    expect(within(dialog).queryByRole("region", { name: "Rubric preview" })).not.toBeInTheDocument();
    expect(allocate).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByLabelText("Assessment to review"), { target: { value: "java-practice" } });
    expect(within(dialog).getByRole("button", { name: "Next" })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Next" }));
    expect(within(dialog).getAllByText("4.0 pts")).toHaveLength(2);
  });

  it("creates an INSTRUCTOR grading request and enables Grade submission before completion", async () => {
    const gateway = createReviewAssignmentPreviewGateway();
    const allocate = vi.spyOn(gateway, "allocate");
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(<QueryClientProvider client={client}><PeerReviewAssignmentsContent gateway={gateway} /></QueryClientProvider>);
    const dialog = await openCreate();
    fireEvent.click(within(dialog).getByRole("radio", { name: "INSTRUCTOR — Instructor grading" }));
    expect(within(dialog).getByLabelText("Anonymous")).toBeDisabled();
    createAfterPreview(dialog);
    await waitFor(() => expect(allocate).toHaveBeenCalledWith(expect.objectContaining({
      assessmentId: "java-oop", type: "INSTRUCTOR", anonymous: false,
    })));
    expect(await screen.findByText("Request Instructor grading (INSTRUCTOR Evaluation)")).toBeInTheDocument();
    view.rerender(<QueryClientProvider client={client}><PeerReviewAssignmentsContent gateway={gateway} live /></QueryClientProvider>);
    const gradeLinks = await screen.findAllByRole("link", { name: "Grade submission" });
    expect(gradeLinks).toHaveLength(2);
    expect(gradeLinks[0]).toHaveAttribute("href", expect.stringContaining("/peer-reviews/instructor/java-oop-instructor-alice"));
  });

  it("uses Assessment detail as the live creation entry point", async () => {
    const gateway = createReviewAssignmentPreviewGateway();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><PeerReviewAssignmentsContent gateway={gateway} live /></QueryClientProvider>);
    await screen.findByRole("heading", { name: "Assessments with review requests" });
    expect(screen.queryByRole("button", { name: "Create review" })).not.toBeInTheDocument();
    await openDetail();
    fireEvent.click(screen.getByRole("button", { name: "SELF — Self-assessment" }));
    expect(screen.getByRole("link", { name: "Open assessment to create review" })).toHaveAttribute("href", "/assessments/java-oop");
    expect(screen.queryByRole("button", { name: "Create review SELF" })).not.toBeInTheDocument();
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

it("limits management rounds to the session supplied by Manage reviews", async () => {
  const gateway = createReviewAssignmentPreviewGateway();
  const options = await gateway.load();
  const row = options.assignments["java-oop"][0];
  options.assignments["java-oop"] = [
    { ...row, candidateGroupId: "morning", sessionName: "Morning session", roundNumber: 1 },
    { ...row, assignmentId: "other-session", candidateGroupId: "afternoon", sessionName: "Afternoon session", roundNumber: 2 },
  ];
  gateway.load = async () => structuredClone(options);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><PeerReviewAssignmentsContent gateway={gateway}
    initialSelection={{ assessmentId: "java-oop", candidateGroupId: "morning", type: "PEER" }} /></QueryClientProvider>);
  const rounds = await screen.findByRole("combobox", { name: "Review round" });
  expect(within(rounds).getAllByRole("option")).toHaveLength(1);
  expect(within(rounds).getByRole("option", { name: "Round 1 · Morning session" })).toBeInTheDocument();
  expect(screen.getByText("Session: Morning session")).toBeInTheDocument();
  expect(screen.queryByText(/Afternoon session/)).not.toBeInTheDocument();
});

it("edits both schedule dates, rejects reversed dates and preserves completed reviews", async () => {
  const gateway = createReviewAssignmentPreviewGateway({ "java-oop-peer-bob": 3 });
  const before = (await gateway.load()).assignments["java-oop"].find(row => row.status === "SUBMITTED");
  const update = vi.spyOn(gateway, "updateDeadline");
  show(gateway);
  await openDetail();
  fireEvent.click(screen.getByRole("button", { name: "Edit schedule" }));
  fireEvent.change(screen.getByLabelText("Opening date (Optional)"), { target: { value: "2030-12-02T10:00" } });
  fireEvent.change(screen.getByLabelText("End date (Optional)"), { target: { value: "2030-12-01T10:00" } });
  fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
  expect(screen.getByText("End date must be after the opening date.")).toBeInTheDocument();
  expect(update).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("End date (Optional)"), { target: { value: "2030-12-03T10:00" } });
  fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
  await screen.findByText("Review schedule updated for incomplete assignments (demo).");
  const rows = (await gateway.load()).assignments["java-oop"];
  expect(rows.filter(row => row.status !== "SUBMITTED").every(row => row.opensAt === new Date("2030-12-02T10:00").toISOString() && row.dueAt === new Date("2030-12-03T10:00").toISOString())).toBe(true);
  expect(rows.find(row => row.status === "SUBMITTED")).toMatchObject({ opensAt: before?.opensAt, dueAt: before?.dueAt, reviewedAnswers: before?.reviewedAnswers });
  fireEvent.click(screen.getByRole("button", { name: "Edit schedule" }));
  expect(screen.getByLabelText("Opening date (Optional)")).toHaveValue("2030-12-02T10:00");
  expect(screen.getByLabelText("End date (Optional)")).toHaveValue("2030-12-03T10:00");
});

it("prefills Edit schedule with dates saved when the review was created", async () => {
  const gateway = createReviewAssignmentPreviewGateway();
  const options = await gateway.load();
  const opening = new Date("2030-12-01T10:00").toISOString();
  const end = new Date("2030-12-03T18:00").toISOString();
  options.assignments["java-oop"] = options.assignments["java-oop"].map(row => ({ ...row, opensAt: opening, dueAt: end }));
  gateway.load = async () => structuredClone(options);
  show(gateway);
  await openDetail();
  fireEvent.click(screen.getByRole("button", { name: "Edit schedule" }));
  expect(screen.getByLabelText("Opening date (Optional)")).toHaveValue("2030-12-01T10:00");
  expect(screen.getByLabelText("End date (Optional)")).toHaveValue("2030-12-03T18:00");
});
