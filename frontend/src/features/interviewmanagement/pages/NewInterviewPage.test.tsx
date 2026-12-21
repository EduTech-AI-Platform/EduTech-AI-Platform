import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { interviewApi } from "../api/interview.api";
import { demoInterviewApi } from "../api/demo/interview.demo.api";
import { examPolicyApi } from "@/features/testmanagement/api/exam-policy.api";
import { interviewTemplateApi } from "@/features/testmanagement/api/interview-template.api";
import NewInterviewPage from "./NewInterviewPage";

vi.mock("../api/interview.api", async importOriginal => ({
    ...await importOriginal<typeof import("../api/interview.api")>(), isDemoMode: false,
}));
vi.mock("@/features/testmanagement/hooks/useAssessmentDepartments", () => ({
    useAssessmentDepartments: () => ({ tenantOptions: [{ id: 3, name: "Engineering" }], departmentsQuery: {} }),
}));

function openPage() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><NewInterviewPage /></MemoryRouter></QueryClientProvider>);
}

beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(interviewTemplateApi, "pressureProfiles").mockResolvedValue([
        { id: "standard", code: "STANDARD", name: "Standard", silencePromptSeconds: 8, answerLimitSeconds: 120, maxQuestionRepeats: 1 },
        { id: "relaxed", code: "RELAXED", name: "Relaxed", silencePromptSeconds: 12, answerLimitSeconds: 180, maxQuestionRepeats: 2 },
    ]);
    vi.spyOn(interviewApi, "getAiSettings").mockResolvedValue({ ownKeys: [], systemKeys: [{ configured: true }] } as Awaited<ReturnType<typeof demoInterviewApi.getAiSettings>>);
});

it("requires an active rubric and includes its selection in the invitation request", async () => {
    vi.spyOn(interviewApi, "listInterviewRubrics").mockResolvedValue([{ id: "rubric-one", title: "Backend interview", criteriaCount: 2, version: 3, targetLevel: "FRESHER" }]);
    const create = vi.spyOn(interviewApi, "createInterview").mockImplementation(() => new Promise(() => {}));
    openPage();
    fireEvent.change(screen.getByLabelText("Candidate name"), { target: { value: "Candidate" } });
    fireEvent.change(screen.getByLabelText("Candidate email"), { target: { value: "candidate@example.com" } });
    fireEvent.change(screen.getByLabelText("Position"), { target: { value: "Java developer" } });
    await screen.findByRole("option", { name: "Backend interview (2 criteria)" });
    expect(screen.getByRole("button", { name: "Send invitation" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Interview rubric"), { target: { value: "rubric-one" } });
    fireEvent.click(screen.getByRole("button", { name: "Send invitation" }));
    await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ departmentId: 3, interviewMode: "ASSESSMENT", pressureProfileId: "standard", rubricId: "rubric-one", enterprise: true, expectedRubricVersion: 3, targetLevel: "FRESHER", candidateEmail: "candidate@example.com", voiceProvider: "GEMINI", avatarProvider: "AUDIO_ORB", durationMinutes: 15 })));
});

it("sends the selected Interview policy configuration version, not the parent policy version", async () => {
    const policy = { id: "rule", name: "Candidate replay", departmentId: 3, status: "ACTIVE", isActive: true, version: 31, ownerScope: "PERSONAL", targetType: "INTERVIEW" } as const;
    vi.spyOn(examPolicyApi, "getAll").mockResolvedValue({ content: [policy], totalPages: 1, size: 25, totalElements: 1 });
    vi.spyOn(examPolicyApi, "getById").mockResolvedValue({ ...policy, configuration: {
        id: "config", policyId: policy.id, version: 5, revisionNumber: 1, state: "DRAFT",
        rules: [{ type: "INTERVIEW_RECORDING", config: { saveAudioRecording: true, saveVideoRecording: true, allowCandidateReplay: true } }],
    } });
    vi.spyOn(interviewApi, "listInterviewRubrics").mockResolvedValue([{ id: "rubric-one", title: "Backend interview", criteriaCount: 2, version: 3, targetLevel: "FRESHER" }]);
    const create = vi.spyOn(interviewApi, "createInterview").mockImplementation(() => new Promise(() => {}));
    openPage();
    fireEvent.change(screen.getByLabelText("Candidate name"), { target: { value: "Candidate" } });
    fireEvent.change(screen.getByLabelText("Candidate email"), { target: { value: "candidate@example.com" } });
    fireEvent.change(screen.getByLabelText("Position"), { target: { value: "Java developer" } });
    await screen.findByRole("option", { name: "Backend interview (2 criteria)" });
    fireEvent.change(screen.getByLabelText("Interview rubric"), { target: { value: "rubric-one" } });
    expect(examPolicyApi.getAll).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Interview policy"), { target: { value: "" } });
    expect(screen.getByRole("button", { name: "Send invitation" })).toBeDisabled();
    await screen.findByRole("option", { name: "Candidate replay" });
    fireEvent.change(screen.getByLabelText("Interview policy"), { target: { value: "rule" } });
    await screen.findByText(/Candidate replay for 7 days/);
    fireEvent.click(screen.getByRole("button", { name: "Send invitation" }));
    await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ policyVersionId: "config", expectedPolicyVersion: 5 })));
});

it("offers premium voice independently from the free orb and sends the selected combination", async () => {
    vi.spyOn(interviewApi, "listInterviewRubrics").mockResolvedValue([{ id: "rubric-one", title: "Backend", criteriaCount: 2, version: 3, targetLevel: "FRESHER" }]);
    const create = vi.spyOn(interviewApi, "createInterview").mockImplementation(() => new Promise(() => {}));
    openPage();
    fireEvent.change(screen.getByLabelText("Candidate name"), { target: { value: "Candidate" } });
    fireEvent.change(screen.getByLabelText("Candidate email"), { target: { value: "candidate@example.com" } });
    fireEvent.change(screen.getByLabelText("Position"), { target: { value: "Java developer" } });
    await screen.findByRole("option", { name: "Backend (2 criteria)" });
    fireEvent.change(screen.getByLabelText("Interview rubric"), { target: { value: "rubric-one" } });
    await screen.findByRole("option", { name: "Relaxed" });
    fireEvent.change(screen.getByLabelText("Interviewer style"), { target: { value: "relaxed" } });
    expect(screen.getByText(/Supportive/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Interview purpose"), { target: { value: "MOCK_INTERVIEW" } });
    fireEvent.click(screen.getByRole("button", { name: "Use 5 minutes" }));
    expect(screen.getByLabelText("Duration (minutes)")).toHaveValue(5);
    fireEvent.change(screen.getByLabelText("Voice"), { target: { value: "ELEVENLABS" } });
    expect(screen.queryByLabelText("Visual style")).not.toBeInTheDocument();
    expect(screen.getByText(/ElevenLabs reserves/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send invitation" }));
    await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ interviewMode: "COACHING", durationMinutes: 5, pressureProfileId: "relaxed", voiceProvider: "ELEVENLABS", avatarProvider: "AUDIO_ORB" })));
});

it("keeps invitation disabled when the rubric library fails and offers retry", async () => {
    vi.spyOn(interviewApi, "listInterviewRubrics").mockRejectedValue(new Error("Unavailable"));
    openPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Interview rubrics could not be loaded");
    expect(screen.getByRole("button", { name: "Send invitation" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
});


it("collects duration and guide topics instead of a fixed interview question count", async () => {
    vi.spyOn(interviewApi, "listInterviewRubrics").mockResolvedValue([{ id: "rubric-one", title: "Backend", criteriaCount: 2, version: 3, targetLevel: "FRESHER" }]);
    const create = vi.spyOn(interviewApi, "createInterview").mockImplementation(() => new Promise(() => {}));
    openPage();
    fireEvent.change(screen.getByLabelText("Candidate name"), { target: { value: "Candidate" } });
    fireEvent.change(screen.getByLabelText("Candidate email"), { target: { value: "candidate@example.com" } });
    fireEvent.change(screen.getByLabelText("Position"), { target: { value: "Java developer" } });
    await screen.findByRole("option", { name: "Backend (2 criteria)" });
    fireEvent.change(screen.getByLabelText("Interview rubric"), { target: { value: "rubric-one" } });
    fireEvent.change(screen.getByLabelText("Guide topics"), { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText("Duration (minutes)"), { target: { value: "15" } });
    expect(screen.queryByText("Maximum number of questions")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send invitation" }));
    await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ questionCount: 3, durationMinutes: 15 })));
});
