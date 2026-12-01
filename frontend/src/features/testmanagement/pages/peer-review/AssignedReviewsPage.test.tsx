import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AssignedReviewsContent } from "./AssignedReviewsPage";
import { createAssignedReviewsPreviewGateway } from "../../api/assigned_reviews_preview.api";
import type { AssignedReviewsPreviewGateway } from "../../types/assigned_review";

function show(gateway: AssignedReviewsPreviewGateway = createAssignedReviewsPreviewGateway(), onOpen = vi.fn()) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <AssignedReviewsContent gateway={gateway} onOpen={onOpen} />
    </QueryClientProvider>,
  );
}

describe("Assigned learner reviews preview", () => {
  it("opens the assigned submission using its assignment ID", async () => {
    const onOpen = vi.fn();
    show(createAssignedReviewsPreviewGateway(), onOpen);
    fireEvent.click(await screen.findByRole("button", { name: "Start review" }));
    expect(onOpen).toHaveBeenCalledWith("demo-review-oop");
    expect(screen.getByText(/Peer A/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Alice|student@example.com/);
  });

  it("filters by accent-insensitive title and status, resets filters, and keeps summary totals", async () => {
    const data = await createAssignedReviewsPreviewGateway().load();
    data.assignments.push({
      ...data.assignments[0],
      id: "completed",
      code: "ASSG-02",
      assessmentTitle: "Lập trình đã gửi",
      status: "SUBMITTED",
      reviewedAnswers: 3,
    });
    show({ load: async () => data });
    await screen.findByRole("button", { name: "Start review" });
    fireEvent.change(screen.getByLabelText("Search assigned reviews"), {
      target: { value: "lap trinh" },
    });
    expect(
      screen.queryByText("Java OOP Assignment — Set 1"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Lập trình đã gửi")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Review status"), {
      target: { value: "PENDING" },
    });
    expect(screen.getByText("No matching submissions")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Total assigned reviews" }).parentElement,
    ).toHaveTextContent("2");
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByText("Java OOP Assignment — Set 1")).toBeInTheDocument();
    expect(screen.getByText("Lập trình đã gửi")).toBeInTheDocument();
  });

  it("paginates whole submissions and resets to page one when searching", async () => {
    const data = await createAssignedReviewsPreviewGateway().load();
    const template = data.assignments[0];
    data.assignments = Array.from({ length: 6 }, (_, index) => ({
      ...template,
      id: String(index),
      code: `R-${index}`,
      assessmentTitle: `Bài ${index + 1}`,
    }));
    show({ load: async () => data });
    expect(await screen.findByText("Bài 1")).toBeInTheDocument();
    expect(screen.queryByText("Bài 6")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("Bài 6")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search assigned reviews"), {
      target: { value: "Bài 1" },
    });
    expect(screen.getByText("Bài 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
  });

  it("retries failed loading and renders the real empty state", async () => {
    const gateway: AssignedReviewsPreviewGateway = {
      load: vi
        .fn()
        .mockRejectedValueOnce(new Error("Tạm gián đoạn"))
        .mockResolvedValue({
          learnerName: "Bob",
          courseName: "Java",
          assignments: [],
        }),
    };
    show(gateway);
    expect(
      await screen.findByText("Unable to load assigned reviews"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByText("No reviews assigned yet"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Next page" }),
    ).not.toBeInTheDocument();
  });

  it("opens an actionable scoring guide without claiming a score must equal ten", async () => {
    show();
    fireEvent.click(
      screen.getByRole("button", { name: "Scoring guide" }),
    );
    expect(
      within(screen.getByRole("dialog")).getByText(
        /the awarded total does not have to equal 10/,
      ),
    ).toBeInTheDocument();
  });
  it("filters SELF/PEER, excludes cancelled work from active totals, and resets the filter", async () => {
    const data = await createAssignedReviewsPreviewGateway().load();
    data.assignments.push({ ...data.assignments[0], id: "self-review", code: "SELF-01", type: "SELF", anonymous: false,
      assessmentTitle: "Self-assessment Java", status: "SUBMITTED", reviewedAnswers: data.assignments[0].answers.length });
    data.assignments.push({ ...data.assignments[0], id: "cancelled-review", code: "CANCEL-01", type: "PEER",
      assessmentTitle: "Bài cancelled", status: "CANCELLED" });
    show({ load: async () => data });
    await screen.findByRole("button", { name: "Start review" });
    expect(screen.getByRole("heading", { name: "Total assigned reviews" }).parentElement).toHaveTextContent("2");
    expect(screen.getByText("Excluded 1 cancelled assignments")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Review type"), { target: { value: "SELF" } });
    expect(screen.getByText("Self-assessment Java")).toBeInTheDocument();
    expect(screen.queryByText("Bài cancelled")).not.toBeInTheDocument();
    expect(screen.queryByText(data.assignments[0].assessmentTitle)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByText("Bài cancelled")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View history" })).toBeInTheDocument();
  });


});
