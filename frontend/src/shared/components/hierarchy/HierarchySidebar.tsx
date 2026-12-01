import React, { useState, useMemo, useEffect } from "react";
import { ChevronRight, ChevronDown, Search, Globe, X } from "lucide-react";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { cn } from "@/shared/lib/utils";

export interface HierarchyNode<T> {
  id: string | number;
  label: string;
  item: T;
  parentId?: string | number | null;
  children: HierarchyNode<T>[];
  level: number;
}

export interface HierarchySidebarProps<T> {
  /** Title displayed in the header */
  title: string;
  /** Header icon */
  icon?: React.ComponentType<{ className?: string }>;
  /** Optional count badge next to header title */
  count?: number;
  /** Custom action buttons in the header (e.g. Add +, Refresh) */
  headerActions?: React.ReactNode;

  /** Items to display (flat or hierarchical list) */
  items: T[];
  /** Function to get item ID (default: item.id) */
  getId?: (item: T) => string | number;
  /** Function to get parent ID if item has a hierarchy (default: undefined) */
  getParentId?: (item: T) => string | number | null | undefined;
  /** Function to get display label for an item */
  getLabel: (item: T) => string;

  /** Currently selected item ID */
  selectedId: string | number | null;
  /** Callback when an item is selected */
  onSelect: (id: string | number | null, item?: T | null) => void;

  /** Optional "All" root selector option */
  showAllOption?: boolean;
  /** Label for "All" option (default: "All") */
  allOptionLabel?: string;
  /** Icon for "All" option (default: Globe) */
  allOptionIcon?: React.ComponentType<{ className?: string }>;
  /** Count to display next to "All" option */
  allOptionCount?: number;

  /** Optional group header above the tree (e.g. "Viet Nam" or "Organization") */
  rootGroupLabel?: string;

  /** Search input placeholder */
  searchPlaceholder?: string;
  /** Custom filter function for search */
  searchFilter?: (item: T, query: string) => boolean;

  /** Render custom badge for an item (e.g. user count) */
  renderBadge?: (item: T) => React.ReactNode;
  /** Render subtext or code for an item */
  renderSubtext?: (item: T) => React.ReactNode;
  /** Render action buttons on hover (e.g. Edit, Delete) */
  renderActions?: (item: T) => React.ReactNode;

  /** Which parent nodes start expanded on first load (default: "all") */
  defaultExpanded?: "all" | "none";

  /** Loading state */
  loading?: boolean;
  /** Empty state message */
  emptyMessage?: string;
  /** Additional container classes */
  className?: string;
}

export function HierarchySidebar<T>({
  title,
  icon: HeaderIcon,
  count,
  headerActions,
  items,
  getId = (item: any) => item?.id,
  getParentId,
  getLabel,
  selectedId,
  onSelect,
  showAllOption = false,
  allOptionLabel = "All",
  allOptionIcon: AllIcon = Globe,
  allOptionCount,
  rootGroupLabel,
  searchPlaceholder = "Search...",
  searchFilter,
  renderBadge,
  renderSubtext,
  renderActions,
  defaultExpanded = "all",
  loading = false,
  emptyMessage = "No items found",
  className,
}: HierarchySidebarProps<T>) {
  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<string | number>>(new Set());

  // 1. Build hierarchical tree from items
  const treeRoots = useMemo<HierarchyNode<T>[]>(() => {
    if (!items || items.length === 0) return [];

    const nodesMap = new Map<string | number, HierarchyNode<T>>();

    items.forEach((item) => {
      const id = getId(item);
      const parentId = getParentId ? getParentId(item) : null;
      nodesMap.set(id, {
        id,
        label: getLabel(item),
        item,
        parentId: parentId !== undefined && parentId !== "" ? parentId : null,
        children: [],
        level: 0,
      });
    });

    const roots: HierarchyNode<T>[] = [];

    // Helper to safely set children without cycle
    nodesMap.forEach((node) => {
      const parentId = node.parentId;
      if (parentId !== null && parentId !== undefined && nodesMap.has(parentId)) {
        const parent = nodesMap.get(parentId)!;
        if (parent.id !== node.id) {
          parent.children.push(node);
          return;
        }
      }
      roots.push(node);
    });

    // Compute levels recursively
    const setLevels = (nodes: HierarchyNode<T>[], currentLevel: number) => {
      nodes.forEach((n) => {
        n.level = currentLevel;
        if (n.children.length > 0) {
          setLevels(n.children, currentLevel + 1);
        }
      });
    };
    setLevels(roots, 0);

    return roots;
  }, [items, getId, getParentId, getLabel]);

  // Auto-expand all parent nodes on first load (unless the caller wants a collapsed tree)
  useEffect(() => {
    if (defaultExpanded === "none") return;
    if (treeRoots.length > 0 && expandedIds.size === 0) {
      const allParentIds = new Set<string | number>();
      const collectParentIds = (nodes: HierarchyNode<T>[]) => {
        nodes.forEach((n) => {
          if (n.children.length > 0) {
            allParentIds.add(n.id);
            collectParentIds(n.children);
          }
        });
      };
      collectParentIds(treeRoots);
      setExpandedIds(allParentIds);
    }
  }, [treeRoots]);

  // 2. Filter tree based on search query
  const { filteredTree, matchingParentIds } = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return { filteredTree: treeRoots, matchingParentIds: new Set<string | number>() };
    }

    const autoExpand = new Set<string | number>();

    const defaultMatch = (item: T, q: string) => {
      const label = getLabel(item);
      return label?.toLowerCase().includes(q) ?? false;
    };

    const isMatch = (item: T) => {
      if (searchFilter) {
        return searchFilter(item, term);
      }
      return defaultMatch(item, term);
    };

    const filterNodes = (nodes: HierarchyNode<T>[]): HierarchyNode<T>[] => {
      const result: HierarchyNode<T>[] = [];

      nodes.forEach((node) => {
        const directMatch = isMatch(node.item);
        const filteredChildren = filterNodes(node.children);

        if (directMatch || filteredChildren.length > 0) {
          if (filteredChildren.length > 0) {
            autoExpand.add(node.id);
          }
          result.push({
            ...node,
            children: directMatch ? node.children : filteredChildren,
          });
        }
      });

      return result;
    };

    return {
      filteredTree: filterNodes(treeRoots),
      matchingParentIds: autoExpand,
    };
  }, [treeRoots, search, getLabel, searchFilter]);

  // Merge auto-expanded matching parents when search query is active
  const isExpanded = (id: string | number) => {
    if (search.trim()) {
      return matchingParentIds.has(id) || expandedIds.has(id);
    }
    return expandedIds.has(id);
  };

  const toggleExpand = (id: string | number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // 3. Render a single tree node recursively
  const renderNode = (node: HierarchyNode<T>) => {
    const isSelected = selectedId !== null && String(selectedId) === String(node.id);
    const hasChildren = node.children.length > 0;
    const expanded = isExpanded(node.id);

    return (
      <div key={node.id} className="space-y-0.5">
        <div
          className={cn(
            "group relative flex items-center justify-between py-1.5 pr-2 rounded-lg text-sm transition-all cursor-pointer select-none",
            isSelected
              ? "bg-muted text-foreground font-semibold border-l-2 border-primary"
              : "text-foreground/90 hover:bg-muted/60 hover:text-foreground"
          )}
          style={{ paddingLeft: `${node.level * 14 + 8}px` }}
          onClick={() => onSelect(node.id, node.item)}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1 pr-1.5">
            {hasChildren ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleExpand(node.id);
                }}
                className="h-5 w-5 shrink-0 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors"
                aria-label={expanded ? "Collapse" : "Expand"}
              >
                {expanded ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
            ) : (
              <ChevronRight
                className={cn(
                  "h-3.5 w-3.5 shrink-0 transition-transform",
                  isSelected ? "text-primary translate-x-0.5" : "text-muted-foreground/60"
                )}
              />
            )}

            <div className="flex flex-col min-w-0 flex-1 leading-snug">
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate">{node.label}</span>
                {renderBadge?.(node.item)}
              </div>
              {renderSubtext?.(node.item)}
            </div>
          </div>

          {/* Action buttons visible on hover */}
          {renderActions && (
            <div
              className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 transition-opacity shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              {renderActions(node.item)}
            </div>
          )}
        </div>

        {/* Render child nodes if expanded */}
        {hasChildren && expanded && (
          <div className="space-y-0.5">
            {node.children.map((child) => renderNode(child))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className={cn(
        "bg-card text-card-foreground rounded-xl border shadow-xs flex flex-col h-full min-h-[450px]",
        className
      )}
    >
      {/* Header */}
      <div className="p-4 pb-3 border-b flex items-center justify-between">
        <div className="flex items-center gap-2">
          {HeaderIcon && <HeaderIcon className="h-4 w-4 text-foreground" />}
          <h2 className="font-semibold text-base tracking-tight">{title}</h2>
          {count !== undefined && (
            <Badge variant="secondary" className="text-xs px-2 py-0 font-normal">
              {count}
            </Badge>
          )}
        </div>

        {headerActions && <div className="flex items-center gap-1">{headerActions}</div>}
      </div>

      {/* Search Input */}
      <div className="px-3 py-2 border-b">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 pl-8 pr-7 text-xs rounded-lg bg-muted/40"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 top-2 h-4 w-4 text-muted-foreground hover:text-foreground flex items-center justify-center rounded"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Tree Content */}
      <div className="p-2 flex-1 overflow-y-auto space-y-1">
        {/* Optional "All" root selector */}
        {showAllOption && (
          <button
            type="button"
            onClick={() => onSelect(null, null)}
            className={cn(
              "w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors group text-left",
              selectedId === null
                ? "bg-muted text-foreground font-semibold border-l-2 border-primary"
                : "text-foreground hover:bg-muted/60"
            )}
          >
            <div className="flex items-center gap-2">
              <AllIcon className="h-4 w-4 text-muted-foreground group-hover:text-foreground" />
              <span>{allOptionLabel}</span>
            </div>
            {allOptionCount !== undefined && (
              <span className="text-xs text-muted-foreground">({allOptionCount})</span>
            )}
          </button>
        )}

        {/* Optional root group label */}
        {rootGroupLabel && (
          <div className="pt-2 px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <span>{rootGroupLabel}</span>
          </div>
        )}

        {/* Tree items list */}
        <div className="space-y-0.5">
          {loading ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              Loading...
            </div>
          ) : filteredTree.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              {emptyMessage}
            </div>
          ) : (
            filteredTree.map((rootNode) => renderNode(rootNode))
          )}
        </div>
      </div>
    </div>
  );
}
