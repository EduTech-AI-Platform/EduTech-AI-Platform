import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { OrganizationSidebar } from "./OrganizationSidebar";

const items = Array.from({ length: 10_000 }, (_, id) => ({ id, name: `Office ${id}` }));

it("bounds mounted rows and can reach the last result by scrolling or searching", () => {
  const onSelect = vi.fn();
  render(<OrganizationSidebar title="Locations" items={items} getId={item => item.id}
    getLabel={item => item.name} selectedId={null} onSelect={onSelect} searchPlaceholder="Filter locations" />);
  expect(screen.getAllByRole("button").length).toBeLessThanOrEqual(23);
  expect(screen.queryByText("Office 9999")).not.toBeInTheDocument();
  fireEvent.scroll(screen.getByLabelText("Locations"), { target: { scrollTop: 340_000 } });
  fireEvent.click(screen.getByText("Office 9999"));
  expect(onSelect).toHaveBeenCalledWith(9999, items[9999]);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Office 7284" } });
  expect(screen.getByText("Office 7284")).toBeVisible();
  expect(screen.queryByText("Office 9999")).not.toBeInTheDocument();
});

it("shows matching ancestors during search and restores the original expansion afterwards", () => {
  const departments = [
    { id: 1, parent: null, name: "HQ" }, { id: 2, parent: 1, name: "Operations" },
    { id: 3, parent: 2, name: "Training" }, { id: 4, parent: 1, name: "Legal" },
  ];
  render(<OrganizationSidebar title="Departments" items={departments} getId={item => item.id}
    getParentId={item => item.parent} getLabel={item => item.name} selectedId={3} onSelect={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Expand" }));
  expect(screen.getByText("Legal")).toBeVisible();
  expect(screen.queryByText("Training")).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "training" } });
  expect(screen.getByText("HQ")).toBeVisible();
  expect(screen.getByText("Operations")).toBeVisible();
  expect(screen.getByText("Training")).toBeVisible();
  expect(screen.queryByText("Legal")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(screen.getByText("Legal")).toBeVisible();
  expect(screen.queryByText("Training")).not.toBeInTheDocument();
});
