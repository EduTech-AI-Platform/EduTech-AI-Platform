import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AiQuestionDialog } from "./AiQuestionDialog";
const generate = vi.hoisted(() => vi.fn());
vi.mock("@/features/testmanagement/api", () => ({ questionApi: { generateWithAi: generate } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
afterEach(() => { cleanup(); generate.mockReset(); });
const questions = ["Question one", "Question hai"].map((content) => ({ content, type: "QUIZ", quizType: "SINGLE_CHOICE", points: 1, difficulty: "MEDIUM", options: [{ content: "Đúng", isCorrect: true }, { content: "Sai", isCorrect: false }] }));
async function generateQuestions(onGenerated = vi.fn()) {
  generate.mockResolvedValue(questions);
  render(<AiQuestionDialog bankId="bank-1" bankName="Java" tags={["Java Core"]} onGenerated={onGenerated} />);
  fireEvent.click(screen.getByRole("button", { name: /Generate with AI/ }));
  fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: "Java OOP" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await screen.findByDisplayValue("Question one");
  return onGenerated;
}
it("shows questions for review and saves only edited and retained questions on confirmation", async () => {
  const onGenerated = await generateQuestions();
  expect(onGenerated).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Question content 1"), { target: { value: "Đã sửa" } });
  fireEvent.click(screen.getByRole("button", { name: "Remove question 2" }));
  fireEvent.click(screen.getByRole("button", { name: "Save questions" }));
  await waitFor(() => expect(onGenerated).toHaveBeenCalledWith([expect.objectContaining({ content: "Đã sửa" })]));
});
it("regenerates without saving and keeps existing drafts if the request fails", async () => {
  const onGenerated = await generateQuestions();
  generate.mockRejectedValueOnce(new Error("offline"));
  fireEvent.change(screen.getByLabelText("Question content 1"), { target: { value: "Bản đang sửa" } });
  fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
  await waitFor(() => expect(generate).toHaveBeenCalledTimes(2));
  expect(screen.getByDisplayValue("Bản đang sửa")).toBeInTheDocument();
  expect(onGenerated).not.toHaveBeenCalled();
});
it("allows correcting answers and blocks invalid questions", async () => {
  const onGenerated = await generateQuestions();
  const card = screen.getByRole("group", { name: "Question 1" });
  fireEvent.change(within(card).getByLabelText("Answer 1"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Save questions" }));
  expect(onGenerated).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toBeInTheDocument();
});
it("prevents opening generation while bank questions are loading", () => {
  render(<AiQuestionDialog disabled bankId="bank-1" bankName="Java" tags={[]} onGenerated={vi.fn()} />);
  expect(screen.getByRole("button", { name: /Generate with AI/ })).toBeDisabled();
});

it("keeps edited questions visible if saving fails", async () => {
  const onGenerated = vi.fn().mockRejectedValue(new Error("offline"));
  await generateQuestions(onGenerated);
  fireEvent.change(screen.getByLabelText("Question content 1"), { target: { value: "Bản cần giữ" } });
  fireEvent.click(screen.getByRole("button", { name: "Save questions" }));
  await waitFor(() => expect(onGenerated).toHaveBeenCalled());
  expect(screen.getByDisplayValue("Bản cần giữ")).toBeInTheDocument();
});
it("replaces the reviewed questions only when regeneration succeeds", async () => {
  const onGenerated = await generateQuestions();
  generate.mockResolvedValueOnce([{ ...questions[0], content: "Question mới" }]);
  fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
  expect(await screen.findByDisplayValue("Question mới")).toBeInTheDocument();
  expect(screen.queryByDisplayValue("Question one")).not.toBeInTheDocument();
  expect(onGenerated).not.toHaveBeenCalled();
});

it("keeps the parent bank form open when the AI form is submitted", async () => {
  const onBankSubmit = vi.fn((event) => event.preventDefault());
  generate.mockResolvedValue(questions);
  render(<form onSubmit={onBankSubmit}><AiQuestionDialog bankId="bank-1" bankName="Java" tags={[]} onGenerated={vi.fn()} /></form>);
  fireEvent.click(screen.getByRole("button", { name: /Generate with AI/ }));
  fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: "Java OOP" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await screen.findByDisplayValue("Question one");
  expect(onBankSubmit).not.toHaveBeenCalled();
});

it("shows inline errors for blank topic and invalid question counts without calling AI", async () => {
  render(<AiQuestionDialog bankId="bank-1" bankName="Java" tags={[]} onGenerated={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: /Generate with AI/ }));
  fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: "   " } });
  fireEvent.change(screen.getByLabelText(/Number of questions/), { target: { value: "11" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  expect(await screen.findByText("Please enter a subject or topic." )).toBeInTheDocument();
  expect(screen.getByText("The number of questions must be an integer from 1 to 10.")).toBeInTheDocument();
  expect(generate).not.toHaveBeenCalled();
  expect(screen.getByLabelText(/Subject/)).toHaveAttribute("aria-invalid", "true");
});

it.each(["", "0", "1.5", "11"])("rejects invalid question count %s", async (count) => {
  render(<AiQuestionDialog bankId="bank-1" bankName="Java" tags={[]} onGenerated={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: /Generate with AI/ }));
  fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: "Java" } });
  fireEvent.change(screen.getByLabelText(/Number of questions/), { target: { value: count } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  expect(await screen.findByText("The number of questions must be an integer from 1 to 10.")).toBeInTheDocument();
  expect(generate).not.toHaveBeenCalled();
});

it.each(["1", "10"])("sends valid question count %s as a number", async (count) => {
  generate.mockResolvedValue(questions);
  render(<AiQuestionDialog bankId="bank-1" bankName="Java" tags={[]} onGenerated={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: /Generate with AI/ }));
  fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: " Java " } });
  fireEvent.change(screen.getByLabelText(/Number of questions/), { target: { value: count } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await waitFor(() => expect(generate).toHaveBeenCalledWith(expect.objectContaining({ topic: "Java", count: Number(count), language: "English" })));
});

it("clears field errors as the user corrects the values", async () => {
  render(<AiQuestionDialog bankId="bank-1" bankName="Java" tags={[]} onGenerated={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: /Generate with AI/ }));
  fireEvent.change(screen.getByLabelText(/Number of questions/), { target: { value: "0" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  expect(screen.getAllByRole("alert")).toHaveLength(2);
  fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: "Java" } });
  expect(screen.queryByText("Please enter a subject or topic.")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Number of questions/), { target: { value: "2" } });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it.each([
  ["Subject", 1001],
  ["Learner level", 2001],
  ["Output language", 101],
  ["Additional AI instructions", 4001],
  ["Reference material", 12001],
])("rejects %s above the API length limit", async (label, length) => {
  render(<AiQuestionDialog bankId="bank-1" bankName="Java" tags={[]} onGenerated={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: /Generate with AI/ }));
  fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: "Java" } });
  fireEvent.change(screen.getByLabelText(new RegExp(label)), { target: { value: "a".repeat(length) } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/not exceed/i);
  expect(generate).not.toHaveBeenCalled();
});
