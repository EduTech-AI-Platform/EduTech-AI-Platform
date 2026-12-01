import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Eye, Plus, Search, Trash2 } from "lucide-react";
import { useRoleSwitch } from "@/shared/auth/context/RoleSwitchContext";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { trainingClassApi, trainingClassQueryKeys } from "../../api/training-class.api";
import { TrainingClassFilterPopover } from "../../components/TrainingClassFilterPopover";
import { TrainingClassStatusBadge } from "../../components/TrainingClassStatusBadge";
import { TrainingClassCreateDialog } from "../../components/TrainingClassCreateDialog";
import type { TrainingClassFilterDTO, TrainingClassSummaryDTO } from "../../types/training-class.types";
import { formatClassDate, formatClassText } from "../../utils/training-class.utils";

type SortField = "createdAt" | "code" | "status";

export function TrainingClassListPage() {
  const { activeRole } = useRoleSwitch();
  const canCreateClass = !activeRole || activeRole === "ADMIN" || activeRole === "CLASS_ADMIN";
  const canDeleteClass = !activeRole || activeRole === "ADMIN" || activeRole === "CLASS_ADMIN";
  const navigate = useNavigate();
  const client = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TrainingClassSummaryDTO | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [request, setRequest] = useState({
    page: 0,
    size: 20,
    search: "",
    filters: {} as TrainingClassFilterDTO,
    sortField: "createdAt" as SortField,
    sortDirection: "desc" as "asc" | "desc",
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const search = searchInput.trim();
      setRequest((previous) => previous.search === search ? previous : { ...previous, search, page: 0 });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const pagination = {
    page: request.page,
    size: request.size,
    sort: [`${request.sortField},${request.sortDirection}`, "id,desc"],
  };
  const queryKey = trainingClassQueryKeys.list(pagination, request.search, request.filters);
  const query = useQuery({
    queryKey,
    queryFn: () => trainingClassApi.getPage(pagination, request.search, request.filters),
    retry: false,
  });
  const rows = query.isError ? [] : query.data?.content ?? [];
  const total = query.data?.totalElements ?? 0;
  const totalPages = query.data?.totalPages ?? 0;
  const selectionScope = JSON.stringify(queryKey);
  const [selection, setSelection] = useState<{ scope: string; ids: number[] }>({ scope: "", ids: [] });
  const selectedIds = selection.scope === selectionScope ? selection.ids : [];
  const selectedCount = rows.filter((row) => selectedIds.includes(row.id)).length;
  const allSelected = rows.length > 0 && selectedCount === rows.length;
  const isReady = !query.isPending && !query.isError;
  const deletion = useMutation({
    mutationFn: (id: number) => trainingClassApi.deleteClass(id),
    onSuccess: async (_data, id) => {
      client.removeQueries({ queryKey: trainingClassQueryKeys.detail(id), exact: true });
      setSelection((previous) => ({ ...previous, ids: previous.ids.filter((selectedId) => selectedId !== id) }));
      if (rows.length === 1 && request.page > 0) setRequest((previous) => ({ ...previous, page: previous.page - 1 }));
      setDeleteTarget(null);
      setFeedback("Class deleted successfully.");
      await client.invalidateQueries({ queryKey: trainingClassQueryKeys.lists });
    },
    onError: (error: unknown) => setDeleteError(extractApiErrorMessage(error, "Failed to delete class.")),
  });

  function applyFilters(filters: TrainingClassFilterDTO) {
    setRequest((previous) => ({ ...previous, filters, page: 0 }));
  }

  function toggleSort(field: SortField) {
    setRequest((previous) => ({
      ...previous,
      page: 0,
      sortField: field,
      sortDirection: previous.sortField === field && previous.sortDirection === "asc" ? "desc" : "asc",
    }));
  }

  function sortIcon(field: SortField) {
    const Icon = request.sortField !== field ? ArrowUpDown : request.sortDirection === "asc" ? ArrowUp : ArrowDown;
    return <Icon aria-hidden="true" className="h-3.5 w-3.5" />;
  }

  const errorStatus = isAxiosError(query.error) ? query.error.response?.status : undefined;
  const errorMessage = errorStatus === 403
    ? "You do not have permission to view classes."
    : "Failed to load classes. Please try again.";

  return (
    <MainLayout pathName={{ classes: "Class List" }}>
      <section aria-label="Class list" className="flex min-h-[32rem] w-full min-w-0 shrink-0 flex-col rounded-xl border bg-card shadow-xs">
        <header className="flex flex-col justify-between gap-4 border-b p-4 sm:flex-row sm:items-center">
          <h1 className="text-lg font-bold">Class List</h1>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <div className="relative min-w-0 basis-full sm:w-72 sm:flex-1 sm:basis-auto">
              <Search aria-hidden="true" className="absolute top-3 left-3 h-4 w-4 text-muted-foreground" />
              <Input aria-label="Search classes" placeholder="Search" value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)} className="h-10 pl-9" />
            </div>
            <TrainingClassFilterPopover filters={request.filters} onApplyFilters={applyFilters}
              onClearFilters={() => applyFilters({})} />
            {canCreateClass && <Button type="button" onClick={() => { setFeedback(""); setCreating(true); }}><Plus aria-hidden="true" className="h-4 w-4" />Create Class</Button>}
          </div>
        </header>
        {feedback && <p role="status" className="border-b p-3 text-sm text-emerald-700 dark:text-emerald-300">{feedback}</p>}

        <div className="flex-1" aria-busy={query.isFetching}>
          <Table className="min-w-[1280px]">
            <caption className="sr-only">Training classes with program, trainees and status</caption>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="w-12 pl-5">
                  <Checkbox aria-label="Select all classes on this page" disabled={!isReady || rows.length === 0}
                    checked={allSelected ? true : selectedCount > 0 ? "indeterminate" : false}
                    onCheckedChange={(checked) => setSelection({
                      scope: selectionScope, ids: checked === true ? rows.map((row) => row.id) : [],
                    })} />
                </TableHead>
                <TableHead className="w-12">#</TableHead>
                <TableHead aria-sort={request.sortField === "code" ? request.sortDirection === "asc" ? "ascending" : "descending" : "none"}>
                  <Button variant="ghost" size="sm" className="-ml-3 gap-2 font-semibold" onClick={() => toggleSort("code")}>Class {sortIcon("code")}</Button>
                </TableHead>
                <TableHead>Site</TableHead>
                <TableHead>Trainee Type</TableHead>
                <TableHead>Program</TableHead>
                <TableHead>Class Admin</TableHead>
                <TableHead>Trainees</TableHead>
                <TableHead>Start Date</TableHead>
                <TableHead>Master Trainer</TableHead>
                <TableHead aria-sort={request.sortField === "status" ? request.sortDirection === "asc" ? "ascending" : "descending" : "none"}>
                  <Button variant="ghost" size="sm" className="-ml-3 gap-2 font-semibold" onClick={() => toggleSort("status")}>Status {sortIcon("status")}</Button>
                </TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.isPending ? (
                <TableRow><TableCell colSpan={12} className="h-40 text-center text-muted-foreground"><span role="status">Loading classes...</span></TableCell></TableRow>
              ) : query.isError ? (
                <TableRow><TableCell colSpan={12} className="h-40 text-center whitespace-normal">
                  <div role="alert" className="space-y-3"><p className="text-destructive">{errorMessage}</p>
                    <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>Retry classes</Button>
                  </div>
                </TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={12} className="h-40 text-center whitespace-normal">
                  <p className="font-medium">{request.page > 0 ? "No classes on this page." : "No classes found."}</p>
                  <p className="mt-1 text-muted-foreground">Try adjusting your search or filters.</p>
                  {request.page > 0 && <Button variant="outline" className="mt-3" onClick={() => setRequest((previous) => ({ ...previous, page: 0 }))}>Go to first page</Button>}
                </TableCell></TableRow>
              ) : rows.map((row, index) => {
                const selected = selectedIds.includes(row.id);
                return (
                  <TableRow key={row.id} data-state={selected ? "selected" : undefined} className="cursor-pointer" onClick={() => navigate(`/classes/${row.id}/detail`)}>
                    <TableCell className="py-4 pl-5" onClick={(e) => e.stopPropagation()}>
                      <Checkbox aria-label={`Select class ${row.code}`} checked={selected}
                        onCheckedChange={(checked) => setSelection((previous) => {
                          const ids = previous.scope === selectionScope ? previous.ids : [];
                          return { scope: selectionScope, ids: checked === true ? [...new Set([...ids, row.id])] : ids.filter((id) => id !== row.id) };
                        })} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{request.page * request.size + index + 1}</TableCell>
                    <TableCell>
                      <span className="font-semibold text-foreground">{row.code}</span>
                      {row.name !== row.code && <span className="mt-1 block max-w-64 truncate text-xs text-muted-foreground" title={row.name}>{row.name}</span>}
                    </TableCell>
                    <TableCell title={row.academyBrandName}>{formatClassText(row.academyBrandCode || row.academyBrandName)}</TableCell>
                    <TableCell>{formatClassText(row.traineeTypeName || row.traineeTypeCode)}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}><Link to={`/training-programs/${row.programId}/detail`} title={row.programName}
                      className="text-primary hover:underline">{row.programCode} ({row.programVersion})</Link></TableCell>
                    <TableCell>
                      {formatClassText(row.classAdmins?.join(", "))}
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">{row.actualTraineeCount ?? "—"} / {row.plannedTraineeCount ?? "—"}</span>
                    </TableCell>
                    <TableCell>{formatClassDate(row.actualStartDate || row.expectedStartDate)}</TableCell>
                    <TableCell>{formatClassText(row.masterTrainers?.join(", "))}</TableCell>
                    <TableCell><TrainingClassStatusBadge status={row.status} /></TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      {canDeleteClass ? (
                        <Button type="button" variant="ghost" size="sm" className="text-destructive" aria-label={`Delete class ${row.code}`}
                          disabled={row.status !== "DRAFT" || deletion.isPending} title={row.status === "DRAFT" ? "Delete class" : "Only Draft classes can be deleted"}
                          onClick={() => { setDeleteTarget(row); setDeleteError(""); setFeedback(""); }}>
                          <Trash2 aria-hidden="true" className="h-4 w-4" />Delete
                        </Button>
                      ) : (
                        <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground" aria-label={`View class ${row.code}`}
                          onClick={() => navigate(`/classes/${row.id}/detail`)}>
                          <Eye aria-hidden="true" className="h-4 w-4" />View
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {isReady && rows.length > 0 && request.page === totalPages - 1 && (
            <p className="py-7 text-center text-sm text-muted-foreground">— You&apos;ve reached the end —</p>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm">
          <div role="status" aria-live="polite">
            {isReady ? `Showing ${rows.length ? request.page * request.size + 1 : 0}–${rows.length ? request.page * request.size + rows.length : 0} of ${total} entries` : ""}
            {isReady && selectedCount > 0 && <span className="ml-2 text-muted-foreground">({selectedCount} selected on this page)</span>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Label htmlFor="class-page-size">Rows per page</Label>
              <Select value={String(request.size)} onValueChange={(value) => setRequest((previous) => ({ ...previous, size: Number(value), page: 0 }))}>
              <SelectTrigger id="class-page-size" className="w-20"><SelectValue /></SelectTrigger>
              <SelectContent>{[10, 20, 50].map((size) => <SelectItem key={size} value={String(size)}>{size}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
            <span>{isReady && totalPages > 0 ? `Page ${request.page + 1} of ${totalPages}` : ""}</span>
            <Button variant="outline" size="icon" aria-label="Previous page" disabled={request.page === 0 || query.isFetching}
              onClick={() => setRequest((previous) => ({ ...previous, page: previous.page - 1 }))}><ChevronLeft aria-hidden="true" className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" aria-label="Next page" disabled={!isReady || query.isFetching || request.page + 1 >= totalPages}
              onClick={() => setRequest((previous) => ({ ...previous, page: previous.page + 1 }))}><ChevronRight aria-hidden="true" className="h-4 w-4" /></Button>
            </div>
          </div>
        </footer>
      </section>
      {creating && <TrainingClassCreateDialog onClose={() => setCreating(false)} onCreated={() => {
        setCreating(false);
        setSearchInput("");
        setRequest((previous) => ({ ...previous, page: 0, search: "", filters: {}, sortField: "createdAt", sortDirection: "desc" }));
        setSelection({ scope: "", ids: [] });
        setFeedback("Class created successfully.");
      }} />}
      <Dialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open && !deletion.isPending) setDeleteTarget(null); }}>
        <DialogContent showCloseButton={!deletion.isPending} onEscapeKeyDown={(event) => { if (deletion.isPending) event.preventDefault(); }} onPointerDownOutside={(event) => { if (deletion.isPending) event.preventDefault(); }}>
          <DialogHeader><DialogTitle>Delete Class?</DialogTitle><DialogDescription>Delete class {deleteTarget?.code}? This action cannot be undone.</DialogDescription></DialogHeader>
          {deleteError && <p role="alert" className="text-sm text-destructive">{deleteError}</p>}
          <DialogFooter><Button type="button" variant="outline" disabled={deletion.isPending} onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button type="button" variant="destructive" disabled={deletion.isPending || deleteTarget?.status !== "DRAFT"} onClick={() => { if (deleteTarget?.status === "DRAFT") { setDeleteError(""); deletion.mutate(deleteTarget.id); } }}>{deletion.isPending ? "Deleting..." : "Delete Class"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
