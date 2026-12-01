import React, { useEffect, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { Button } from "@/shared/components/ui/button";
import { Filter, RotateCcw, RefreshCw } from "lucide-react";
import type { CourseDashboardFilterParams } from "@/features/coursemanagement/types/course-dashboard.types";
import {
  getClassAcademyBrandOptions,
  getClassSkillOptions,
} from "@/features/coursemanagement/api/training-class-lookups.api";
import type { AcademyBrandDTO } from "@/features/coursemanagement/types/academy-brand.types";
import type { TechnicalGroupSummaryDTO } from "@/features/coursemanagement/types/technical-group.types";

interface CourseDashboardFilterBarProps {
  filters: CourseDashboardFilterParams;
  onFilterChange: (filters: CourseDashboardFilterParams) => void;
  onReset: () => void;
  onRefresh: () => void;
  isLoading?: boolean;
}

const AVAILABLE_YEARS = [2026, 2025, 2024, 2023];

export const CourseDashboardFilterBar: React.FC<CourseDashboardFilterBarProps> = ({
  filters,
  onFilterChange,
  onReset,
  onRefresh,
  isLoading = false,
}) => {
  const [brands, setBrands] = useState<AcademyBrandDTO[]>([]);
  const [techGroups, setTechGroups] = useState<TechnicalGroupSummaryDTO[]>([]);

  useEffect(() => {
    getClassAcademyBrandOptions(true)
      .then((data: AcademyBrandDTO[]) => setBrands(data || []))
      .catch((err: unknown) => console.error("Failed to load academy brands:", err));

    getClassSkillOptions()
      .then((data: TechnicalGroupSummaryDTO[]) => setTechGroups(data || []))
      .catch((err: unknown) => console.error("Failed to load technical groups:", err));
  }, []);

  const handleYearChange = (val: string) => {
    onFilterChange({
      ...filters,
      year: val === "ALL" ? null : parseInt(val, 10),
    });
  };

  const handleBrandChange = (val: string) => {
    onFilterChange({
      ...filters,
      brandId: val === "ALL" ? null : parseInt(val, 10),
    });
  };

  const handleTechGroupChange = (val: string) => {
    onFilterChange({
      ...filters,
      technicalGroupId: val === "ALL" ? null : parseInt(val, 10),
    });
  };

  const hasActiveFilters = Boolean(
    filters.year || filters.brandId || filters.technicalGroupId
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border bg-card text-card-foreground shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground mr-1">
          <Filter className="w-4 h-4 text-primary" />
          <span>Filters:</span>
        </div>

        {/* Year Filter */}
        <div className="w-[140px]">
          <Select
            value={filters.year ? String(filters.year) : "ALL"}
            onValueChange={handleYearChange}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="All Years" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Years</SelectItem>
              {AVAILABLE_YEARS.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  Year {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Academy Brand Filter */}
        <div className="w-[180px]">
          <Select
            value={filters.brandId ? String(filters.brandId) : "ALL"}
            onValueChange={handleBrandChange}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="All Brands" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Brands</SelectItem>
              {brands.map((brand) => (
                <SelectItem key={brand.id} value={String(brand.id)}>
                  {brand.name || brand.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Technical Group Filter */}
        <div className="w-[180px]">
          <Select
            value={
              filters.technicalGroupId
                ? String(filters.technicalGroupId)
                : "ALL"
            }
            onValueChange={handleTechGroupChange}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="All Technical Groups" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Technical Groups</SelectItem>
              {techGroups.map((tg) => (
                <SelectItem key={tg.id} value={String(tg.id)}>
                  {tg.name || tg.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Reset Filter Button */}
        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="h-9 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1" />
            Clear Filters
          </Button>
        )}
      </div>

      {/* Refresh Button */}
      <Button
        variant="outline"
        size="sm"
        onClick={onRefresh}
        disabled={isLoading}
        className="h-9 text-xs gap-1.5"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
        <span>Refresh Data</span>
      </Button>
    </div>
  );
};
