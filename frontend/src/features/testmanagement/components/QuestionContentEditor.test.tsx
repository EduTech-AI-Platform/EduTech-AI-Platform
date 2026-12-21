import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { uploadQuestionMedia } from "@/features/testmanagement/api/questionMedia.api";
import { QuestionContentEditor } from "./QuestionContentEditor";

vi.mock("@/features/testmanagement/api/questionMedia.api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/testmanagement/api/questionMedia.api")>()),
  uploadQuestionMedia: vi.fn(),
}));

it("uploads a selected file and saves a stable media marker instead of a temporary URL", async () => {
  vi.mocked(uploadQuestionMedia).mockResolvedValue({ id: "12345678-1234-1234-1234-123456789abc", contentType: "image/png", sizeBytes: 3 });
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:preview") });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
  const onChange = vi.fn();
  const { container } = render(<QuestionContentEditor id="prompt" value="" maxLength={1000} placeholder="Prompt" rows={3} onChange={onChange} />);
  Object.defineProperty(document, "execCommand", { configurable: true, value: vi.fn((_command: string, _show: boolean, html: string) => {
    const editor = screen.getByRole("textbox");
    editor.insertAdjacentHTML("beforeend", html);
    return true;
  }) });
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(["png"], "image.png", { type: "image/png" })] } });
  await waitFor(() => expect(onChange).toHaveBeenCalledWith("![image](media://12345678-1234-1234-1234-123456789abc)"));
});

it("shows only the upload control for answer option editors", () => {
  render(<QuestionContentEditor id="option" value="" maxLength={1000} placeholder="Answer option" rows={2} onChange={vi.fn()} toolbarMode="uploadOnly" />);

  const editor = screen.getByRole("textbox");
  const uploadButton = screen.getByRole("button", { name: "Upload file" });
  expect(editor).toHaveClass("min-h-10");
  expect(editor.parentElement).toContainElement(uploadButton);
  expect(screen.queryByRole("button", { name: "Bold" })).not.toBeInTheDocument();
  expect(screen.queryByRole("combobox", { name: "Paragraph style" })).not.toBeInTheDocument();
});

it("marks an invalid answer option with an accessible red outline", () => {
  render(<QuestionContentEditor id="duplicate-option" value="Repeated answer" maxLength={1000} placeholder="Answer option" rows={2} onChange={vi.fn()} toolbarMode="uploadOnly" invalid />);

  const editor = screen.getByRole("textbox");
  expect(editor).toHaveAttribute("aria-invalid", "true");
  expect(editor.parentElement?.parentElement).toHaveClass("border-destructive/50", "ring-destructive/20");
});
