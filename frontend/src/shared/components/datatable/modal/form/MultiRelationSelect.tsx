import { useState, useMemo } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/shared/components/ui/popover";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { ScrollArea } from "@/shared/components/ui/scroll-area";
import {
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  Search,
  X,
  Building2,
  FolderTree,
  Building,
} from "lucide-react";
import type { FieldSchema, RelationConfig } from "@/shared/types";
import { FieldError } from "./FieldError";
import {
  buildTreeHierarchy,
  isHierarchicalData,
  type HierarchicalNode,
} from "@/shared/utils/tree.utils";

const MAX_VISIBLE_BADGES = 3;

interface MultiRelationSelectProps {
  field: FieldSchema;
  rel: RelationConfig;
  items: any[];
  value: any;
  errorClass: string;
  onChange: (val: any[]) => void;
  fieldErrors?: string[];
}

export function MultiRelationSelect({
  field,
  rel,
  items,
  value,
  errorClass,
  onChange,
  fieldErrors,
}: MultiRelationSelectProps) {
  const [search, setSearch] = useState("");
  const selectedValues: any[] = Array.isArray(value) ? value : [];

  const isHierarchical = useMemo(() => isHierarchicalData(items), [items]);

  const { flattenedNodes, nodeMap } = useMemo(() => {
    if (!isHierarchical) {
      return { flattenedNodes: [], nodeMap: new Map<string, HierarchicalNode>() };
    }
    return buildTreeHierarchy(items, rel.valueField, rel.labelField);
  }, [items, isHierarchical, rel.valueField, rel.labelField]);

  // Track collapsed state for tree nodes
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());

  const toggleCollapse = (nodeId: string | number) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      const strId = String(nodeId);
      if (next.has(strId)) {
        next.delete(strId);
      } else {
        next.add(strId);
      }
      return next;
    });
  };

  const expandAll = () => setCollapsedIds(new Set());
  const collapseAll = () => {
    const parentIds = new Set<string>();
    flattenedNodes.forEach((node) => {
      if (node.children.length > 0) {
        parentIds.add(String(node.id));
      }
    });
    setCollapsedIds(parentIds);
  };

  const selectedItems = useMemo(
    () => {
      const availableItems = isHierarchical
        ? flattenedNodes.map((node) => node.item)
        : items;

      return availableItems.filter((item) =>
        selectedValues.some(
          (v) => v?.toString() === item[rel.valueField]?.toString()
        )
      );
    },
    [items, isHierarchical, flattenedNodes, selectedValues, rel.valueField]
  );

  // Filtered nodes for tree
  const matchingTreeIds = useMemo(() => {
    if (!isHierarchical || !search.trim()) return null;
    const term = search.toLowerCase();
    const matched = new Set<string>();

    flattenedNodes.forEach((node) => {
      if (
        node.label.toLowerCase().includes(term) ||
        node.code?.toLowerCase().includes(term)
      ) {
        matched.add(String(node.id));
        // Keep all ancestors visible
        let curr =
          node.parentId != null ? nodeMap.get(String(node.parentId)) : null;
        while (curr) {
          matched.add(String(curr.id));
          curr =
            curr.parentId != null ? nodeMap.get(String(curr.parentId)) : null;
        }
      }
    });
    return matched;
  }, [isHierarchical, search, flattenedNodes, nodeMap]);

  // Flat list filtered items (for non-hierarchical entities)
  const filteredItems = useMemo(
    () =>
      search.trim()
        ? items.filter((item) =>
            item[rel.labelField]
              ?.toString()
              .toLowerCase()
              .includes(search.toLowerCase())
          )
        : items,
    [items, search, rel.labelField]
  );

  const toggleItem = (itemValue: any) => {
    const strVal = itemValue?.toString();
    const exists = selectedValues.some((v) => v?.toString() === strVal);
    if (exists) {
      onChange(selectedValues.filter((v) => v?.toString() !== strVal));
    } else {
      onChange([...selectedValues, itemValue]);
    }
  };

  const selectAllFiltered = () => {
    const newValues = [...selectedValues];
    const sourceItems = isHierarchical
      ? flattenedNodes
          .filter((n) => (matchingTreeIds ? matchingTreeIds.has(String(n.id)) : true))
          .map((n) => n.item)
      : filteredItems;

    for (const item of sourceItems) {
      const val = item[rel.valueField];
      if (!newValues.some((v) => v?.toString() === val?.toString())) {
        newValues.push(val);
      }
    }
    onChange(newValues);
  };

  const deselectAllFiltered = () => {
    if (isHierarchical) {
      const sourceIds = new Set(
        flattenedNodes
          .filter((n) => (matchingTreeIds ? matchingTreeIds.has(String(n.id)) : true))
          .map((n) => String(n.id))
      );
      onChange(selectedValues.filter((v) => !sourceIds.has(String(v))));
    } else {
      const filteredIds = new Set(
        filteredItems.map((i) => i[rel.valueField]?.toString())
      );
      onChange(selectedValues.filter((v) => !filteredIds.has(v?.toString())));
    }
  };

  const isNodeVisible = (node: HierarchicalNode): boolean => {
    if (matchingTreeIds) {
      return matchingTreeIds.has(String(node.id));
    }
    let curr =
      node.parentId != null ? nodeMap.get(String(node.parentId)) : null;
    while (curr) {
      if (collapsedIds.has(String(curr.id))) {
        return false;
      }
      curr =
        curr.parentId != null ? nodeMap.get(String(curr.parentId)) : null;
    }
    return true;
  };

  const visibleTreeNodes = useMemo(() => {
    if (!isHierarchical) return [];
    return flattenedNodes.filter(isNodeVisible);
  }, [isHierarchical, flattenedNodes, isNodeVisible]);

  return (
    <div className="grid gap-2">
      <Label htmlFor={field.name}>{field.label}</Label>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id={field.name}
            data-field-name={field.name}
            aria-label={field.label}
            aria-invalid={!!fieldErrors?.length}
            aria-describedby={fieldErrors?.length ? `${field.name}-error` : undefined}
            variant="outline"
            className={`w-full justify-between font-normal h-auto min-h-9 ${errorClass}`}
          >
            <div className="flex flex-wrap gap-1 flex-1 overflow-hidden">
              {selectedItems.length > 0 ? (
                <>
                  {selectedItems.slice(0, MAX_VISIBLE_BADGES).map((item) => {
                    const node = nodeMap.get(String(item[rel.valueField]));
                    const pathTitle = node ? node.path : item[rel.labelField];
                    return (
                      <Badge
                        key={item[rel.valueField]}
                        variant="secondary"
                        className="text-xs gap-1 font-normal max-w-[200px] truncate"
                        title={pathTitle}
                      >
                        {isHierarchical && (
                          <Building2 className="h-3 w-3 shrink-0 text-muted-foreground" />
                        )}
                        <span className="truncate">{item[rel.labelField]}</span>
                        <X
                          size={12}
                          className="cursor-pointer hover:text-destructive shrink-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleItem(item[rel.valueField]);
                          }}
                        />
                      </Badge>
                    );
                  })}
                  {selectedItems.length > MAX_VISIBLE_BADGES && (
                    <Badge variant="outline" className="text-xs">
                      +{selectedItems.length - MAX_VISIBLE_BADGES} more
                    </Badge>
                  )}
                </>
              ) : (
                <span className="text-muted-foreground">
                  Select {field.label.toLowerCase()}...
                </span>
              )}
            </div>
            <ChevronDown
              size={14}
              className="shrink-0 ml-2 text-muted-foreground"
            />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[--radix-popover-trigger-width] min-w-[320px] p-0"
          align="start"
        >
          {/* Search & Tree actions */}
          <div className="p-2 border-b flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                placeholder={`Search ${field.label.toLowerCase()}...`}
                className="h-8 pl-8 text-sm"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {isHierarchical && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                title={collapsedIds.size > 0 ? "Expand all" : "Collapse all"}
                onClick={collapsedIds.size > 0 ? expandAll : collapseAll}
              >
                <ChevronsUpDown className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Select all / Clear */}
          <div className="px-2 py-1.5 border-b flex items-center justify-between bg-muted/20">
            <span className="text-xs text-muted-foreground font-medium">
              {selectedItems.length}/{isHierarchical ? flattenedNodes.length : items.length} selected
            </span>
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-xs px-2"
                onClick={selectAllFiltered}
              >
                Select all
              </Button>
              {selectedValues.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 text-xs px-2 text-destructive hover:text-destructive"
                  onClick={
                    search.trim() ? deselectAllFiltered : () => onChange([])
                  }
                >
                  Clear all
                </Button>
              )}
            </div>
          </div>

          {/* Options List */}
          <ScrollArea className="h-[260px]">
            <div className="p-1.5">
              {isHierarchical ? (
                /* Hierarchical Tree Rendering */
                visibleTreeNodes.length > 0 ? (
                  visibleTreeNodes.map((node) => {
                    const itemVal = node.id;
                    const checked = selectedValues.some(
                      (v) => v?.toString() === itemVal?.toString()
                    );
                    const isCollapsed = collapsedIds.has(String(node.id));
                    const hasChildren = node.children.length > 0;

                    return (
                      <div
                        key={itemVal}
                        className={`flex items-center gap-1.5 py-1.5 pr-2 rounded-md transition-colors cursor-pointer group text-sm select-none ${
                          checked
                            ? "bg-accent/60 font-medium text-accent-foreground"
                            : "hover:bg-accent/30 text-foreground"
                        }`}
                        style={{ paddingLeft: `${node.depth * 18 + 6}px` }}
                        onClick={() => toggleItem(itemVal)}
                      >
                        {/* Expand / Collapse toggle */}
                        {hasChildren ? (
                          <button
                            type="button"
                            className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground shrink-0 transition-transform"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleCollapse(node.id);
                            }}
                          >
                            {isCollapsed ? (
                              <ChevronRight className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        ) : (
                          <span className="w-4.5 shrink-0 flex items-center justify-center">
                            <span className="h-1 w-1 rounded-full bg-muted-foreground/30" />
                          </span>
                        )}

                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleItem(itemVal)}
                          onClick={(e) => e.stopPropagation()}
                          className="mr-1"
                        />

                        {/* Hierarchical icon */}
                        {node.depth === 0 ? (
                          <Building2 className="h-4 w-4 text-primary shrink-0" />
                        ) : hasChildren ? (
                          <FolderTree className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                        ) : (
                          <Building className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        )}

                        <span className="truncate flex-1">
                          {node.label}
                          {node.code && node.code !== node.label && (
                            <span className="ml-1.5 text-xs text-muted-foreground font-mono">
                              ({node.code})
                            </span>
                          )}
                        </span>

                        {node.depth > 0 && (
                          <span
                            className="text-[10px] text-muted-foreground/60 hidden group-hover:inline-block truncate max-w-[120px]"
                            title={node.path}
                          >
                            {node.path}
                          </span>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="px-2 py-6 text-sm text-center text-muted-foreground">
                    {items.length === 0
                      ? "No departments available"
                      : "No matching departments found"}
                  </div>
                )
              ) : (
                /* Standard Flat Rendering (for non-hierarchical relations like roles/skills) */
                filteredItems.length > 0 ? (
                  filteredItems.map((item) => {
                    const itemVal = item[rel.valueField];
                    const checked = selectedValues.some(
                      (v) => v?.toString() === itemVal?.toString()
                    );
                    return (
                      <div
                        key={itemVal}
                        className={`flex items-center gap-2 px-2 py-1.5 rounded-sm hover:bg-accent cursor-pointer ${
                          checked ? "bg-accent/50 font-medium" : ""
                        }`}
                        onClick={() => toggleItem(itemVal)}
                      >
                        <Checkbox checked={checked} />
                        <span className="text-sm">{item[rel.labelField]}</span>
                      </div>
                    );
                  })
                ) : (
                  <div className="px-2 py-6 text-sm text-center text-muted-foreground">
                    {items.length === 0
                      ? "No options available"
                      : "No results found"}
                  </div>
                )
              )}
            </div>
          </ScrollArea>
        </PopoverContent>
      </Popover>
      <FieldError id={`${field.name}-error`} errors={fieldErrors} />
    </div>
  );
}
