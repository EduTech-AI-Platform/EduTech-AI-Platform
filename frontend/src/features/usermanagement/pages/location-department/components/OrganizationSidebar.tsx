import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Search, X } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";
import type { HierarchySidebarProps } from "@/shared/components/hierarchy/HierarchySidebar";

type Id = string | number;

type Props<T> = Pick<HierarchySidebarProps<T>,
  "title" | "icon" | "count" | "headerActions" | "items" | "getParentId" | "getLabel" | "selectedId" |
  "onSelect" | "rootGroupLabel" | "searchPlaceholder" | "searchFilter" | "renderBadge" | "renderSubtext" |
  "renderActions" | "loading" | "emptyMessage"
> & { getId: (item: T) => Id };

interface Entry<T> {
  item: T;
  id: Id;
  label: string;
  children: Entry<T>[];
}

export function OrganizationSidebar<T>({
  title, icon: Icon, count, headerActions, items, getId, getParentId, getLabel, selectedId,
  onSelect, rootGroupLabel, searchPlaceholder, searchFilter, renderBadge, renderSubtext,
  renderActions, loading, emptyMessage,
}: Props<T>) {
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<Id>>(() => new Set());
  const viewport = useRef<HTMLDivElement>(null);
  const [firstVisibleRow, setFirstVisibleRow] = useState(0);
  const [height, setHeight] = useState(450);
  const rowHeight = renderSubtext ? 52 : 34;

  const roots = useMemo(() => {
    const entries = new Map<Id, Entry<T>>();
    for (const item of items) {
      const id = getId(item);
      entries.set(id, { id, item, label: getLabel(item), children: [] });
    }
    const result: Entry<T>[] = [];
    for (const entry of entries.values()) {
      const parentId = getParentId?.(entry.item);
      const parent = parentId == null ? undefined : entries.get(parentId);
      if (parent && parent !== entry) parent.children.push(entry);
      else result.push(entry);
    }
    return result;
  }, [items, getId, getParentId, getLabel]);

  const matches = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return null;
    const direct = new Set<Id>();
    const parents = new Set<Id>();
    // Visit children before their parent to mark matching branches in a single pass.
    const ordered = [...roots];
    for (let i = 0; i < ordered.length; i++) {
      for (const child of ordered[i].children) ordered.push(child);
    }
    for (let i = ordered.length - 1; i >= 0; i--) {
      const entry = ordered[i];
      if (searchFilter?.(entry.item, term) ?? entry.label.toLowerCase().includes(term)) direct.add(entry.id);
      if (entry.children.some(child => direct.has(child.id) || parents.has(child.id))) parents.add(entry.id);
    }
    return { direct, parents };
  }, [search, searchFilter, roots]);

  const rows = useMemo(() => {
    const result: { entry: Entry<T>; depth: number; isOpen: boolean }[] = [];
    const stack = roots.map(entry => ({ entry, depth: 0, wholeBranch: false })).reverse();
    while (stack.length) {
      const { entry, depth, wholeBranch } = stack.pop()!;
      const direct = matches?.direct.has(entry.id);
      const hasMatchBelow = matches?.parents.has(entry.id);
      if (matches && !wholeBranch && !direct && !hasMatchBelow) continue;
      const isOpen = expanded.has(entry.id) || Boolean(hasMatchBelow);
      result.push({ entry, depth, isOpen });
      if (isOpen) {
        for (let i = entry.children.length - 1; i >= 0; i--) {
          stack.push({ entry: entry.children[i], depth: depth + 1, wholeBranch: wholeBranch || !!direct });
        }
      }
    }
    return result;
  }, [roots, expanded, matches]);

  useEffect(() => {
    const node = viewport.current;
    if (!node) return;
    const resize = () => setHeight(node.clientHeight || 450);
    resize();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const changeSearch = (value: string) => {
    setSearch(value);
    if (viewport.current) viewport.current.scrollTop = 0;
    setFirstVisibleRow(0);
  };
  const toggle = (id: Id) => setExpanded(previous => {
    const next = new Set(previous);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  const visibleCount = Math.ceil(height / rowHeight);
  const first = Math.min(firstVisibleRow, Math.max(0, rows.length - visibleCount));
  const start = Math.max(0, first - 4);
  const end = Math.min(rows.length, first + visibleCount + 5);

  return (
    <div className="bg-card text-card-foreground rounded-xl border shadow-xs flex flex-col h-full min-h-[450px]">
      <div className="p-4 pb-3 border-b flex items-center justify-between">
        <div className="flex items-center gap-2">
          {Icon && <Icon className="h-4 w-4" />}
          <h2 className="font-semibold text-base">{title}</h2>
          {count !== undefined && <Badge variant="secondary">{count}</Badge>}
        </div>
        <div className="flex items-center gap-1">{headerActions}</div>
      </div>
      <div className="px-3 py-2 border-b">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
          <Input placeholder={searchPlaceholder} aria-label={searchPlaceholder} value={search}
            onChange={event => changeSearch(event.target.value)} className="h-8 pl-8 pr-7 text-xs bg-muted/40" />
          {search && <button type="button" aria-label="Clear search" onClick={() => changeSearch("")}
            className="absolute right-2 top-2"><X className="size-4" /></button>}
        </div>
      </div>
      {rootGroupLabel && <div className="px-5 pt-3 text-xs font-semibold text-muted-foreground uppercase">{rootGroupLabel}</div>}
      <div ref={viewport} tabIndex={0} aria-label={title} className="mx-2 my-2 flex-1 min-h-0 overflow-y-auto"
        onScroll={event => setFirstVisibleRow(Math.floor(event.currentTarget.scrollTop / rowHeight))}>
        {loading || !rows.length ? (
          <div className="py-8 text-center text-xs text-muted-foreground">{loading ? "Loading..." : emptyMessage}</div>
        ) : (
          <div className="relative" style={{ height: rows.length * rowHeight }}>
            {rows.slice(start, end).map(({ entry, depth, isOpen }, index) => {
              const selected = selectedId != null && String(selectedId) === String(entry.id);
              return (
                <div key={entry.id} className={`absolute inset-x-0 flex items-center gap-1.5 rounded-lg pr-2 text-sm group ${selected
                  ? "bg-muted font-semibold border-l-2 border-primary" : "hover:bg-muted/60"}`}
                  style={{ top: (start + index) * rowHeight, height: rowHeight - 2, paddingLeft: depth * 14 + 8 }}
                  onClick={() => onSelect(entry.id, entry.item)}>
                  {entry.children.length ? (
                    <button type="button" aria-label={isOpen ? "Collapse" : "Expand"} aria-expanded={isOpen}
                      onClick={event => { event.stopPropagation(); toggle(entry.id); }} className="shrink-0 size-5 grid place-items-center">
                      {isOpen ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                    </button>
                  ) : <span aria-hidden="true" className="shrink-0 size-5" />}
                  <div className="min-w-0 flex-1">
                    <button type="button" className="flex w-full items-center justify-between gap-1 text-left">
                      <span className="truncate">{entry.label}</span>{renderBadge?.(entry.item)}
                    </button>
                    {renderSubtext?.(entry.item)}
                  </div>
                  {renderActions && <div onClick={event => event.stopPropagation()}
                    className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100">{renderActions(entry.item)}</div>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
