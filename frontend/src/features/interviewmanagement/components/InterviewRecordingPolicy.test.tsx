import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { examPolicyApi } from "@/features/testmanagement/api/exam-policy.api";
import type { ExamPolicy } from "@/features/testmanagement/types/exam-policy";
import { useInterviewRecordingPolicy } from "../hooks/useInterviewRecordingPolicy";
import { InterviewRecordingPolicy } from "./InterviewRecordingPolicy";

const agreementPolicy: ExamPolicy = {
    id: "agreement", name: "Interview agreement", targetType: "INTERVIEW", departmentId: 3,
    status: "ACTIVE", isActive: true, version: 31, ownerScope: "PERSONAL",
    configuration: {
        id: "agreement-version", policyId: "agreement", version: 5, revisionNumber: 1, state: "DRAFT",
        rules: [{ type: "CANDIDATE_AGREEMENT", config: { text: "I agree to the interview rules." } }],
    },
};

function wrapper({ children }: { children: ReactNode }) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => vi.restoreAllMocks());

it("requests Interview policies on every page and excludes Quiz, archived and other-department policies", async () => {
    const getAll = vi.spyOn(examPolicyApi, "getAll").mockImplementation(async params => ({
        content: params.page === 0 ? [
            { ...agreementPolicy, id: "quiz", name: "Quiz recording", targetType: "QUIZ" },
            { ...agreementPolicy, id: "archived", name: "Archived agreement", status: "ARCHIVED" },
            { ...agreementPolicy, id: "other", name: "Other department", departmentId: 4 },
        ] : [agreementPolicy], totalPages: 2, size: 25, totalElements: 4,
    }));
    render(<InterviewRecordingPolicy departmentId={3} policyId="" onChange={vi.fn()} loading={false} />, { wrapper });
    fireEvent.click(await screen.findByRole("button", { name: "Load more policies" }));
    await screen.findByRole("option", { name: "Interview agreement" });
    expect(getAll.mock.calls.map(([params]) => params)).toEqual([
        { targetType: "INTERVIEW", departmentId: 3, page: 0, size: 25, sort: "name,asc" },
        { targetType: "INTERVIEW", departmentId: 3, page: 1, size: 25, sort: "name,asc" },
    ]);
    for (const name of ["Quiz recording", "Archived agreement", "Other department"]) {
        expect(screen.queryByRole("option", { name })).not.toBeInTheDocument();
    }
});

it.each([true, false])("allows an Interview policy without recording (agreement=%s) and shows no recording", async hasAgreement => {
    const policy = { ...agreementPolicy, configuration: { ...agreementPolicy.configuration!, rules: hasAgreement ? agreementPolicy.configuration!.rules : [] } };
    vi.spyOn(examPolicyApi, "getAll").mockResolvedValue({ content: [policy], totalPages: 1, size: 25, totalElements: 1 });
    vi.spyOn(examPolicyApi, "getById").mockResolvedValue(policy);
    const send = vi.fn();
    function Form() {
        const selection = useInterviewRecordingPolicy(3);
        return <>
            <InterviewRecordingPolicy departmentId={3} {...selection} />
            <button disabled={!selection.ready} onClick={() => send(selection.request)}>Send invitation</button>
        </>;
    }
    render(<Form />, { wrapper });
    fireEvent.change(screen.getByLabelText("Interview policy"), { target: { value: "" } });
    expect(screen.getByRole("button", { name: "Send invitation" })).toBeDisabled();
    await screen.findByRole("option", { name: "Interview agreement" });
    fireEvent.change(screen.getByLabelText("Interview policy"), { target: { value: "agreement" } });
    await screen.findByText(/No recording/);
    if (hasAgreement) expect(screen.getByText(/Candidate agreement required/)).toBeInTheDocument();
    expect(screen.queryByText(/Interviewer review/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send invitation" }));
    expect(send).toHaveBeenCalledWith({ policyVersionId: "agreement-version", expectedPolicyVersion: 5 });
});

it.each([
    { targetType: "QUIZ" as const },
    { departmentId: 4 },
    { status: "ARCHIVED" as const },
    { isActive: false },
    { configuration: null },
])("blocks a restored selection whose fetched policy is invalid: %j", async override => {
    vi.spyOn(examPolicyApi, "getById").mockResolvedValue({ ...agreementPolicy, ...override });
    const { result } = renderHook(() => useInterviewRecordingPolicy(3), { wrapper });
    act(() => result.current.onChange("agreement"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.ready).toBe(false);
    expect(result.current.version).toBeNull();
    expect(result.current.request).toEqual({});
});
