import { Plus, MapPin, Edit2, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { TooltipWrapper } from "@/shared/components/datatable/common/TooltipWrapper";
import { HierarchySidebar } from "@/shared/components/hierarchy";
import type { LocationDTO } from "@/features/usermanagement/types";

interface LocationHierarchyProps {
  locations: LocationDTO[];
  selectedLocationId: number | null;
  onSelectLocation: (id: number | null) => void;
  onAddLocation: () => void;
  onEditLocation: (location: LocationDTO) => void;
  onDeleteLocation: (location: LocationDTO) => void;
  loading?: boolean;
}

export function LocationHierarchy({
  locations,
  selectedLocationId,
  onSelectLocation,
  onAddLocation,
  onEditLocation,
  onDeleteLocation,
  loading = false,
}: LocationHierarchyProps) {
  return (
    <HierarchySidebar<LocationDTO>
      title="Location"
      icon={MapPin}
      headerActions={
        <TooltipWrapper content="Add new location">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-7 w-7 rounded-lg border-muted-foreground/30 hover:border-foreground hover:text-foreground"
            onClick={onAddLocation}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </TooltipWrapper>
      }
      searchPlaceholder="Filter locations..."
      items={locations}
      selectedId={selectedLocationId}
      onSelect={(id) => onSelectLocation(id !== null ? Number(id) : null)}
      getId={(loc) => loc.id!}
      getLabel={(loc) => loc.locationName || loc.locationCode || ""}
      searchFilter={(loc, term) =>
        Boolean(
          loc.locationName?.toLowerCase().includes(term) ||
          loc.locationCode?.toLowerCase().includes(term)
        )
      }
      rootGroupLabel="Viet Nam"
      renderActions={(loc) => (
        <>
          <TooltipWrapper content="Edit Location">
            <button
              type="button"
              className="p-1 hover:text-foreground text-muted-foreground transition-colors"
              onClick={() => onEditLocation(loc)}
            >
              <Edit2 className="h-3 w-3" />
            </button>
          </TooltipWrapper>
          <TooltipWrapper content="Delete Location">
            <button
              type="button"
              className="p-1 hover:text-destructive text-muted-foreground transition-colors"
              onClick={() => onDeleteLocation(loc)}
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </TooltipWrapper>
        </>
      )}
      loading={loading}
      emptyMessage="No locations found"
    />
  );
}
