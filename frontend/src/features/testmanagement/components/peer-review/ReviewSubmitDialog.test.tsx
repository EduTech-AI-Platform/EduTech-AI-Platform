import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ReviewSubmitDialog } from "./ReviewSubmitDialog";

it("collects the approval reason in confirmation and requires nonblank input", () => {
  const confirm = vi.fn();
  function Approval() {
    const [reason, setReason] = useState("");
    return <ReviewSubmitDialog open moderation pending={false} canConfirm scores={[]} approvalReason={reason} onApprovalReasonChange={setReason} onOpenChange={() => {}} onConfirm={confirm} />;
  }
  render(<Approval />);
  const button = screen.getByRole("button", { name: "Confirm approval" });
  expect(button).toBeDisabled();
  const input = screen.getByLabelText("Approval / correction reason");
  expect(input.tagName).toBe("TEXTAREA");
  fireEvent.change(input, { target: { value: "  " } });
  expect(button).toBeDisabled();
  fireEvent.change(input, { target: { value: "Reviewed and agreed" } });
  expect(button).toBeEnabled();
  fireEvent.click(button);
  expect(confirm).toHaveBeenCalledOnce();
});

it("makes result email optional and forwards the explicit choice only for instructor confirmation", () => {
  const confirm = vi.fn();
  render(<ReviewSubmitDialog open live moderation offerEmail pending={false} canConfirm scores={[]} onOpenChange={() => {}} onConfirm={confirm} />);
  const checkbox = screen.getByRole("checkbox", { name: /Email the student their result/ });
  expect(checkbox).not.toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Confirm approval" }));
  expect(confirm).toHaveBeenLastCalledWith(false);
  fireEvent.click(checkbox);
  fireEvent.click(screen.getByRole("button", { name: "Confirm approval" }));
  expect(confirm).toHaveBeenLastCalledWith(true);
});
it("does not offer student reviewers an email action", () => {
  render(<ReviewSubmitDialog open live pending={false} canConfirm scores={[]} onOpenChange={() => {}} onConfirm={() => {}} />);
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
});

it("does not offer a test recipient override", () => {
  render(<ReviewSubmitDialog open live moderation offerEmail pending={false} canConfirm scores={[]} onOpenChange={() => {}} onConfirm={() => {}} />);
  expect(screen.queryByLabelText("Test recipient email (optional)")).not.toBeInTheDocument();
});
