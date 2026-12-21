import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import {
  getClassAcademyBrandOptions,
  getClassProgramOptions,
  trainingClassLookupQueryKeys,
} from "../api/training-class-lookups.api";
import type { ClassStatus, TrainingClassFilterDTO } from "../types/training-class.types";
import { TRAINING_CLASS_STATUS } from "../utils/training-class.utils";

interface TrainingClassFilterPopoverProps {
  filters: TrainingClassFilterDTO;
  onApplyFilters: (filters: TrainingClassFilterDTO) => void;
  onClearFilters: () => void;
}

export function TrainingClassFilterPopover({
  filters,
  onApplyFilters,
  onClearFilters,
}: TrainingClassFilterPopoverProps) {
  const fieldId = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<TrainingClassFilterDTO>(filters);
  const programs = useQuery({
    queryKey: trainingClassLookupQueryKeys.programs,
    queryFn: getClassProgramOptions,
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });
  const brands = useQuery({
    queryKey: trainingClassLookupQueryKeys.academyBrands(),
    queryFn: () => getClassAcademyBrandOptions(),
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });
  const activeCount = [filters.status, filters.programId, filters.academyBrandId]
    .filter((value) => value != null).length;

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) setDraft(filters);
    setOpen(nextOpen);
  }

  function handleReset() {
    const cleared = { ...filters };
    delete cleared.status;
    delete cleared.programId;
    delete cleared.academyBrandId;
    setDraft(cleared);
    onClearFilters();
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="h-10 gap-2 rounded-lg px-3.5">
          <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
          Filter
          {activeCount > 0 && (
            <Badge className="h-5 min-w-5 rounded-full px-1.5" aria-label={`${activeCount} applied filters`}>
              {activeCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] space-y-4 rounded-xl p-4">
        <div className="flex items-center justify-between border-b pb-3">
          <h2 className="text-sm font-semibold">Filter Classes</h2>
          <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0"
            aria-label="Close class filters" onClick={() => setOpen(false)}>
            <X aria-hidden="true" className="h-4 w-4" />
          </Button>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${fieldId}-status`}>Status</Label>
          <Select value={draft.status ?? "ALL"}
            onValueChange={(value) => setDraft((previous) => ({
              ...previous, status: value === "ALL" ? undefined : value as ClassStatus,
            }))}>
            <SelectTrigger id={`${fieldId}-status`} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem>
              {(Object.keys(TRAINING_CLASS_STATUS) as ClassStatus[]).map((status) => (
                <SelectItem key={status} value={status}>{TRAINING_CLASS_STATUS[status].label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${fieldId}-program`}>Program</Label>
          <Select value={String(draft.programId ?? "ALL")} disabled={programs.isPending || programs.isError}
            onValueChange={(value) => setDraft((previous) => ({
              ...previous, programId: value === "ALL" ? undefined : Number(value),
            }))}>
            <SelectTrigger id={`${fieldId}-program`} className="w-full">
              <SelectValue placeholder={programs.isPending ? "Loading programs..." : "All programs"} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All programs</SelectItem>
              {(programs.data ?? []).map((program) => (
                <SelectItem key={program.id} value={String(program.id)}>
                  {program.code} ({program.version}) — {program.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {programs.isError && (
            <div role="alert" className="space-y-1 text-sm text-destructive">
              <p>Failed to load programs.</p>
              <Button type="button" size="sm" variant="outline" onClick={() => void programs.refetch()}>Retry programs</Button>
            </div>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${fieldId}-site`}>Site</Label>
          <Select value={String(draft.academyBrandId ?? "ALL")} disabled={brands.isPending || brands.isError}
            onValueChange={(value) => setDraft((previous) => ({
              ...previous, academyBrandId: value === "ALL" ? undefined : Number(value),
            }))}>
            <SelectTrigger id={`${fieldId}-site`} className="w-full">
              <SelectValue placeholder={brands.isPending ? "Loading sites..." : "All sites"} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All sites</SelectItem>
              {(brands.data ?? []).map((brand) => (
                <SelectItem key={brand.id} value={String(brand.id)}>{brand.name} ({brand.code})</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {brands.isError && (
            <div role="alert" className="space-y-1 text-sm text-destructive">
              <p>Failed to load sites.</p>
              <Button type="button" size="sm" variant="outline" onClick={() => void brands.refetch()}>Retry sites</Button>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 border-t pt-3">
          <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
            <RotateCcw aria-hidden="true" className="h-4 w-4" /> Reset
          </Button>
          <Button type="button" size="sm" onClick={() => { onApplyFilters(draft); setOpen(false); }}>
            Apply filters
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
