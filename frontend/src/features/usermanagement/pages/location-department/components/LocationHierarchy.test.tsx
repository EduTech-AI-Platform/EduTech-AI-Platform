import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { locationApi } from "@/features/usermanagement/api";
import { downloadBlob } from "@/shared/components/datatable/util/dataio.utils";
import { LocationHierarchy } from "./LocationHierarchy";

const permissions = vi.hoisted(() => ({ locationWrite: true }));

vi.mock("@/features/usermanagement/api", () => ({ locationApi: { import: vi.fn(), export: vi.fn() } }));
vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({ hasPermission: (permission: string) =>
    permissions.locationWrite || !permission.startsWith("LOCATION_") }),
}));
vi.mock("@/shared/components/datatable/util/dataio.utils", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/shared/components/datatable/util/dataio.utils")>(),
  downloadBlob: vi.fn(),
}));

it("places location data actions before Add and works without a selection", async () => {
  permissions.locationWrite = true;
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const exported = new Blob(["code,name\nHCM,Ho Chi Minh City"]);
  vi.mocked(locationApi.export).mockResolvedValue({ data: exported, headers: {} });
  vi.mocked(locationApi.import).mockResolvedValue({ successCount: 1, failureCount: 0, errors: [] });
  render(
    <QueryClientProvider client={client}>
      <LocationHierarchy locations={[]} selectedLocationId={null} onSelectLocation={vi.fn()}
        onAddLocation={vi.fn()} onEditLocation={vi.fn()} onDeleteLocation={vi.fn()}
        canCreateLocation canUpdateLocation canDeleteLocation />
    </QueryClientProvider>,
  );

  expect(screen.getAllByRole("button").map((button) => button.getAttribute("aria-label")))
    .toEqual(["Import locations", "Export locations", "Add new location"]);

  fireEvent.click(screen.getByRole("button", { name: "Export locations" }));
  fireEvent.click(screen.getByText("CSV"));
  fireEvent.click(screen.getByRole("button", { name: "Export File" }));
  await waitFor(() => expect(downloadBlob).toHaveBeenCalledWith(exported, "locations.csv"));
  expect(locationApi.export).toHaveBeenCalledWith("CSV");

  const file = new File(["code,name\nHN,Ha Noi"], "locations.csv");
  fireEvent.click(await screen.findByRole("button", { name: "Import locations" }));
  fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } });
  fireEvent.click(screen.getByRole("button", { name: "Import File" }));
  expect(await screen.findByRole("heading", { name: "Import Result" })).toBeInTheDocument();
  expect(locationApi.import).toHaveBeenCalledWith(file);
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["locations-all"] });
});

it("hides location write actions for department-scoped administrators", () => {
  permissions.locationWrite = false;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LocationHierarchy
        locations={[{ id: 1, locationCode: "HN", locationName: "Hanoi" }]}
        selectedLocationId={null}
        onSelectLocation={vi.fn()}
        onAddLocation={vi.fn()}
        onEditLocation={vi.fn()}
        onDeleteLocation={vi.fn()}
        canCreateLocation={false}
        canUpdateLocation={false}
        canDeleteLocation={false}
      />
    </QueryClientProvider>,
  );

  expect(screen.queryByRole("button", { name: "Import locations" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Export locations" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Add new location" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Edit Location" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Delete Location" })).not.toBeInTheDocument();
});
