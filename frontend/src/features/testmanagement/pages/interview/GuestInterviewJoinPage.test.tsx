import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { interviewApi } from "@/features/testmanagement/api/interview.api";
import GuestInterviewJoinPage from "./GuestInterviewJoinPage";

vi.mock("@/features/testmanagement/api/interview.api", () => ({
  interviewApi: { joinGuestLink: vi.fn() },
}));

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  vi.clearAllMocks();
});

it("does not ask for personal details when the guest link has no token", () => {
  render(<GuestInterviewJoinPage />);
  expect(screen.getByRole("alert")).toHaveTextContent("Registration link incomplete");
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(interviewApi.joinGuestLink).not.toHaveBeenCalled();
});

it("keeps guest input after failure and shows a private confirmation after retry", async () => {
  window.history.replaceState(null, "", "/interview/guest#token=test-token");
  vi.mocked(interviewApi.joinGuestLink).mockRejectedValueOnce(new Error("expired"))
    .mockResolvedValueOnce({ sessionId: "private-session" });
  render(<GuestInterviewJoinPage />);
  const name = screen.getByLabelText("Full name");
  const email = screen.getByLabelText("Email address");
  fireEvent.change(name, { target: { value: "Sam" } });
  fireEvent.change(email, { target: { value: "sam@example.com" } });
  const button = screen.getByRole("button", { name: "Register" });
  fireEvent.click(button);
  expect(button).toBeDisabled();
  expect(await screen.findByRole("alert")).toHaveTextContent("Registration failed");
  expect(email).toHaveValue("sam@example.com");
  fireEvent.click(button);
  expect(await screen.findByRole("status")).toHaveTextContent("Registration complete");
  expect(interviewApi.joinGuestLink).toHaveBeenLastCalledWith({
    token: "test-token", name: "Sam", email: "sam@example.com",
  });
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(document.body).not.toHaveTextContent(/sam@example.com|private-session|test-token/);
});
