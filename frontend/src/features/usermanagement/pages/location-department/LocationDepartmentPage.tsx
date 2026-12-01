import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { MapPin } from "lucide-react";

import { locationApi } from "@/features/usermanagement/api";
import { entityConfig as departmentConfig } from "@/features/usermanagement/crud-configs/department.config";
import type { LocationDTO } from "@/features/usermanagement/types";

import { ProTable } from "@/shared/components/datatable/ProTable";
import { useProTable } from "@/shared/components/datatable/hook/useProTable";
import { ConfirmDeleteDialog } from "./components/ConfirmDeleteDialog";
import { LocationHierarchy } from "./components/LocationHierarchy";
import { LocationModal } from "./components/LocationModal";

export default function LocationDepartmentPage() {
  const queryClient = useQueryClient();

  // Location Modal & Delete states
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<LocationDTO | null>(null);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LocationDTO | null>(null);

  // Department ProTable setup (matches User and Permission pages).
  // Departments are only loaded once a location is selected (see canRead below).
  const [hasSelectedLocation, setHasSelectedLocation] = useState(false);
  const table = useProTable(departmentConfig.api, departmentConfig.schema, {
    auditUserApi: departmentConfig.auditUserApi,
    permissionOverrides: hasSelectedLocation ? undefined : { canRead: false },
  });

  // 1. Fetch Locations for the left hierarchy
  const locationsQuery = useQuery({
    queryKey: ["locations-all"],
    queryFn: () =>
      locationApi.getPage({ page: 0, size: 1000, sort: "locationName,asc" }),
  });
  const locations: LocationDTO[] = useMemo(() => {
    return locationsQuery.data?.content ?? locationsQuery.data?.items ?? [];
  }, [locationsQuery.data]);

  // Sync selectedLocationId with table filters (single location; the filter may hold an array)
  const selectedLocationId = useMemo(() => {
    const raw = table.filters?.locationId;
    const locId = Array.isArray(raw) ? raw[0] : raw;
    return locId !== undefined && locId !== "" && locId !== null
      ? Number(locId)
      : null;
  }, [table.filters?.locationId]);
  const showDepartments = hasSelectedLocation && selectedLocationId !== null;

  // The location lives in table.filters (so it reaches the API and the query cache key) but is driven
  // only by the left panel: hide it from the Filters badge/popover and keep it when filters are cleared.
  type FilterState = Record<string, unknown>;
  const withoutLocation = (filters: FilterState = {}) =>
    Object.fromEntries(Object.entries(filters).filter(([key]) => key !== "locationId"));
  const tableView = {
    ...table,
    filters: withoutLocation(table.filters),
    setFilters: (next: FilterState | ((prev: FilterState) => FilterState)) =>
      table.setFilters((prev: FilterState) => {
        const visible = typeof next === "function" ? next(withoutLocation(prev)) : next;
        return { ...withoutLocation(visible), locationId: prev?.locationId };
      }),
    clearFilters: () => table.setFilters((prev: FilterState) => ({ locationId: prev?.locationId })),
  };

  const handleSelectLocation = (id: number | null) => {
    setHasSelectedLocation(id !== null);
    table.setPage(0);
    table.setFilters((prev: any) => {
      const next = { ...prev };
      if (id !== null) {
        next.locationId = id;
      } else {
        delete next.locationId;
      }
      return next;
    });
  };

  // Location Mutations
  const locationMutation = useMutation({
    mutationFn: async (data: LocationDTO) => {
      if (data.id) {
        return locationApi.update(String(data.id), data);
      }
      return locationApi.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["locations-all"] });
      queryClient.invalidateQueries({
        queryKey: ["relation", "department", "locationId"],
      });
      setLocationModalOpen(false);
      setEditingLocation(null);
      toast.success("Location saved successfully.");
    },
    onError: () => {
      toast.error("Failed to save location. Please check the details.");
    },
  });

  const deleteLocationMutation = useMutation({
    mutationFn: async (id: string) => {
      return locationApi.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["locations-all"] });
      queryClient.invalidateQueries({
        queryKey: ["relation", "department", "locationId"],
      });
      queryClient.invalidateQueries({ queryKey: ["department"] });
      if (selectedLocationId === Number(deleteTarget?.id)) {
        handleSelectLocation(null);
      }
      toast.success(
        `Location "${deleteTarget?.locationName || deleteTarget?.locationCode}" deleted successfully.`,
      );
      setDeleteDialogOpen(false);
      setDeleteTarget(null);
    },
    onError: () => {
      toast.error("Failed to delete location. Please try again.");
    },
  });

  // Action Handlers for Locations
  const handleOpenAddLocation = () => {
    setEditingLocation(null);
    setLocationModalOpen(true);
  };

  const handleEditLocation = (loc: LocationDTO) => {
    setEditingLocation(loc);
    setLocationModalOpen(true);
  };

  const handleDeleteLocation = (loc: LocationDTO) => {
    setDeleteTarget(loc);
    setDeleteDialogOpen(true);
  };

  return (
    <PageScaffold
      title="Location & Department"
      description="Manage locations, the department hierarchy and organizational information."
      fill
      pathName={{
        "location-department": "Location & Department",
        departments: "Location & Department",
        locations: "Location & Department",
      }}
    >
      <div className="flex-1 flex flex-col md:flex-row gap-6 min-h-0 h-full w-full">
        {/* Left Column: Location hierarchy */}
        <div className="w-full md:w-64 lg:w-70 xl:w-72 shrink-0">
          <LocationHierarchy
            locations={locations}
            selectedLocationId={selectedLocationId}
            onSelectLocation={handleSelectLocation}
            onAddLocation={handleOpenAddLocation}
            onEditLocation={handleEditLocation}
            onDeleteLocation={handleDeleteLocation}
            loading={locationsQuery.isLoading}
          />
        </div>

        {/* Right Column: Departments standard ProTable (only after a location is chosen).
            overflow-x-auto keeps the toolbar's Create button reachable on ~1440px screens. */}
        <div className="flex-1 min-w-0 min-h-0 h-full overflow-x-auto overflow-y-hidden">
          {showDepartments ? (
            <ProTable table={tableView} />
          ) : (
            <div className="h-full flex flex-col items-center justify-center gap-3 p-8 text-center text-muted-foreground bg-card border rounded-xl shadow-xs">
              <MapPin className="h-12 w-12 text-muted-foreground/40" />
              <p className="font-medium text-sm">Please select a location from the left panel</p>
              <p className="text-xs text-muted-foreground/80">Departments of that location will appear here.</p>
            </div>
          )}
        </div>
      </div>

      {/* Location Modals */}
      <LocationModal
        open={locationModalOpen}
        onOpenChange={setLocationModalOpen}
        location={editingLocation}
        onSubmit={async (data) => {
          await locationMutation.mutateAsync(data);
        }}
        loading={locationMutation.isPending}
      />

      <ConfirmDeleteDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Delete Location?"
        description={`Are you sure you want to delete "${deleteTarget?.locationName || deleteTarget?.locationCode || "this location"
          }"? Associated departments may be affected.`}
        onConfirm={async () => {
          if (deleteTarget?.id) {
            await deleteLocationMutation.mutateAsync(String(deleteTarget.id));
          }
        }}
        loading={deleteLocationMutation.isPending}
      />
    </PageScaffold>
  );
}

