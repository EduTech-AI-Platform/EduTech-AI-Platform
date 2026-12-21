import { Plus, MapPin, Edit2, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { TooltipWrapper } from "@/shared/components/datatable/common/TooltipWrapper";
import { OrganizationSidebar } from "./OrganizationSidebar";
import type { LocationDTO } from "@/features/usermanagement/types";
import { LocationDataActions } from "./LocationDataActions";

const getLocationId = (location: LocationDTO) => location.id!;
const getLocationLabel = (location: LocationDTO) => location.locationName || location.locationCode || "";
const matchLocation = (location: LocationDTO, term: string) =>
  Boolean(location.locationName?.toLowerCase().includes(term) || location.locationCode?.toLowerCase().includes(term));

interface LocationHierarchyProps {
  locations: LocationDTO[];
  selectedLocationId: number | null;
  onSelectLocation: (id: number | null) => void;
  onAddLocation: () => void;
  onEditLocation: (location: LocationDTO) => void;
  onDeleteLocation: (location: LocationDTO) => void;
  canCreateLocation: boolean;
  canUpdateLocation: boolean;
  canDeleteLocation: boolean;
  loading?: boolean;
}

export function LocationHierarchy({
  locations,
  selectedLocationId,
  onSelectLocation,
  onAddLocation,
  onEditLocation,
  onDeleteLocation,
  canCreateLocation,
  canUpdateLocation,
  canDeleteLocation,
  loading = false,
}: LocationHierarchyProps) {
  return (
    <OrganizationSidebar<LocationDTO>
      title="Location"
      icon={MapPin}
      headerActions={
        <>
          <LocationDataActions />
          {canCreateLocation && <TooltipWrapper content="Add new location">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Add new location"
              className="h-7 w-7 rounded-lg border-muted-foreground/30 hover:border-foreground hover:text-foreground"
              onClick={onAddLocation}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </TooltipWrapper>}
        </>
      }
      searchPlaceholder="Filter locations..."
      items={locations}
      selectedId={selectedLocationId}
      onSelect={(id) => onSelectLocation(id !== null ? Number(id) : null)}
      getId={getLocationId}
      getLabel={getLocationLabel}
      searchFilter={matchLocation}
      rootGroupLabel="Viet Nam"
      renderActions={(loc) => (
        <>
          {canUpdateLocation && <TooltipWrapper content="Edit Location">
            <button
              type="button"
              aria-label="Edit Location"
              className="p-1 hover:text-foreground text-muted-foreground transition-colors"
              onClick={() => onEditLocation(loc)}
            >
              <Edit2 className="h-3 w-3" />
            </button>
          </TooltipWrapper>}
          {canDeleteLocation && <TooltipWrapper content="Delete Location">
            <button
              type="button"
              aria-label="Delete Location"
              className="p-1 hover:text-destructive text-muted-foreground transition-colors"
              onClick={() => onDeleteLocation(loc)}
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </TooltipWrapper>}
        </>
      )}
      loading={loading}
      emptyMessage="No locations found"
    />
  );
}
