import { useEffect, useState } from "react";
import { SlidersHorizontal, X, RotateCcw } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/shared/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { technicalGroupApi } from "../api/technical-group.api";
import type { TopicFilterDTO, TopicStatus } from "../types/topic.types";

interface TopicFilterPopoverProps {
  filters: TopicFilterDTO;
  onApplyFilters: (newFilters: TopicFilterDTO) => void;
  onClearFilters: () => void;
}

export function TopicFilterPopover({
  filters,
  onApplyFilters,
  onClearFilters,
}: TopicFilterPopoverProps) {
  const [open, setOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState<TopicFilterDTO>(filters);

  useEffect(() => {
    setDraftFilters(filters);
  }, [filters]);

  const { data: technicalGroupsData } = useQuery({
    queryKey: ["technical-groups-filter-options"],
    queryFn: () => technicalGroupApi.getPage({ page: 0, size: 100 }),
    staleTime: 5 * 60 * 1000,
  });

  const technicalGroups = technicalGroupsData?.content || [];

  // Count active filters
  const activeCount = [
    draftFilters.status,
    draftFilters.technicalGroupId,
    draftFilters.version,
  ].filter((val) => val !== undefined && val !== "" && val !== null).length;

  const handleApply = () => {
    onApplyFilters(draftFilters);
    setOpen(false);
  };

  const handleClear = () => {
    const emptyFilters: TopicFilterDTO = {
      search: filters.search,
      status: "",
      technicalGroupId: "",
      version: "",
    };
    setDraftFilters(emptyFilters);
    onClearFilters();
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="h-10 px-3.5 gap-2 border-border/80 text-foreground font-medium hover:bg-muted transition-colors rounded-lg"
        >
          <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
          <span>Filter</span>
          {activeCount > 0 && (
            <Badge className="h-5 min-w-5 px-1.5 text-xs rounded-full bg-primary text-primary-foreground font-semibold flex items-center justify-center">
              {activeCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-84 p-4 shadow-lg border rounded-xl" align="end">
        <div className="flex items-center justify-between pb-3 border-b mb-4">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            <span>Filter Topics</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 rounded-full"
            onClick={() => setOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-4 text-sm">
          {/* Status Filter */}
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground font-medium">Status</Label>
            <Select
              value={draftFilters.status || "ALL"}
              onValueChange={(val) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  status: val === "ALL" ? "" : (val as TopicStatus),
                }))
              }
            >
              <SelectTrigger className="w-full h-9">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Technical Group Filter */}
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground font-medium">Technical Group</Label>
            <Select
              value={String(draftFilters.technicalGroupId || "ALL")}
              onValueChange={(val) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  technicalGroupId: val === "ALL" ? "" : val,
                }))
              }
            >
              <SelectTrigger className="w-full h-9">
                <SelectValue placeholder="All Technical Groups" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Technical Groups</SelectItem>
                {technicalGroups.map((tg: any) => (
                  <SelectItem key={tg.id} value={String(tg.id)}>
                    {tg.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Version Filter */}
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground font-medium">Version</Label>
            <Input
              placeholder="e.g. 1.0, 1.1"
              className="h-9"
              value={draftFilters.version || ""}
              onChange={(e) =>
                setDraftFilters((prev) => ({ ...prev, version: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t mt-4 gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs text-muted-foreground gap-1 px-2.5"
            onClick={handleClear}
            disabled={activeCount === 0}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
          <Button
            size="sm"
            className="h-8 text-xs px-4 bg-primary text-primary-foreground font-medium"
            onClick={handleApply}
          >
            Apply Filters
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
