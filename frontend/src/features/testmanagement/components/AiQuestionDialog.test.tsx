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

it("reviews and explicitly saves an edited essay with its rubric", async () => {
  const onGenerated = vi.fn();
  generate.mockResolvedValue([{ type: "ESSAY", content: "Explain inheritance", difficulty: "MEDIUM", points: 10, explanation: "Guidance", rubricCriteria: [{ name: "Accuracy", description: "Correctness", maxScore: 5 }, { name: "Example", description: "Use", maxScore: 5 }] }]);
  render(<AiQuestionDialog bankType="ESSAY" bankId="bank-1" bankName="Essay" tags={[]} onGenerated={onGenerated} />);
  fireEvent.click(screen.getByRole("button", { name: /Generate with AI/ }));
  fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: "Java" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await screen.findByDisplayValue("Explain inheritance");
  expect(onGenerated).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Criterion 1 name"), { target: { value: "Correctness" } });
  fireEvent.click(screen.getByRole("button", { name: "Save questions" }));
  await waitFor(() => expect(onGenerated).toHaveBeenCalledWith([expect.objectContaining({ rubricCriteria: [expect.objectContaining({ name: "Correctness" }), expect.anything()] })]));
});

it("reviews and edits coding test cases before saving", async () => {
  const onGenerated = vi.fn();
  generate.mockResolvedValue([{ type: "CODING", content: "Sum", difficulty: "EASY", points: 10, codingConfig: { inputDescription: "Numbers", outputDescription: "Sum", constraints: "Small", timeLimitMs: 2000, memoryLimitMb: 256, languages: [{ language: "JAVA", starterCode: "" }], testCases: [{ visibility: "SAMPLE", input: "1 2", expectedOutput: "3", points: 5 }, { visibility: "HIDDEN", input: "2 3", expectedOutput: "5", points: 5 }] } }]);
  render(<AiQuestionDialog bankType="CODING" bankId="bank-1" bankName="Coding" tags={[]} onGenerated={onGenerated} />);
  fireEvent.click(screen.getByRole("button", { name: /Generate with AI/ }));
  fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: "Math" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await screen.findByLabelText("Question content 1");
  fireEvent.change(screen.getByLabelText("Test case 2 points"), { target: { value: "4" } });
  fireEvent.click(screen.getByRole("button", { name: "Save questions" }));
  expect(screen.getByRole("alert")).toHaveTextContent("test cases");
  expect(onGenerated).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Test case 2 points"), { target: { value: "5" } });
  fireEvent.change(screen.getByLabelText("Test case 2 expected output"), { target: { value: "6" } });
  fireEvent.click(screen.getByRole("button", { name: "Save questions" }));
  await waitFor(() => expect(onGenerated).toHaveBeenCalledWith([expect.objectContaining({ codingConfig: expect.objectContaining({ testCases: [expect.anything(), expect.objectContaining({ expectedOutput: "6" })] }) })]));
});

it("sends essay-specific assessment guidance without coding fields", async () => {
  generate.mockResolvedValue(questions);
  render(<AiQuestionDialog bankType="ESSAY" bankId="bank-1" bankName="Essay" tags={[]} onGenerated={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: /Generate with AI/ }));
  fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: "Security" } });
  fireEvent.change(screen.getByLabelText(/Expected answer and grading focus/), { target: { value: "Assess reasoning" } });
  expect(screen.queryByLabelText("Programming language")).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Learner level/)).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Reference material/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await waitFor(() => expect(generate).toHaveBeenCalledWith(expect.objectContaining({ instructions: expect.stringContaining("Assess reasoning"), quizType: undefined })));
});

it("sends coding-specific language and additional instructions", async () => {
  generate.mockResolvedValue(questions);
  render(<AiQuestionDialog bankType="CODING" bankId="bank-1" bankName="Coding" tags={[]} onGenerated={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: /Generate with AI/ }));
  fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: "Arrays" } });
  fireEvent.change(screen.getByLabelText("Programming language"), { target: { value: "PYTHON" } });
  fireEvent.change(screen.getByLabelText("Additional AI instructions"), { target: { value: "Include empty arrays" } });
  expect(screen.queryByLabelText(/Expected answer and grading focus/)).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Learner level/)).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Reference material/)).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Input, output and constraints/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await waitFor(() => expect(generate).toHaveBeenCalledWith(expect.objectContaining({ instructions: expect.stringMatching(/PYTHON[\s\S]*Include empty arrays/), quizType: undefined })));
});
