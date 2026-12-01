import { Fragment, useMemo, useState, type SetStateAction } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Eye, LayoutGrid, Loader2, Pen, Plus, RefreshCw, Table2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { Toolbar, type ViewMode } from "@/shared/components/datatable/toolbar/Toolbar";
import { ColumnToggle } from "@/shared/components/datatable/toolbar/ColumnToggle";
import { Pagination } from "@/shared/components/datatable/table/Pagination";
import { SortableHeader } from "@/shared/components/datatable/table/SortableHeader";
import { CellRenderer } from "@/shared/components/datatable/table/cell/CellRenderer";
import { RowSelection } from "@/shared/components/datatable/table/RowSelection";
import { SelectAllCheckbox } from "@/shared/components/datatable/table/SelectAllCheckbox";
import { CardView } from "@/shared/components/datatable/table/card/CardView";
import { CardItem } from "@/shared/components/datatable/table/card/CardItem";
import { CardSelectAllBar } from "@/shared/components/datatable/table/card/CardSelectAllBar";
import { useAutoPageSize } from "@/shared/components/datatable/hook/useAutoPageSize";
import { Button } from "@/shared/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { downloadBlob } from "@/shared/components/datatable/util/dataio.utils";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import type { FileFormat, SortEntry } from "@/shared/types";
import { classActivityApi, classActivityQueryKeys } from "../api/class-activity.api";
import { getActivityClassOptions } from "../api/training-class-lookups.api";
import { entityConfig } from "../crud-configs/class-activity.config";
import type { ClassActivityDTO, ClassActivityFilterDTO, ClassActivityType } from "../types/class-activity.types";

interface ActivityTableFilters extends Omit<ClassActivityFilterDTO, "trainingClassId"> {
  type?: ClassActivityType[];
  trainingClassId?: number | Array<string | number>;
}

function serverFilters({ type, trainingClassId, ...rest }: ActivityTableFilters): ClassActivityFilterDTO {
  return {
    ...rest,
    types: type?.length ? type : undefined,
    trainingClassId: Array.isArray(trainingClassId) ? (trainingClassId.length ? Number(trainingClassId[0]) : undefined) : trainingClassId,
  };
}

export function ClassActivityManagementList() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const { hasPermission } = usePermissions();
  const canRead = hasPermission("CLASS_ACTIVITY_READ");
  const canDelete = hasPermission("CLASS_ACTIVITY_DELETE");
  const canEdit = hasPermission("CLASS_ACTIVITY_UPDATE");
  const canReadClass = hasPermission("TRAINING_CLASS_READ");
  const canExport = hasPermission("CLASS_ACTIVITY_EXPORT");
  const canCreate = hasPermission("CLASS_ACTIVITY_CREATE");
  const [request, setRequest] = useState({ page: 0, size: 20, search: "", filters: {} as ActivityTableFilters, sortState: entityConfig.defaultSort ?? [] });
  const [selection, setSelection] = useState<{ scope: string; ids: number[] }>({ scope: "", ids: [] });
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>({});
  const [expandedIds, setExpandedIds] = useState<number[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [isAutoSize, setIsAutoSize] = useState(true);
  const [removing, setRemoving] = useState<number[] | null>(null);
  const query = useQuery({
    queryKey: [...classActivityQueryKeys.all, "list", request],
    queryFn: () => classActivityApi.getPage({ page: request.page, size: request.size, sort: request.sortState.map(({ field, direction }) => `${field},${direction}`) }, request.search, serverFilters(request.filters)),
    enabled: canRead, retry: false,
  });
  const classes = useQuery({ queryKey: ["class-activity-class-options"], queryFn: getActivityClassOptions, enabled: canRead && canReadClass, retry: false });
  const schema = useMemo(() => ({
    ...entityConfig.schema,
    fields: [...entityConfig.schema.fields, ...(canReadClass ? [{
      name: "trainingClassId", label: "Class", type: "number" as const, editable: false, visible: false, hideable: false,
      filterable: true, filterType: "select" as const,
      filterOptions: (classes.data ?? []).map((entry) => ({ value: entry.id, label: entry.code })),
    }] : [])],
  }), [canReadClass, classes.data]);
  const rows = !canRead || query.isError ? [] : query.data?.content ?? [];
  const writable = rows.filter((row) => row.type === "COMMENT");
  const scope = JSON.stringify(request);
  const selected = canDelete && selection.scope === scope ? selection.ids.filter((id) => writable.some((row) => row.id === id)) : [];
  const total = query.data?.totalElements ?? 0;
  const deletion = useMutation({
    mutationFn: (ids: number[]) => Promise.allSettled(ids.map((id) => classActivityApi.delete(String(id)))),
    onSuccess: async (results, ids) => {
      const failed = ids.filter((_, index) => results[index].status === "rejected");
      const lastPage = Math.max(0, Math.ceil((total - ids.length + failed.length) / request.size) - 1);
      setRequest((previous) => ({ ...previous, page: Math.min(previous.page, lastPage) }));
      setSelection({ scope: "", ids: [] });
      await client.invalidateQueries({ queryKey: classActivityQueryKeys.all });
      setRemoving(failed.length ? failed : null);
      if (failed.length) toast.error(`${failed.length} comment(s) could not be deleted.`); else toast.success("Comments deleted.");
    },
    onError: (error: unknown) => toast.error(extractApiErrorMessage(error, "Failed to delete comments.")),
  });
  const selectable = canDelete && !query.isFetching && !deletion.isPending;
  const setSelected = (value: SetStateAction<number[]>) => {
    if (!selectable) return;
    const ids = typeof value === "function" ? value(selected) : value;
    setSelection({ scope, ids: ids.filter((id) => writable.some((row) => row.id === id)) });
  };
  const updateRequest = (change: Partial<typeof request>) => {
    setSelection({ scope: "", ids: [] });
    setRequest((previous) => ({ ...previous, page: 0, ...change }));
  };
  const visibleFields = schema.fields.filter((field) => columnVisibility[field.name] ?? field.visible !== false);
  const visibility = Object.fromEntries(schema.fields.map((field) => [field.name, columnVisibility[field.name] ?? field.visible !== false]));
  const table = {
    ...request, schema, data: rows, total, selected: deletion.isPending ? [] : selected, setSelected,
    columnVisibility: visibility, relationOptions: {},
    permission: { canRead, canCreate, canUpdate: canEdit, canDelete, canImport: false, canExport,
      keys: { read: "CLASS_ACTIVITY_READ", create: "CLASS_ACTIVITY_CREATE", update: "CLASS_ACTIVITY_UPDATE", delete: "CLASS_ACTIVITY_DELETE", export: "CLASS_ACTIVITY_EXPORT" } },
    setFilters: (value: SetStateAction<ActivityTableFilters>) => updateRequest({ filters: typeof value === "function" ? value(request.filters) : value }),
    clearFilters: () => updateRequest({ filters: {} }),
    setSearch: (search: string) => updateRequest({ search }),
    setPage: (page: number) => updateRequest({ page }),
    setSize: (size: number) => updateRequest({ size }),
    toggleSort: (field: string) => {
      const current = request.sortState.find((entry) => entry.field === field);
      const sortState: SortEntry[] = !current ? [...request.sortState, { field, direction: "asc" }]
        : current.direction === "asc" ? request.sortState.map((entry) => entry.field === field ? { ...entry, direction: "desc" } : entry)
          : request.sortState.filter((entry) => entry.field !== field);
      updateRequest({ sortState });
    },
    clearSort: () => updateRequest({ sortState: [] }),
    toggleFieldVisibility: (name: string, visible: boolean) => setColumnVisibility((previous) => ({ ...previous, [name]: visible })),
    bulkDelete: () => selected.length && !deletion.isPending ? deletion.mutateAsync(selected) : Promise.resolve(),
    exportFile: async (format: FileFormat) => {
      const blob = await classActivityApi.export(format, serverFilters(request.filters), request.search);
      downloadBlob(blob, `class_activities.${format === "EXCEL" ? "xlsx" : format.toLowerCase()}`);
    },
  };
  const renderRowActions = (row: ClassActivityDTO) => <>
    <Button variant="outline" size="icon" aria-label="View detail" title="View detail" onClick={() => navigate(`/class-activities/${row.id}/detail`)}><Eye size={16} /></Button>
    {row.type === "COMMENT" && canEdit && <Button variant="outline" size="icon" aria-label="Edit" title="Edit" disabled={deletion.isPending} onClick={() => navigate(`/class-activities/${row.id}/edit`)}><Pen size={16} /></Button>}
    {row.type === "COMMENT" && canDelete && <Button variant="outline" size="icon" aria-label="Delete" title="Delete" disabled={deletion.isPending} onClick={() => setRemoving([row.id])}><Trash2 size={16} className="text-red-500" /></Button>}
  </>;
  const toggleAll = () => setSelected(selected.length === writable.length ? [] : writable.map((row) => row.id));
  const colSpan = visibleFields.length + 4;
  const { containerRef, calculatedSize } = useAutoPageSize({ onSizeChange: isAutoSize ? table.setSize : undefined });

  return <section aria-label="Class Activities" className="grid h-full min-w-0 gap-4 font-inter grid-rows-[auto_1fr_auto]">
    <Toolbar table={table} viewMode={viewMode} showViewModeToggle={false} headerActions={<>
      <Button variant="outline" size="icon" aria-label="Refresh activities" title="Refresh activities" disabled={!canRead || query.isFetching || deletion.isPending} onClick={() => void query.refetch()}><RefreshCw size={16} /></Button>
      <Button variant="outline" size="icon" aria-label={viewMode === "table" ? "Switch to card view" : "Switch to table view"} onClick={() => setViewMode(viewMode === "table" ? "card" : "table")}>{viewMode === "table" ? <LayoutGrid size={16} /> : <Table2 size={16} />}</Button>
      {canCreate && <Button onClick={() => navigate("/class-activities/create")}><Plus size={16} />Add comment</Button>}
    </>} />
    <div ref={containerRef} className="flex min-h-0 flex-col overflow-hidden rounded-md border bg-card text-foreground">
      {!canRead ? <p role="alert" className="p-8 text-center">You do not have permission to view class activities.</p>
        : query.isError ? <div className="space-y-3 p-8 text-center"><p role="alert">{extractApiErrorMessage(query.error, "Failed to load activities.")}</p><Button variant="outline" onClick={() => void query.refetch()}>Retry activities</Button></div>
          : viewMode === "table" ? <Table className="table-fixed">
            <TableHeader className="sticky top-0 z-10 bg-background shadow-xs"><TableRow>
              <TableHead className="w-10" />
              <TableHead className="w-10"><SelectAllCheckbox table={{ ...table, data: selectable ? writable : [] }} idField="id" /></TableHead>
              <TableHead className="w-12 text-center">#</TableHead>
              {visibleFields.map((field) => <SortableHeader key={field.name} field={field} sortState={request.sortState} onToggleSort={table.toggleSort} width={field.width ?? 150} />)}
              <TableHead className="sticky right-0 z-20 w-40 border-l bg-background"><div className="flex items-center justify-between gap-2">Actions<ColumnToggle schema={schema} columnVisibility={visibility} toggleFieldVisibility={table.toggleFieldVisibility} compact /></div></TableHead>
            </TableRow></TableHeader>
            <TableBody className={query.isFetching ? "opacity-50" : ""}>
              {query.isPending ? <TableRow><TableCell colSpan={colSpan} className="h-48 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin" />Loading activities...</TableCell></TableRow>
                : !rows.length ? <TableRow><TableCell colSpan={colSpan} className="h-48 text-center text-muted-foreground">No activities match these filters.</TableCell></TableRow>
                  : rows.map((row, index) => <Fragment key={row.id}>
                    <TableRow className="group odd:bg-accent even:bg-background [&>td]:h-12 [&>td]:overflow-hidden">
                      <TableCell><Button variant="ghost" size="icon" aria-label={expandedIds.includes(row.id) ? "Collapse row" : "Expand row"} onClick={() => setExpandedIds((previous) => previous.includes(row.id) ? previous.filter((id) => id !== row.id) : [...previous, row.id])}><ChevronRight className={expandedIds.includes(row.id) ? "rotate-90" : ""} size={16} /></Button></TableCell>
                      <TableCell>{selectable && row.type === "COMMENT" && <RowSelection table={table} id={row.id} />}</TableCell>
                      <TableCell className="text-center text-muted-foreground">{request.page * request.size + index + 1}</TableCell>
                      {visibleFields.map((field) => <CellRenderer key={field.name} field={field} value={row[field.name as keyof ClassActivityDTO]} disableBooleanToggle />)}
                      <TableCell className={`sticky right-0 border-l ${index % 2 === 0 ? "bg-accent" : "bg-background"}`}><div className="flex items-center gap-1">{renderRowActions(row)}</div></TableCell>
                    </TableRow>
                    {expandedIds.includes(row.id) && <TableRow><TableCell colSpan={colSpan} className="space-y-2 whitespace-pre-wrap p-4"><p>{row.content}</p>{row.reason && <p>Reason: {row.reason}</p>}</TableCell></TableRow>}
                  </Fragment>)}
            </TableBody>
          </Table> : <>
            {selectable && <CardSelectAllBar totalCount={writable.length} selectedCount={selected.length} allSelected={writable.length > 0 && selected.length === writable.length} someSelected={selected.length > 0 && selected.length < writable.length} onToggleSelectAll={toggleAll} />}
            <CardView table={{ ...table, visibleFields }} selectable={false} onView={(row: ClassActivityDTO) => navigate(`/class-activities/${row.id}/detail`)} onEdit={() => {}} onDelete={() => {}} onBooleanToggle={() => {}} renderRowActions={renderRowActions}
              renderCard={(props) => <CardItem {...props} selectable={selectable && props.row.type === "COMMENT"} isSelected={selected.includes(props.row.id)} onSelect={(id: number) => setSelected((previous) => previous.includes(id) ? previous.filter((value) => value !== id) : [...previous, id])} />} />
            {query.isPending && <p role="status" className="p-8 text-center">Loading activities...</p>}
            {!query.isPending && !rows.length && <p className="p-8 text-center text-muted-foreground">No activities match these filters.</p>}
          </>}
      {canReadClass && classes.isError && <Button variant="outline" className="m-3 self-start" onClick={() => void classes.refetch()}>Retry class options</Button>}
    </div>
    <Pagination table={table} isAutoSize={isAutoSize} autoSize={calculatedSize} onPageSizeChange={(value) => { setIsAutoSize(value === "auto"); table.setSize(value === "auto" ? calculatedSize : Number(value)); }} />
    <Dialog open={removing !== null} onOpenChange={(open) => { if (!open && !deletion.isPending) setRemoving(null); }}>
      <DialogContent showCloseButton={!deletion.isPending} onEscapeKeyDown={(event) => { if (deletion.isPending) event.preventDefault(); }} onPointerDownOutside={(event) => { if (deletion.isPending) event.preventDefault(); }}>
        <DialogHeader><DialogTitle>Delete comments?</DialogTitle><DialogDescription>Delete {removing?.length ?? 0} selected comment(s)? History activities cannot be deleted.</DialogDescription></DialogHeader>
        <DialogFooter><Button variant="outline" disabled={deletion.isPending} onClick={() => setRemoving(null)}>Cancel</Button><Button variant="destructive" disabled={deletion.isPending} onClick={() => removing && deletion.mutate(removing)}>Confirm delete</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </section>;
}
