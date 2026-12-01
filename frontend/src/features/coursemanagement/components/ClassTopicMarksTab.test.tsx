import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { ClassTopicMarksTab } from "./ClassTopicMarksTab";
import { topicMarkApi } from "../api/topic-mark.api";
import type {
  ClassTopicSummaryDTO,
  ClassTopicMarkResponseDTO,
} from "../types/topic-mark.types";

vi.mock("../api/topic-mark.api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/topic-mark.api")>();
  return {
    ...actual,
    topicMarkApi: {
      getClassTopics: vi.fn(),
      getClassTopicMarks: vi.fn(),
      saveTopicMarks: vi.fn(),
    },
  };
});

describe("ClassTopicMarksTab", () => {
  let queryClient: QueryClient;

  const mockTopics: ClassTopicSummaryDTO[] = [
    {
      classTopicId: 1,
      topicId: 10,
      topicCode: "JAVA_CORE_01",
      topicVersion: "1.0",
      topicName: "Java Core Foundations",
      sequenceNo: 1,
    },
    {
      classTopicId: 2,
      topicId: 20,
      topicCode: "JAVA_ADV_02",
      topicVersion: "1.0",
      topicName: "Java Advanced",
      sequenceNo: 2,
    },
  ];

  const mockGradebook: ClassTopicMarkResponseDTO = {
    classId: 1,
    topicId: 10,
    topicCode: "JAVA_CORE_01",
    topicName: "Java Core Foundations",
    passingScore: 6.0,
    columns: [
      {
        topicAssessmentId: 101,
        typeCode: "ASSIGNMENT",
        typeName: "Assignment",
        weightPercent: 20,
        quantity: 3,
        orderNo: 1,
      },
      {
        topicAssessmentId: 102,
        typeCode: "FINAL_THEORY_TEST",
        typeName: "Final Theory",
        weightPercent: 20,
        quantity: 1,
        orderNo: 2,
      },
      {
        topicAssessmentId: 103,
        typeCode: "FINAL_PRACTICE_TEST",
        typeName: "Final Practice",
        weightPercent: 60,
        quantity: 1,
        orderNo: 3,
      },
    ],
    rows: [
      {
        enrollmentId: 1001,
        traineeId: 1,
        fullName: "Nguyen Van A",
        personalEmail: "nva@test.com",
        fptAccount: "anv",
        status: "ACTIVE",
        enrollmentStatus: "ACTIVE",
        editable: true,
        componentScores: {
          ASSIGNMENT_1: 8.0,
          ASSIGNMENT_2: 9.0,
          ASSIGNMENT_3: 7.0,
          FINAL_THEORY_TEST_1: 6.0,
          FINAL_PRACTICE_TEST_1: 7.0,
        },
        groupAverages: {
          ASSIGNMENT: 8.0,
          FINAL_THEORY_TEST: 6.0,
          FINAL_PRACTICE_TEST: 7.0,
        },
        totalTopicGpa: 7.0,
        passed: true,
        isGpaFailure: false,
        finalPracticeComment: "Good performance",
      },
      {
        enrollmentId: 1002,
        traineeId: 2,
        fullName: "Tran Van B",
        personalEmail: "tvb@test.com",
        fptAccount: "btv",
        status: "ACTIVE",
        enrollmentStatus: "ACTIVE",
        editable: true,
        componentScores: {
          ASSIGNMENT_1: 5.0,
          ASSIGNMENT_2: 4.0,
          ASSIGNMENT_3: 4.0,
          FINAL_THEORY_TEST_1: 4.0,
          FINAL_PRACTICE_TEST_1: 4.5,
        },
        groupAverages: {
          ASSIGNMENT: 4.33,
          FINAL_THEORY_TEST: 4.0,
          FINAL_PRACTICE_TEST: 4.5,
        },
        totalTopicGpa: 4.37,
        passed: false,
        isGpaFailure: true,
        finalPracticeComment: "Needs re-assessment",
      },
      {
        enrollmentId: 1003,
        traineeId: 3,
        fullName: "Le Van C",
        personalEmail: "lvc@test.com",
        fptAccount: "cvl",
        status: "DROPPED_OUT",
        enrollmentStatus: "DROPPED_OUT",
        editable: false,
        componentScores: {
          ASSIGNMENT_1: 7.0,
        },
        groupAverages: {
          ASSIGNMENT: 7.0,
          FINAL_THEORY_TEST: null,
          FINAL_PRACTICE_TEST: null,
        },
        totalTopicGpa: null,
        passed: false,
        isGpaFailure: false,
        finalPracticeComment: null,
      },
    ],
  };

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    vi.clearAllMocks();
    vi.mocked(topicMarkApi.getClassTopics).mockResolvedValue(mockTopics);
    vi.mocked(topicMarkApi.getClassTopicMarks).mockResolvedValue(mockGradebook);
    vi.mocked(topicMarkApi.saveTopicMarks).mockResolvedValue(mockGradebook);
  });

  function renderComponent(canEditMarks = true) {
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ClassTopicMarksTab
            classId={1}
            classCode="HN26_FR_JAVA_01"
            canEditMarks={canEditMarks}
          />
        </MemoryRouter>
      </QueryClientProvider>
    );
  }

  it("renders topic selector and gradebook table with 3 sticky columns", async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText("Nguyen Van A")).toBeInTheDocument();
    });

    // Check sticky column headers
    expect(screen.getByRole("columnheader", { name: "#" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Trainee" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Status" })).toBeInTheDocument();

    // Check component headers with weight%
    expect(screen.getByText("Assignment (20%)")).toBeInTheDocument();
    expect(screen.getByText("Final Theory (20%)")).toBeInTheDocument();
    expect(screen.getByText("Final Practice (60%)")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Total Topic GPA" })).toBeInTheDocument();

    // Check trainees rendered
    expect(screen.getByText("Nguyen Van A")).toBeInTheDocument();
    expect(screen.getByText("Tran Van B")).toBeInTheDocument();
    expect(screen.getByText("Le Van C")).toBeInTheDocument();
  });

  it("displays BE calculated averages and total GPA without FE recalculation", async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText("Nguyen Van A")).toBeInTheDocument();
    });

    // Trainee A has totalTopicGpa = 7.00
    expect(screen.getAllByText("7.00").length).toBeGreaterThanOrEqual(1);

    // Trainee B has totalTopicGpa = 4.37
    expect(screen.getByText("4.37")).toBeInTheDocument();

    // Trainee C missing final tests -> total GPA renders as '-'
    expect(screen.getAllByText("-").length).toBeGreaterThan(0);
  });

  it("shows legend and highlights failing trainee when passed is false and totalTopicGpa is not null", async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText("Nguyen Van A")).toBeInTheDocument();
    });

    expect(screen.getByText(/Topic GPA Failure/i)).toBeInTheDocument();
    expect(screen.getByText("Failed")).toBeInTheDocument();
    expect(screen.getByText("Passed")).toBeInTheDocument();
  });

  it("opens modal on clicking column header icon and supports edit mode", async () => {
    renderComponent(true);

    await waitFor(() => {
      expect(screen.getByText("Assignment (20%)")).toBeInTheDocument();
    });

    // Click the edit button on Assignment column
    const editBtn = screen.getByTitle("Edit Assignment marks");
    fireEvent.click(editBtn);

    // Modal opens
    await waitFor(() => {
      expect(screen.getByText("Assignment Mark Detail")).toBeInTheDocument();
    });

    expect(screen.getByText("Edit Marks")).toBeInTheDocument();

    // Click Edit Marks to toggle input mode
    fireEvent.click(screen.getByText("Edit Marks"));
    expect(screen.getByText("Editing Mode")).toBeInTheDocument();
    expect(screen.getByText("Save Marks")).toBeInTheDocument();
    expect(screen.getByText("Discard Change")).toBeInTheDocument();
  });

  it("disables input for non-editable trainees in modal", async () => {
    renderComponent(true);

    await waitFor(() => {
      expect(screen.getByText("Assignment (20%)")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTitle("Edit Assignment marks"));

    await waitFor(() => {
      expect(screen.getByText("Assignment Mark Detail")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Edit Marks"));

    // Trainee C (Le Van C) is DROPPED_OUT and editable = false
    const lockedInputs = screen.getAllByPlaceholderText("Locked");
    expect(lockedInputs.length).toBeGreaterThan(0);
    expect(lockedInputs[0]).toBeDisabled();
  });

  it("read-only mode when canEditMarks is false", async () => {
    renderComponent(false);

    await waitFor(() => {
      expect(screen.getByText("Assignment (20%)")).toBeInTheDocument();
    });

    // Should have view title, not edit title
    const viewBtn = screen.getByTitle("View Assignment marks");
    expect(viewBtn).toBeInTheDocument();
    fireEvent.click(viewBtn);

    await waitFor(() => {
      expect(screen.getByText("Assignment Mark Detail")).toBeInTheDocument();
    });

    // In read-only mode, no "Edit Marks" button is rendered
    expect(screen.queryByText("Edit Marks")).not.toBeInTheDocument();
    expect(screen.getByText("Read Mode")).toBeInTheDocument();
  });
});
