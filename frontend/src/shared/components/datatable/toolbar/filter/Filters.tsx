import { useState, useEffect } from "react";
import { Label } from "@/shared/components/ui/label";
import { Input } from "@/shared/components/ui/input";
import { Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { auditApi } from "@/features/usermanagement/api";
import type { FieldSchema } from "@/shared/types";
import { getFilterType } from "./getFilterType";
import { TextFilter } from "./TextFilter";
import { SelectFilter } from "./SelectFilter";
import { BooleanFilter } from "./BooleanFilter";
import { NumberRangeFilter } from "./NumberRangeFilter";
import { DateRangeFilter } from "./DateRangeFilter";
import {
  buildTreeHierarchy,
  formatTreeOptionLabel,
  isHierarchicalData,
} from "@/shared/utils/tree.utils";

interface FiltersProps {
  table: any;
}

function DebouncedActorInput({
  value,
  onChange,
  distinctActors,
}: {
  value: string | undefined;
  onChange: (val: string | undefined) => void;
  distinctActors: string[];
}) {
  const [localVal, setLocalVal] = useState(value || "");

  useEffect(() => {
    setLocalVal(value || "");
  }, [value]);

  useEffect(() => {
    const handler = setTimeout(() => {
      if (localVal !== (value || "")) {
        onChange(localVal || undefined);
      }
    }, 1000);
    return () => clearTimeout(handler);
  }, [localVal, value, onChange]);

  return (
    <div className="space-y-1.5">
      <div className="relative">
        <Search
          size={13}
          className="absolute text-muted-foreground top-1/2 -translate-y-1/2 left-2"
        />
        <Input
          list="audit-actors-list"
          placeholder="Filter actor (search or select)..."
          className="pl-7 h-8 text-xs"
          value={localVal}
          onChange={(e) => setLocalVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              onChange(localVal || undefined);
            }
          }}
        />
        <datalist id="audit-actors-list">
          {distinctActors.map((actor: string) => (
            <option key={actor} value={actor} />
          ))}
        </datalist>
      </div>
      {distinctActors.length > 0 && (
        <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
          {distinctActors.slice(0, 6).map((actor: string) => (
            <button
              key={actor}
              type="button"
              className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors ${
                localVal === actor
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted/50 hover:bg-muted text-muted-foreground border-border"
              }`}
              onClick={() => {
                const next = localVal === actor ? "" : actor;
                setLocalVal(next);
                onChange(next || undefined);
              }}
            >
              {actor}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Filters({ table }: FiltersProps) {
  const isAudit = table?.schema?.entityName === "audit";

  const { data: distinctActors = [] } = useQuery({
    queryKey: ["audit-distinct-actors"],
    queryFn: auditApi.getDistinctActors,
    enabled: Boolean(isAudit),
    staleTime: 60 * 1000,
  });

  const filterableFields = table.schema.fields.filter(
    (f: FieldSchema) => f.filterable
  );

  if (filterableFields.length === 0) return null;

  const setFilterValue = (fieldName: string, val: any) => {
    table.setFilters((prev: any) => ({
      ...prev,
      [fieldName]: val,
    }));
  };

  return (
    <div className="grid gap-3">
      {filterableFields.map((field: FieldSchema) => {
        const filterType = getFilterType(field);
        const value = table.filters?.[field.name];

        const renderFilter = () => {
          switch (filterType) {
            case "text": {
              if (isAudit && field.name === "actor") {
                return (
                  <DebouncedActorInput
                    value={value}
                    onChange={(val) => setFilterValue(field.name, val)}
                    distinctActors={distinctActors}
                  />
                );
              }

              return (
                <TextFilter
                  field={field}
                  value={value}
                  onChange={(val) =>
                    setFilterValue(field.name, val || undefined)
                  }
                />
              );
            }
            case "select": {
              let filterOptions: Array<{ label: string; value: any }> = [];
              if (field.type === "relation" && field.relation) {
                const items = table.relationOptions?.[field.name] ?? [];
                if (isHierarchicalData(items)) {
                  const { flattenedNodes } = buildTreeHierarchy(
                    items,
                    field.relation.valueField,
                    field.relation.labelField
                  );
                  filterOptions = flattenedNodes.map((n) => ({
                    label: formatTreeOptionLabel(n.label, n.depth),
                    value: n.id,
                  }));
                } else {
                  filterOptions = items.map((item: any) => ({
                    label: item[field.relation!.labelField],
                    value: item[field.relation!.valueField],
                  }));
                }
              }
              const filterField =
                field.type === "relation" && field.relation
                  ? { ...field, filterOptions }
                  : field;
              return (
                <SelectFilter
                  field={filterField}
                  value={value}
                  onChange={(val) => setFilterValue(field.name, val)}
                />
              );
            }
            case "boolean":
              return (
                <BooleanFilter
                  field={field}
                  value={value}
                  onChange={(val) => setFilterValue(field.name, val)}
                />
              );
            case "numberRange":
              return (
                <NumberRangeFilter
                  field={field}
                  value={value}
                  onChange={(val) => setFilterValue(field.name, val)}
                />
              );
            case "dateRange":
              return (
                <DateRangeFilter
                  field={field}
                  value={value}
                  onChange={(val) => setFilterValue(field.name, val)}
                />
              );
            default:
              return null;
          }
        };

        return (
          <div key={field.name} className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">
              {field.label}
            </Label>
            {renderFilter()}
          </div>
        );
      })}
    </div>
  );
}
