import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import { CandidateImport } from "./CandidateImport";

describe("CandidateImport", () => {
  it("previews user-template rows and adds only valid, nonduplicate candidates", async () => {
    const onImport = vi.fn();
    render(<CandidateImport existingEmails={["existing@example.com"]} available={2} onImport={onImport} />);
    fireEvent.click(screen.getByRole("button", { name: /import candidates/i }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
      ["Email", "First Name", "Last Name"],
      ["new@example.com", "An", "Nguyen"],
      ["existing@example.com", "Binh", "Le"],
      ["invalid", "Chi", "Tran"],
    ]), "Users");
    const bytes = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
    const file = new File([bytes], "users.xlsx");
    file.arrayBuffer = async () => bytes;
    fireEvent.change(screen.getByLabelText(/select candidate workbook/i), { target: { files: [file] } });
    await waitFor(() => expect(screen.getByText("1 ready · 2 with errors")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /add 1 valid candidates/i }));
    expect(onImport).toHaveBeenCalledWith([{ name: "Nguyen An", email: "new@example.com" }]);
  });
});
