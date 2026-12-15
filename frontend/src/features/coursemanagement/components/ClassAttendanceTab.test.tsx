import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ClassAttendanceTab } from "./ClassAttendanceTab";
import { attendanceApi, type ClassAttendanceResponse } from "../api/attendance.api";

vi.mock("../api/attendance.api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/attendance.api")>();
  return {
    ...actual,
    attendanceApi: {
      getClassAttendance: vi.fn(),
      saveClassAttendance: vi.fn(),
    },
  };
});

describe("ClassAttendanceTab", () => {
  let queryClient: QueryClient;

  const mockResponse: ClassAttendanceResponse = {
    classId: 1,
    classCode: "HN26_FR_JAVA_01",
    calendarVersion: "1.0",
    slots: [
      { date: "2026-11-02", sectionNo: 1, fromTime: "08:00:00", toTime: "12:00:00" },
      { date: "2026-11-02", sectionNo: 2, fromTime: "13:00:00", toTime: "17:00:00" },
      { date: "2026-11-03", sectionNo: 1, fromTime: "08:00:00", toTime: "12:00:00" },
      // Week 2 slot
      { date: "2026-11-09", sectionNo: 1, fromTime: "08:00:00", toTime: "12:00:00" },
      // Month 2 slot
      { date: "2026-12-01", sectionNo: 1, fromTime: "08:00:00", toTime: "12:00:00" },
    ],
    rows: [
      {
        enrollmentId: 101,
        traineeCode: "STU001",
        traineeName: "Nguyen Van An",
        enrollmentStatus: "Active",
        cells: [
          { date: "2026-11-02", sectionNo: 1, status: "PRESENT", note: null, applicable: true },
          { date: "2026-11-02", sectionNo: 2, status: "ABSENT", note: null, applicable: true },
          { date: "2026-11-03", sectionNo: 1, status: null, note: null, applicable: true },
          { date: "2026-11-09", sectionNo: 1, status: "PRESENT", note: null, applicable: true },
          { date: "2026-12-01", sectionNo: 1, status: null, note: null, applicable: false },
        ],
      },
      {
        enrollmentId: 102,
        traineeCode: "STU002",
        traineeName: "Tran Thi Binh",
        enrollmentStatus: "Active",
        cells: [
          { date: "2026-11-02", sectionNo: 1, status: "LATE", note: null, applicable: true },
          { date: "2026-11-02", sectionNo: 2, status: null, note: null, applicable: true },
          { date: "2026-11-03", sectionNo: 1, status: null, note: null, applicable: true },
          { date: "2026-11-09", sectionNo: 1, status: null, note: null, applicable: true },
          { date: "2026-12-01", sectionNo: 1, status: null, note: null, applicable: true },
        ],
      },
    ],
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-02T10:00:00"));
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    vi.clearAllMocks();
    vi.mocked(attendanceApi.getClassAttendance).mockResolvedValue(mockResponse);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function renderComponent(canEditAttendance = true) {
    return render(
      <QueryClientProvider client={queryClient}>
        <ClassAttendanceTab
          classId={1}
          classCode="HN26_FR_JAVA_01"
          canEditAttendance={canEditAttendance}
        />
      </QueryClientProvider>
    );
  }

  it("renders default Week view with 2-tier header and sticky columns", async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText("Attendance Matrix")).toBeInTheDocument();
    });

    // Check View By segmented buttons
    expect(screen.getByRole("button", { name: "Week" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Month" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Full Course" })).toBeInTheDocument();

    // Check fixed columns in table header
    expect(screen.getByRole("columnheader", { name: "#" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Trainee Code" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Full Name" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Status" })).toBeInTheDocument();

    // Check 2-tier header for date: "Mon 02/11" with "Morning" & "Afternoon"
    expect(screen.getByText("Mon 02/11")).toBeInTheDocument();
    expect(screen.getAllByText("Morning").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Afternoon").length).toBeGreaterThan(0);

    // Check trainee rows
    expect(screen.getByText("STU001")).toBeInTheDocument();
    expect(screen.getByText("Nguyen Van An")).toBeInTheDocument();
    expect(screen.getByText("STU002")).toBeInTheDocument();
    expect(screen.getByText("Tran Thi Binh")).toBeInTheDocument();
  });

  it("switches to Month view and Full Course view without refetching API", async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText("Attendance Matrix")).toBeInTheDocument();
    });
    expect(attendanceApi.getClassAttendance).toHaveBeenCalledTimes(1);

    // Switch to Month view
    fireEvent.click(screen.getByRole("button", { name: "Month" }));
    expect(screen.getByText("Nov 2026")).toBeInTheDocument();
    // Slots in Nov 2026 include 2026-11-02, 2026-11-03, 2026-11-09
    expect(screen.getByText("Mon 09/11")).toBeInTheDocument();
    expect(attendanceApi.getClassAttendance).toHaveBeenCalledTimes(1);

    // Switch to Full Course view
    fireEvent.click(screen.getByRole("button", { name: "Full Course" }));
    expect(screen.getByText("Full course")).toBeInTheDocument();
    // In Full Course, slot 2026-12-01 should also be visible
    expect(screen.getByText("Tue 01/12")).toBeInTheDocument();
    expect(attendanceApi.getClassAttendance).toHaveBeenCalledTimes(1);
  });

  it("tracks dirty state across weeks, displays '(including other periods)', and saves all changes", async () => {
    vi.mocked(attendanceApi.saveClassAttendance).mockResolvedValue(mockResponse);
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText("Attendance Matrix")).toBeInTheDocument();
    });

    // Find select for STU001 on Mon 02/11 Morning
    const selectSlot1 = screen.getByLabelText("Attendance for STU001 on 2026-11-02 Morning");
    expect(selectSlot1).toHaveValue("PRESENT");

    // Change to ABSENT
    fireEvent.change(selectSlot1, { target: { value: "ABSENT" } });
    expect(screen.getByText("1 unsaved change")).toBeInTheDocument();

    // Navigate to next week (Week 2)
    const nextBtn = screen.getByLabelText("Next period");
    fireEvent.click(nextBtn);

    // Now in Week 2 (09 Nov 2026 - 15 Nov 2026)
    // The dirty item from Week 1 is still present in dirtyMap
    expect(screen.getByText("1 unsaved change (including other periods)")).toBeInTheDocument();

    // Change a slot in Week 2
    const selectWeek2 = screen.getByLabelText("Attendance for STU002 on 2026-11-09 Morning");
    fireEvent.change(selectWeek2, { target: { value: "PRESENT" } });
    expect(screen.getByText("2 unsaved changes (including other periods)")).toBeInTheDocument();

    // Navigate back to Week 1
    const prevBtn = screen.getByLabelText("Previous period");
    fireEvent.click(prevBtn);

    // Week 1 should still show the modified value ABSENT
    const selectSlot1Again = screen.getByLabelText("Attendance for STU001 on 2026-11-02 Morning");
    expect(selectSlot1Again).toHaveValue("ABSENT");

    // Save attendance
    const saveBtn = screen.getByRole("button", { name: "Save attendance" });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(attendanceApi.saveClassAttendance).toHaveBeenCalledWith(
        1,
        expect.arrayContaining([
          expect.objectContaining({
            enrollmentId: 101,
            date: "2026-11-02",
            sectionNo: 1,
            status: "ABSENT",
          }),
          expect.objectContaining({
            enrollmentId: 102,
            date: "2026-11-09",
            sectionNo: 1,
            status: "PRESENT",
          }),
        ])
      );
    });
  });

  it("discards unsaved changes on Discard button click", async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByText("Attendance Matrix")).toBeInTheDocument();
    });

    const selectSlot = screen.getByLabelText("Attendance for STU001 on 2026-11-02 Morning");
    fireEvent.change(selectSlot, { target: { value: "ABSENT" } });
    expect(screen.getByText("1 unsaved change")).toBeInTheDocument();

    const discardBtn = screen.getByRole("button", { name: "Discard changes" });
    fireEvent.click(discardBtn);

    expect(screen.getByText("No unsaved changes")).toBeInTheDocument();
    expect(selectSlot).toHaveValue("PRESENT");
  });

  it("hides Save and Discard buttons and disables inputs when canEditAttendance is false", async () => {
    renderComponent(false);

    await waitFor(() => {
      expect(screen.getByText("Attendance Matrix")).toBeInTheDocument();
    });

    expect(screen.queryByRole("button", { name: "Save attendance" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Discard changes" })).not.toBeInTheDocument();

    const selectSlot = screen.getByLabelText("Attendance for STU001 on 2026-11-02 Morning");
    expect(selectSlot).toBeDisabled();
  });
});
