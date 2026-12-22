import { PageScaffold } from "@/shared/components/page/PageScaffold";
import "./location-department-page.css";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { MapPin } from "lucide-react";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";

import { locationApi } from "@/features/usermanagement/api";
import { entityConfig as departmentConfig } from "@/features/usermanagement/crud-configs/department.config";
import type { LocationDTO } from "@/features/usermanagement/types";

import { ProTable } from "@/shared/components/datatable/ProTable";
import { useProTable } from "@/shared/components/datatable/hook/useProTable";
import { ConfirmDeleteDialog } from "./components/ConfirmDeleteDialog";
import { LocationHierarchy } from "./components/LocationHierarchy";
import { LocationModal } from "./components/LocationModal";
import { DepartmentImportAction } from "./components/DepartmentImportAction";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { FormModal } from "@/shared/components/datatable/modal/form/FormModal";
import { useConsumeCopilotDraft } from "@/shared/components/copilot/CopilotContext";

export default function LocationDepartmentPage() {
  const queryClient = useQueryClient();
  const { access, hasPermission, hasGlobalPermission } = usePermissions();
  const canCreateLocation = hasPermission("LOCATION_CREATE");
  const canUpdateLocation = hasPermission("LOCATION_UPDATE");
  const canDeleteLocation = hasPermission("LOCATION_DELETE");
  const scopedDepartmentCreate = hasPermission("DEPARTMENT_CREATE") && !hasGlobalPermission("DEPARTMENT_CREATE");
  const scopedDepartmentUpdate = hasPermission("DEPARTMENT_UPDATE") && !hasGlobalPermission("DEPARTMENT_UPDATE");

  // Location Modal & Delete states
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<LocationDTO | null>(null);
  const [locationPrefill, setLocationPrefill] = useState<Partial<LocationDTO> | null>(null);
  const [locationPrefilledFields, setLocationPrefilledFields] = useState<string[]>([]);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LocationDTO | null>(null);

  // Department ProTable setup (matches User and Permission pages).
  // Departments are only loaded once a location is selected (see canRead below).
  const [hasSelectedLocation, setHasSelectedLocation] = useState(false);
  const [departmentPrefill, setDepartmentPrefill] = useState<Record<string, unknown> | null>(null);
  const [departmentPrefilledFields, setDepartmentPrefilledFields] = useState<string[]>([]);
  const pendingDeptOpenRef = useRef(false);
  const pendingDeptLocationQueryRef = useRef(false);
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
  const departmentFormSchema = useMemo(() => ({
    ...departmentConfig.schema,
    fields: departmentConfig.schema.fields.map((field) =>
      field.name === "locationId"
        ? { ...field, defaultValue: selectedLocationId, editable: !scopedDepartmentCreate && !scopedDepartmentUpdate }
        : (field.name === "parentDepartmentId" && (scopedDepartmentCreate || scopedDepartmentUpdate))
          ? {
              ...field,
              label: "Parent Department *",
              validation: { ...field.validation, required: true },
              relation: { ...field.relation, allowRoot: false },
            }
          : field,
    ),
  }), [selectedLocationId, scopedDepartmentCreate, scopedDepartmentUpdate]);
  const selectedLocation = locations.find((location) => Number(location.id) === selectedLocationId);
  const selectedLocationLabel = selectedLocation?.locationName || selectedLocation?.locationCode || "selected location";
  const selectedLocationDisplay = selectedLocation?.locationName && selectedLocation?.locationCode
    ? `${selectedLocationLabel} (${selectedLocation.locationCode})`
    : selectedLocationLabel;
  const locationOptions: LocationDTO[] = table.relationOptions.locationId ?? [];
  const relationOptions = selectedLocation && !locationOptions.some((location) => Number(location.id) === selectedLocationId)
    ? { ...table.relationOptions, locationId: [...locationOptions, selectedLocation] }
    : table.relationOptions;
  const assignedRootDepartmentIds = useMemo(() => new Set(
    (access?.roleAssignments ?? [])
      .filter((assignment) => assignment.scopeType === "DEPARTMENT"
        && assignment.departmentId != null
        && ["ADMIN", "DEPARTMENT_MANAGER"].includes(assignment.roleCode.toUpperCase()))
      .map((assignment) => Number(assignment.departmentId)),
  ), [access?.roleAssignments]);

  // The location lives in table.filters (so it reaches the API and the query cache key) but is driven
  // only by the left panel: hide it from the Filters badge/popover and keep it when filters are cleared.
  type FilterState = Record<string, unknown>;
  const withoutLocation = (filters: FilterState = {}) =>
    Object.fromEntries(Object.entries(filters).filter(([key]) => key !== "locationId"));
  const tableView = {
    ...table,
    schema: departmentFormSchema,
    relationOptions,
    // The generic import does not carry a location. Use the scoped action below instead.
    permission: { ...table.permission, canImport: false },
    filters: withoutLocation(table.filters),
    setFilters: (next: FilterState | ((prev: FilterState) => FilterState)) =>
      table.setFilters((prev: FilterState) => {
        const visible = typeof next === "function" ? next(withoutLocation(prev)) : next;
        return { ...withoutLocation(visible), locationId: prev?.locationId };
      }),
    clearFilters: () => table.setFilters((prev: FilterState) => ({ locationId: prev?.locationId })),
  };

  const handleSelectLocation = (id: number | null) => {
    if (id !== selectedLocationId) {
      table.setSelected([]);
    }
    setHasSelectedLocation(id !== null);
    table.setPage(0);
    table.setFilters((prev: FilterState) => {
      const next = { ...prev };
      if (id !== null) {
        next.locationId = id;
      } else {
        delete next.locationId;
      }
      return next;
    });
    if (id !== null && pendingDeptOpenRef.current) {
      pendingDeptLocationQueryRef.current = false;
      setDepartmentPrefill((prefill) => prefill ? { ...prefill, locationId: id } : prefill);
      pendingDeptOpenRef.current = false;
      table.openCreate();
    }
  };

  useConsumeCopilotDraft("CREATE_LOCATION", (draft) => {
    setEditingLocation(null);
    const allowedFields = new Set(["locationCode", "locationName", "address"]);
    const prefill = Object.fromEntries(Object.entries(draft.fields).filter(([field]) => allowedFields.has(field))) as Partial<LocationDTO>;
    setLocationPrefill(prefill);
    setLocationPrefilledFields(Object.keys(prefill));
    setLocationModalOpen(true);
  }, canCreateLocation);

  useConsumeCopilotDraft("CREATE_DEPARTMENT", (draft) => {
    const allowedFields = new Set(["code", "name", "description", "locationId", "parentDepartmentId"]);
    const prefill = Object.fromEntries(Object.entries(draft.fields).filter(([field]) => allowedFields.has(field)));
    const targetLocationId = prefill.locationId ?? selectedLocationId ?? (locations.length === 1 ? locations[0].id : null);
    setDepartmentPrefill(prefill);
    setDepartmentPrefilledFields(Object.keys(prefill));
    if (targetLocationId != null) {
      pendingDeptLocationQueryRef.current = false;
      pendingDeptOpenRef.current = false;
      handleSelectLocation(Number(targetLocationId));
      table.openCreate();
    } else {
      pendingDeptOpenRef.current = true;
      pendingDeptLocationQueryRef.current = locations.length === 0 && locationsQuery.isFetching;
      if (!pendingDeptLocationQueryRef.current) {
        toast.info("Select a location on the left to continue creating this department.");
      }
    }
  }, !!table.permission?.canCreate);

  useEffect(() => {
    if (!pendingDeptLocationQueryRef.current || locationsQuery.isFetching) return;
    pendingDeptLocationQueryRef.current = false;
    const targetLocationId = selectedLocationId ?? (locations.length === 1 ? locations[0].id : null);
    if (targetLocationId != null) {
      handleSelectLocation(Number(targetLocationId));
    } else {
      toast.info("Select a location on the left to continue creating this department.");
    }
  }, [handleSelectLocation, locations, locationsQuery.isFetching, selectedLocationId]);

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
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to delete location. Please try again."));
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
      className="um-location-department-page"
      pathName={{
        "location-department": "Location & Department",
        departments: "Location & Department",
        locations: "Location & Department",
      }}
    >
      <div className="flex-1 flex flex-col md:flex-row gap-6 min-h-0 w-full">
        {/* Left Column: Location hierarchy */}
        <div className="w-full md:w-64 lg:w-70 xl:w-72 shrink-0 min-h-[450px] md:min-h-0">
          <LocationHierarchy
            locations={locations}
            selectedLocationId={selectedLocationId}
            onSelectLocation={handleSelectLocation}
            onAddLocation={handleOpenAddLocation}
            onEditLocation={handleEditLocation}
            onDeleteLocation={handleDeleteLocation}
            canCreateLocation={canCreateLocation}
            canUpdateLocation={canUpdateLocation}
            canDeleteLocation={canDeleteLocation}
            loading={locationsQuery.isLoading}
          />
        </div>

        {/* Right Column: Departments standard ProTable (only after a location is chosen).
            overflow-x-auto keeps the toolbar's Create button reachable on ~1440px screens. */}
        <div className="flex-1 flex flex-col min-w-0 min-h-[450px] md:min-h-0 overflow-x-auto">
          {showDepartments ? (
            <>
              <div className="shrink-0 mb-3 rounded-lg border bg-muted/30 px-4 py-3">
                <h2 className="text-sm font-semibold">Departments in {selectedLocationDisplay}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Import applies only to this location. Rows with a different location are rejected.
                </p>
              </div>
              <div className="flex-1 flex flex-col min-h-0">
                <ProTable
                  table={tableView}
                  renderFormModal={({ open, onClose, schema, initial, onSubmit }) => {
                    const isScoped = initial ? scopedDepartmentUpdate : scopedDepartmentCreate;
                    const permission = initial ? "DEPARTMENT_UPDATE" : "DEPARTMENT_CREATE";
                    const scopeIds = access?.permissionScopes?.[permission]?.departmentIds ?? [];
                    const scopedOptions = (relationOptions.parentDepartmentId ?? [])
                      .filter((option: { id?: number }) => !isScoped || scopeIds.includes(Number(option.id)));
                    const isAssignedRoot = !!initial?.id && assignedRootDepartmentIds.has(Number(initial.id));
                    const formSchema = {
                      ...schema,
                      fields: schema.fields.map((field: { name: string; editable?: boolean; relation?: Record<string, unknown> }) => {
                        if (!isScoped) return field;
                        if (field.name === "parentDepartmentId" && isAssignedRoot) return { ...field, editable: false };
                        if (field.name === "isActive" && isAssignedRoot) return { ...field, editable: false };
                        return field;
                      }),
                    };
                    return (
                      <FormModal
                        appearance="management"
                        open={open}
                        schema={formSchema}
                        initial={initial}
                        prefill={initial ? null : departmentPrefill}
                        prefilledFields={initial ? undefined : departmentPrefilledFields}
                        title={initial ? "Edit" : "Create"}
                        isSubmitting={table.isSubmitting}
                        relationOptions={{ ...relationOptions, parentDepartmentId: scopedOptions }}
                        fieldErrors={table.fieldErrors}
                        onSubmit={onSubmit}
                        onClose={(open) => { onClose(open); if (!open) { setDepartmentPrefill(null); setDepartmentPrefilledFields([]); } }}
                      />
                    );
                  }}
                  leadingActions={
                    <DepartmentImportAction
                      key={selectedLocationId}
                      locationId={selectedLocationId}
                      locationLabel={selectedLocationDisplay}
                      canImport={!!table.permission?.canImport}
                    />
                  }
                />
              </div>
            </>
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
        location={editingLocation}
        prefill={editingLocation ? null : locationPrefill}
        prefilledFields={editingLocation ? undefined : locationPrefilledFields}
        onOpenChange={(open) => { setLocationModalOpen(open); if (!open) { setLocationPrefill(null); setLocationPrefilledFields([]); } }}
        onSubmit={async (data) => {
          await locationMutation.mutateAsync(data);
          setLocationPrefill(null);
          setLocationPrefilledFields([]);
        }}
        loading={locationMutation.isPending}
      />

      <ConfirmDeleteDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Delete Location?"
        description={`Are you sure you want to delete "${deleteTarget?.locationName || deleteTarget?.locationCode || "this location"
          }"? All departments must be moved or removed first.`}
        onConfirm={async () => {
          if (deleteTarget?.id) {
            deleteLocationMutation.mutate(String(deleteTarget.id));
          }
        }}
        loading={deleteLocationMutation.isPending}
      />
    </PageScaffold>
  );
}

