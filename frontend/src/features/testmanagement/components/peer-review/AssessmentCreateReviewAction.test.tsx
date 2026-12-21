import { render, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AxiosError } from "axios";
import { AssessmentCreateReviewAction } from "./AssessmentCreateReviewAction";
import { assessmentApi } from "../../api/assessment.api";
import { createReviewAssignmentHttpGateway, loadCandidateReviewAssignments, type CandidateReviewAssignment } from "../../api/peer_review_http.api";

vi.mock("../../api/assessment.api", () => ({ assessmentApi: { getReviewAvailability: vi.fn() } }));
vi.mock("../../api/peer_review_http.api", () => ({ createReviewAssignmentHttpGateway: vi.fn(), loadCandidateReviewAssignments: vi.fn() }));
const assessment = { id: "owned-assessment", title: "Owned submitted assessment", departmentId: 122, isActive: true, type: "ESSAY" as const, banks: [] };
const options = { assessments: [{ ...assessment, learners: [], rubricId: "rubric", rubricVersionNumber: 1 }],
  rubrics: [{ id: "rubric", name: "Question rubric", versions: [{ number: 1, criteria: [{ id: "criterion", name: "Correctness", description: "Accurate answer", maxScore: 10 }] }] }], assignments: {} };
let allocate: ReturnType<typeof vi.fn>;
let loadAssessment: ReturnType<typeof vi.fn>;
let loadCatalog: ReturnType<typeof vi.fn>;
function Location() { const location = useLocation(); return <div data-testid="location">{location.pathname}{location.search}</div>; }
function show(selectedAssessment: Parameters<typeof AssessmentCreateReviewAction>[0]["assessment"] = assessment,
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(<QueryClientProvider client={client}>
    <MemoryRouter initialEntries={["/assessments/owned-assessment"]}><AssessmentCreateReviewAction candidateGroupId="session-one" sessionName="Morning session" assessment={selectedAssessment} /><Location /></MemoryRouter>
  </QueryClientProvider>);
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(loadCandidateReviewAssignments).mockResolvedValue([]);
  allocate = vi.fn().mockResolvedValue({ assignments: [{ candidateGroupId: "session-one", type: "SELF", roundNumber: 2 }], createdCount: 2 });
  loadAssessment = vi.fn().mockResolvedValue(options);
  loadCatalog = vi.fn();
  vi.mocked(createReviewAssignmentHttpGateway).mockReturnValue({ allocate, configuration: { loadAssessment, loadCatalog } } as unknown as ReturnType<typeof createReviewAssignmentHttpGateway>);
});
describe("Create review from assessment detail", () => {
  it("allows one eligible student to create SELF or INSTRUCTOR reviews, but not PEER", async () => {
    vi.mocked(assessmentApi.getReviewAvailability).mockResolvedValue({ hasSubmittedAttempts: true, eligibleSubmissionCount: 1 });
    show();
    const trigger = screen.getByRole("button", { name: "Create review" });
    await waitFor(() => expect(trigger).toBeEnabled());
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Create review" });
    const peer = await within(dialog).findByRole("radio", { name: /PEER/ });
    expect(peer).toBeDisabled();
    expect(peer).toHaveAccessibleDescription("Peer review requires at least two students with eligible submitted work in this session.");
    expect(within(dialog).getByRole("radio", { name: /SELF/ })).toBeChecked();
    expect(within(dialog).getByRole("radio", { name: /INSTRUCTOR/ })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole("radio", { name: /INSTRUCTOR/ }));
    expect(within(dialog).getByRole("radio", { name: /INSTRUCTOR/ })).toBeChecked();
    fireEvent.click(within(dialog).getByRole("radio", { name: /SELF/ }));
    expect(within(dialog).getByRole("radio", { name: /SELF/ })).toBeChecked();
    fireEvent.click(within(dialog).getByRole("button", { name: "Next" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Create review" }));
    await waitFor(() => expect(allocate).toHaveBeenCalledWith(expect.objectContaining({ type: "SELF", candidateGroupId: "session-one" })));
  });
  it("enables PEER when the session has two eligible students", async () => {
    vi.mocked(assessmentApi.getReviewAvailability).mockResolvedValue({ hasSubmittedAttempts: true, eligibleSubmissionCount: 2 });
    show();
    await waitFor(() => expect(screen.getByRole("button", { name: "Create review" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Create review" }));
    expect(await screen.findByRole("radio", { name: /PEER/ })).toBeEnabled();
  });
  it("immediately marks past opening and end dates invalid before the user selects Next", async () => {
    vi.mocked(assessmentApi.getReviewAvailability).mockResolvedValue({ hasSubmittedAttempts: true, eligibleSubmissionCount: 2 });
    show();
    const trigger = screen.getByRole("button", { name: "Create review" });
    await waitFor(() => expect(trigger).toBeEnabled());
    fireEvent.click(trigger);
    await waitFor(() => expect(screen.getByRole("button", { name: "Next" })).toBeEnabled());
    const opening = screen.getByLabelText(/Opening date/);
    const end = screen.getByLabelText(/End date/);
    fireEvent.change(opening, { target: { value: "2000-10-26T11:37" } });
    fireEvent.change(end, { target: { value: "2000-10-27T11:37" } });
    expect(opening).toHaveAttribute("aria-invalid", "true");
    expect(end).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Opening date must be in the future. Leave blank to open immediately.")).toBeInTheDocument();
    expect(screen.getByText("End date must be in the future.")).toBeInTheDocument();
    expect(allocate).not.toHaveBeenCalled();
    fireEvent.change(opening, { target: { value: "" } });
    fireEvent.change(end, { target: { value: "" } });
    expect(opening).toHaveAttribute("aria-invalid", "false");
    expect(end).toHaveAttribute("aria-invalid", "false");
  });
  it("keeps creation disabled for a quiz-only assessment, even with cached submitted work", async () => {
    vi.mocked(assessmentApi.getReviewAvailability).mockResolvedValue({ hasSubmittedAttempts: true, eligibleSubmissionCount: 2 });
    vi.mocked(loadCandidateReviewAssignments).mockResolvedValue([existing("PEER")]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = show(assessment, client);
    await waitFor(() => expect(screen.getByRole("button", { name: "Create review" })).toBeEnabled());
    view.unmount();
    show({ ...assessment, type: "QUIZ", contentTypes: ["QUIZ"] }, client);
    await waitFor(() => expect(screen.getByRole("button", { name: "Manage reviews" })).toBeEnabled());
    expect(screen.getByRole("button", { name: "Create review" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Create review" })).toHaveAttribute("title", "Reviews require essay or coding questions. Multiple-choice questions are graded automatically.");
    fireEvent.click(screen.getByRole("button", { name: "Create review" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(assessmentApi.getReviewAvailability).toHaveBeenCalledTimes(1);
  });
  it.each(["ESSAY", "CODING"] as const)("enables review creation for quiz plus %s content", async type => {
    vi.mocked(assessmentApi.getReviewAvailability).mockResolvedValue({ hasSubmittedAttempts: true, eligibleSubmissionCount: 2 });
    show({ ...assessment, type: "MIXED", contentTypes: ["QUIZ", type] });
    await waitFor(() => expect(screen.getByRole("button", { name: "Create review" })).toBeEnabled());
  });
  it("uses selected essay questions even when the legacy assessment label says QUIZ", async () => {
    vi.mocked(assessmentApi.getReviewAvailability).mockResolvedValue({ hasSubmittedAttempts: true, eligibleSubmissionCount: 2 });
    show({ ...assessment, type: "QUIZ", banks: [{ bankId: "bank", bankName: "Mixed", questionCount: 1, easyCount: 1, mediumCount: 0, hardCount: 0,
      questions: [{ id: "essay", type: "ESSAY", revisionNumber: 1, difficulty: "EASY", content: "Explain OOP", points: 10 }] }] });
    await waitFor(() => expect(screen.getByRole("button", { name: "Create review" })).toBeEnabled());
  });
  it("explains why creation is disabled when no submitted work is available", async () => {
    vi.mocked(assessmentApi.getReviewAvailability).mockResolvedValue({ hasSubmittedAttempts: false, eligibleSubmissionCount: 0 });
    show();
    await waitFor(() => expect(assessmentApi.getReviewAvailability).toHaveBeenCalledWith(assessment.id,122,"session-one"));
    expect(screen.getByRole("button", { name: "Create review" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Manage reviews" })).toBeDisabled();
    expect(await screen.findByText("No submitted work is available for review in this session.")).toBeInTheDocument();
  });
  it("locks the current assessment, keeps PEER/SELF configuration and navigates to created round", async () => {
    vi.mocked(assessmentApi.getReviewAvailability).mockResolvedValue({ hasSubmittedAttempts: true, eligibleSubmissionCount: 2 });
    show();
    const trigger = screen.getByRole("button", { name: "Create review" });
    await waitFor(() => expect(trigger).toBeEnabled());
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Create review" });
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Next" })).toBeEnabled());
    expect(within(dialog).queryByLabelText("Assessment to review")).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Opening date/)).toHaveValue("");
    expect(within(dialog).getByLabelText(/End date/)).toHaveValue("");
    expect(loadAssessment).toHaveBeenCalledWith(assessment.id);
    expect(loadCatalog).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("radio", { name: /SELF/ }));
    fireEvent.change(within(dialog).getByLabelText(/Opening date/), { target: { value: "2099-01-02T10:00" } });
    fireEvent.change(within(dialog).getByLabelText(/End date/), { target: { value: "2099-01-01T10:00" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Next" }));
    expect(within(dialog).getByText("End date must be after the opening date.")).toBeInTheDocument();
    expect(allocate).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByLabelText(/End date/), { target: { value: "2099-01-03T10:00" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Next" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Create review" }));
    await waitFor(() => expect(allocate).toHaveBeenCalledWith(expect.objectContaining({ assessmentId: assessment.id, candidateGroupId: "session-one", type: "SELF", opensAt: new Date("2099-01-02T10:00").toISOString(), dueAt: new Date("2099-01-03T10:00").toISOString() })));
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/peer-reviews/assignments?assessmentId=owned-assessment&candidateGroupId=session-one&type=SELF&round=2"));
  });
});

it.each([403, 404, 503])("shows an availability HTTP %s error instead of silently hiding creation, and supports retry", async status => {
  const failure = new AxiosError("Request failed");
  failure.response = { status, data: { message: "Review availability request failed." } } as AxiosError["response"];
  vi.mocked(assessmentApi.getReviewAvailability).mockRejectedValueOnce(failure).mockResolvedValue({ hasSubmittedAttempts: true, eligibleSubmissionCount: 2 });
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("Review availability request failed.");
  expect(screen.getByRole("button", { name: "Create review" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Retry review availability" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Create review" })).toBeEnabled());
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("refreshes a negative availability result after a submission becomes available", async () => {
  vi.mocked(assessmentApi.getReviewAvailability).mockResolvedValueOnce({ hasSubmittedAttempts: false, eligibleSubmissionCount: 0 }).mockResolvedValue({ hasSubmittedAttempts: true, eligibleSubmissionCount: 2 });
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Retry review availability" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Create review" })).toBeEnabled());
});

const existing = (type: "PEER" | "SELF" | "INSTRUCTOR", group = "session-one", status = "ASSIGNED"): CandidateReviewAssignment => ({
  assignmentId: `${group}-${type}`, assessmentId: assessment.id, candidateGroupId: group, submissionId: "attempt", type, roundNumber: 1,
  progress: { status, totalAnswers: 3, reviewedAnswers: 0 } as CandidateReviewAssignment["progress"],
});
it("links to this session and disables only its existing non-cancelled review types", async () => {
  vi.mocked(assessmentApi.getReviewAvailability).mockResolvedValue({ hasSubmittedAttempts: true, eligibleSubmissionCount: 2 });
  vi.mocked(loadCandidateReviewAssignments).mockResolvedValue([existing("PEER"), existing("SELF", "other-session"), existing("INSTRUCTOR", "session-one", "CANCELLED")]);
  show();
  const manage = await screen.findByRole("button", { name: "Manage reviews" });
  await waitFor(() => expect(manage).toBeEnabled());
  fireEvent.click(manage);
  expect(screen.getByTestId("location")).toHaveTextContent("/peer-reviews/assignments?assessmentId=owned-assessment&candidateGroupId=session-one&type=PEER");
  fireEvent.click(screen.getByRole("button", { name: "Create review" }));
  const dialog = screen.getByRole("dialog");
  await within(dialog).findByRole("radio", { name: /PEER/ });
  expect(within(dialog).getByRole("radio", { name: /PEER/ })).toBeDisabled();
  expect(within(dialog).getByRole("radio", { name: /SELF/ })).toBeChecked();
  expect(within(dialog).getByRole("radio", { name: /INSTRUCTOR/ })).toBeEnabled();
});
it("disables creation after every review type exists", async () => {
  vi.mocked(assessmentApi.getReviewAvailability).mockResolvedValue({ hasSubmittedAttempts: true, eligibleSubmissionCount: 2 });
  vi.mocked(loadCandidateReviewAssignments).mockResolvedValue([existing("PEER"), existing("SELF"), existing("INSTRUCTOR")]);
  show();
  await screen.findByRole("button", { name: "Manage reviews" });
  await waitFor(() => expect(screen.getByRole("button", { name: "Manage reviews" })).toBeEnabled());
  expect(screen.getByRole("button", { name: "Create review" })).toBeDisabled();
});
it("blocks creation if existing review types cannot be loaded", async () => {
  vi.mocked(assessmentApi.getReviewAvailability).mockResolvedValue({ hasSubmittedAttempts: true, eligibleSubmissionCount: 2 });
  vi.mocked(loadCandidateReviewAssignments).mockRejectedValue(new Error("Unavailable"));
  show();
  await screen.findByRole("button", { name: "Retry review types" });
  expect(screen.getByRole("button", { name: "Create review" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Manage reviews" })).toBeDisabled();
});

it("shows a circular loading animation until the form is ready", async () => {
  vi.mocked(assessmentApi.getReviewAvailability).mockResolvedValue({ hasSubmittedAttempts: true, eligibleSubmissionCount: 2 });
  let finish!: (value: typeof options) => void;
  loadAssessment.mockReturnValue(new Promise<typeof options>(resolve => { finish = resolve; }));
  show();
  const trigger = await screen.findByRole("button", { name: "Create review" });
  await waitFor(() => expect(trigger).toBeEnabled());
  fireEvent.click(trigger);
  const loading = await screen.findByRole("status", { name: "Loading review configuration" });
  expect(loading).toHaveAttribute("aria-busy", "true");
  expect(loading.querySelector("svg")).toHaveClass("animate-spin", "motion-reduce:animate-none");
  expect(screen.queryByRole("radiogroup", { name: "Review type" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  finish(options);
  await screen.findByRole("radiogroup", { name: "Review type" });
  expect(screen.queryByRole("status", { name: "Loading review configuration" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
});
