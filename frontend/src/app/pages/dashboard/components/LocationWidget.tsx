import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom"; // Import useNavigate
import { ChevronRight, Globe } from "lucide-react";
import { locationApi } from "@/features/usermanagement/api/location.api";
import type { LocationDTO } from "@/features/usermanagement/types";

export function LocationWidget() {
  const navigate = useNavigate(); // Khởi tạo navigate
  const [locations, setLocations] = useState<LocationDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLocations();
  }, []);

  const loadLocations = async () => {
    try {
      const response = await locationApi.getPage({ page: 0, size: 100 });
      const data = response?.content || (Array.isArray(response) ? response : []);
      setLocations(data);
    } catch (error) {
      console.error("Failed to load locations for widget:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleNavigateToLocation = () => {
    navigate("/location-department");
  };

  return (
    <div className="bg-card text-card-foreground flex h-[420px] flex-col rounded-xl border shadow-xs lg:h-[470px]">
      {/* <div 
        onClick={handleNavigateToLocation}
        className="p-4 pb-3 border-b flex items-center justify-between cursor-pointer hover:bg-muted/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-foreground" />
          <h2 className="font-semibold text-base tracking-tight hover:underline">
            Location Hierarchy
          </h2>
        </div>
        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground border">
          {locations.length} Locations
        </span>
      </div> */}

      {/* Content List */}
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
        {/* "All Locations" Option */}
        <button
          type="button"
          onClick={handleNavigateToLocation}
          className="w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors group text-left text-foreground hover:bg-muted/60"
        >
          <div className="flex items-center gap-2 cursor-pointer">
            <Globe className="h-4 w-4 text-muted-foreground group-hover:text-foreground" />
            <span>All Locations</span>
          </div>
          <span className="text-xs text-muted-foreground">({locations.length})</span>
        </button>

        <div className="pt-2">
          <div className="px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Viet Nam
          </div>

          <div className="space-y-0.5 pl-2 mt-1">
            {loading ? (
              <div className="py-6 text-center text-xs text-muted-foreground animate-pulse">
                Loading locations...
              </div>
            ) : locations.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">
                No locations found
              </div>
            ) : (
              locations.map((loc) => (
                <div
                  key={loc.id}
                  onClick={handleNavigateToLocation}
                  className="group flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-all cursor-pointer text-foreground/90 hover:bg-muted/60 hover:text-foreground"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-transform" />
                    <span className="truncate">{loc.locationName || loc.locationCode}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}