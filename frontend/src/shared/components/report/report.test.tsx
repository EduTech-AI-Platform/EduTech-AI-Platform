import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ReportColumnPicker, ReportExportControls, ReportFilterPanel, ReportPagination, ReportSummaryTable } from ".";

const columns = [{ key: "name", label: "Name" }, { key: "score", label: "Score" }];

it("picks columns in report order and keeps at least one", () => {
  const onChange = vi.fn();
  const { rerender } = render(<ReportColumnPicker idPrefix="x" columns={columns} excludedFields={[]} onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: "Columns (2/2)" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Name" }));
  expect(onChange).toHaveBeenCalledWith(["name"]);
  rerender(<ReportColumnPicker idPrefix="x" columns={columns} excludedFields={["name"]} onChange={onChange} />);
  expect(screen.getByRole("checkbox", { name: "Score" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Select all columns" }));
  expect(onChange).toHaveBeenLastCalledWith([]);
});

it("applies filters on submit, not on reset", () => {
  const onApply = vi.fn(), onReset = vi.fn();
  render(<ReportFilterPanel onApply={onApply} onReset={onReset} pending={false} help="Help text" error="Bad date"><label>Field<input /></label></ReportFilterPanel>);
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(onReset).toHaveBeenCalledOnce();
  expect(onApply).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "View report" }));
  expect(onApply).toHaveBeenCalledOnce();
  expect(screen.getByRole("alert")).toHaveTextContent("Bad date");
});

it("names the count column and the export format", () => {
  const onFormat = vi.fn(), onExport = vi.fn();
  render(<><ReportSummaryTable label="Rank" countLabel="Interviews" groups={[{ key: "a", label: "Proficient", count: 1200 }]} />
    <ReportExportControls idPrefix="x" format="CSV" onFormat={onFormat} onExport={onExport} disabled={false} /></>);
  expect(screen.getByRole("columnheader", { name: "Interviews" })).toBeInTheDocument();
  expect(screen.getByText((1200).toLocaleString())).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Export format"), { target: { value: "XLSX" } });
  expect(onFormat).toHaveBeenCalledWith("XLSX");
  fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
  expect(onExport).toHaveBeenCalledOnce();
});

it("stops paging at both ends", () => {
  const onPage = vi.fn();
  const { rerender } = render(<ReportPagination page={0} totalPages={2} pending={false} onPage={onPage} />);
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(onPage).toHaveBeenCalledWith(1);
  rerender(<ReportPagination page={1} totalPages={2} pending={false} onPage={onPage} />);
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
});
