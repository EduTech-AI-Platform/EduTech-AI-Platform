import { userImportApi } from "@/features/usermanagement/api/user-import.api";
import type { UserImportBatch, UserImportRow } from "@/features/usermanagement/types/user-import";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Download, FileSpreadsheet, RotateCw, Upload } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

const saveBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};

const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleString() : "—";
const isWorking = (status?: string) => status === "QUEUED" || status === "PROCESSING";

function StatusLabel({ value }: { value?: string | null }) {
  const tone = value === "SENT" || value === "IMPORTED" || value === "COMPLETED"
    ? "text-emerald-700 bg-emerald-50"
    : value === "FAILED" || value === "INVALID"
      ? "text-rose-700 bg-rose-50"
      : value === "PROCESSING"
        ? "text-blue-700 bg-blue-50"
        : "text-muted-foreground bg-muted";
  return <span className={`inline-flex rounded px-2 py-1 text-xs font-medium ${tone}`}>{value ?? "—"}</span>;
}

export default function UserImportPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const departmentParam = searchParams.get("departmentId");
  const parsedDepartmentId = departmentParam === null ? null : Number(departmentParam);
  const departmentId = parsedDepartmentId !== null && Number.isSafeInteger(parsedDepartmentId) && parsedDepartmentId > 0
    ? parsedDepartmentId : null;
  const optionsQuery = useQuery({
    queryKey: ["user-import-options"],
    queryFn: userImportApi.getOptions,
  });
  const options = optionsQuery.data;
  const selectedDepartment = options?.departments.find((department) => department.id === departmentId);
  const departmentBlocked = !options || (departmentParam === null ? !options.global : !selectedDepartment);
  const [file, setFile] = useState<File | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<number | null>(null);
  const previousBatchStatus = useRef<Record<number, string>>({});

  const previewMutation = useMutation({
    mutationFn: (selected: File) => departmentId === null
      ? userImportApi.preview(selected) : userImportApi.preview(selected, departmentId),
    onSuccess: async (batch) => {
      setSelectedBatchId(batch.id);
      await queryClient.invalidateQueries({ queryKey: ["user-import-history"] });
      toast.success(`Preview ready: ${batch.validRows} valid, ${batch.invalidRows} with errors.`);
    },
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Could not preview this workbook.")),
  });

  const historyQuery = useQuery({
    queryKey: ["user-import-history"],
    queryFn: userImportApi.getRecent,
  });

  const batchQuery = useQuery({
    queryKey: ["user-import-batch", selectedBatchId],
    queryFn: () => userImportApi.getBatch(selectedBatchId!),
    enabled: selectedBatchId !== null,
    refetchInterval: (query) => {
      const batch = query.state.data;
      return isWorking(batch?.status) ? 1500 : false;
    },
  });

  const confirmMutation = useMutation({
    mutationFn: (batchId: number) => userImportApi.confirm(batchId),
    onSuccess: async (batch) => {
      queryClient.setQueryData(["user-import-batch", batch.id], batch);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["user-import-history"] }),
        queryClient.invalidateQueries({ queryKey: ["user"] }),
        queryClient.invalidateQueries({ queryKey: ["department-users"] }),
        queryClient.invalidateQueries({ queryKey: ["department-list-all"] }),
        queryClient.invalidateQueries({ queryKey: ["available-users-for-dept"] }),
      ]);
      toast.success("Import confirmed. Valid rows are being processed in the background.");
    },
    onError: (error: unknown) => toast.error(getApiErrorMessage(error, "Could not confirm this import.")),
  });

  const currentBatch: UserImportBatch | undefined = batchQuery.data ?? previewMutation.data;
  const rows = currentBatch?.rows ?? [];
  const history = historyQuery.data ?? [];
  const previewReady = currentBatch?.status === "PREVIEWED";

  useEffect(() => {
    if (!currentBatch) return;
    const previous = previousBatchStatus.current[currentBatch.id];
    if (previous && isWorking(previous) && currentBatch.status === "COMPLETED") {
      toast.success(`Import complete: ${currentBatch.importedRows} users created; ${currentBatch.failedRows} rows failed.`);
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["user-import-history"] }),
        queryClient.invalidateQueries({ queryKey: ["user"] }),
        queryClient.invalidateQueries({ queryKey: ["department-users"] }),
        queryClient.invalidateQueries({ queryKey: ["department-list-all"] }),
        queryClient.invalidateQueries({ queryKey: ["available-users-for-dept"] }),
      ]);
    }
    previousBatchStatus.current[currentBatch.id] = currentBatch.status;
  }, [currentBatch, queryClient]);

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0] ?? null;
    if (next && !next.name.toLowerCase().endsWith(".xlsx")) {
      setFile(null);
      event.target.value = "";
      toast.error("Choose an .xlsx workbook.");
      return;
    }
    setFile(next);
  };

  const downloadTemplate = async () => {
    try {
      saveBlob(await userImportApi.downloadTemplate(), "user-template.xlsx");
    } catch {
      toast.error("Could not download the user template.");
    }
  };

  const downloadErrors = async (batch: UserImportBatch) => {
    try {
      saveBlob(await userImportApi.downloadErrors(batch.id), `user-import-${batch.id}-errors.xlsx`);
    } catch {
      toast.error("Could not download the error report.");
    }
  };

  return (
    <PageScaffold
      title="Import users"
      description="Check every row before creating accounts. Import does not send invitation emails. You can send an invitation manually from Users."
      leading={<Button type="button" variant="outline" size="icon" aria-label="Back to users" onClick={() => navigate(departmentParam === null ? "/users" : "/department-users")}>
              <ArrowLeft size={16} />
            </Button>}
      actions={<Button type="button" variant="outline" onClick={downloadTemplate}>
            <Download className="mr-2 h-4 w-4" /> Download template
          </Button>} pathName={{ users: "Users", "users/import": "Import users" }}>

        {optionsQuery.isError ? (
          <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(optionsQuery.error, "Could not load user import permissions.")}</p>
        ) : null}

        {departmentParam !== null || (options && !options.global) ? (
          <section aria-label="Import department" className="rounded-xl border bg-card p-5">
            <h2 className="text-base font-semibold">New workbook: import into department</h2>
            {optionsQuery.isPending ? <p role="status" className="mt-2 text-sm">Loading departments…</p> : null}
            {options && !options.global ? (
              <label className="mt-2 block text-sm">
                Department
                <select className="mt-1 block rounded border bg-background px-2 py-1" value={selectedDepartment?.id ?? ""}
                  onChange={(event) => {
                    const next = new URLSearchParams(searchParams);
                    if (event.target.value) next.set("departmentId", event.target.value);
                    else next.delete("departmentId");
                    setSearchParams(next);
                  }}>
                  <option value="">Choose a department</option>
                  {options.departments.map((department) => <option key={department.id} value={department.id}>{department.name} ({department.code})</option>)}
                </select>
              </label>
            ) : null}
            {options && departmentParam !== null && !selectedDepartment ? (
              <p role="alert" className="mt-2 text-sm text-destructive">The selected department is unavailable or inactive. Select an active department in your import scope.</p>
            ) : null}
            {selectedDepartment ? (
              <p className="mt-2 text-sm">{selectedDepartment.name} ({selectedDepartment.code}). {options?.global
                ? `Every valid row will join this department. Leave Department Codes blank or enter this code.`
                : "Blank Department Codes default to this department. Explicit codes may target any department in your assigned subtree."}</p>
            ) : null}
          </section>
        ) : null}

        <section className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.65fr)]">
          <div className="space-y-4 rounded-xl border bg-card p-5">
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="mt-0.5 h-5 w-5 text-primary" />
              <div>
                <h2 className="text-base font-semibold">1. Select a workbook</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  One sheet named <span className="font-medium text-foreground">Users</span>; up to{" "}
                  {(options?.maxRows ?? 5000).toLocaleString()} rows and{" "}
                  {Math.max(1, Math.round((options?.maxFileBytes ?? 20_971_520) / (1024 * 1024)))} MB.
                </p>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
              <Input aria-label="Select a workbook" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={onFileChange} />
              <Button
                type="button"
                variant="secondary"
                disabled={!file || previewMutation.isPending || departmentBlocked}
                onClick={() => file && previewMutation.mutate(file)}
              >
                <Upload className="mr-2 h-4 w-4" />
                {previewMutation.isPending ? "Checking rows…" : "Preview workbook"}
              </Button>
            </div>
            <div className="border-t pt-3 text-xs leading-5 text-muted-foreground">
              <p>Required columns: Email, First Name, Last Name, Roles, User Type, Date of Birth (yyyy-MM-dd or an Excel date). User Type accepts STAFF, TRAINEE, or INSTRUCTOR. Blank User Type cells default to TRAINEE.</p>
              {options?.global && departmentParam === null ? (
                <p>Department Codes are optional. Separate multiple codes with semicolons. The first department is primary.</p>
              ) : null}
              <p>National ID (CCCD) is optional. Use a Text cell to keep leading zeros.</p>
              Password, account status, and active state are set by the system and are not accepted from the file.
            </div>
          </div>

          <div className="rounded-xl border bg-card p-5">
            <h2 className="text-base font-semibold">Import rules</h2>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />Duplicate emails or user codes are rejected.</li>
              <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />Roles are global for users with global import and assignment permissions. Department-scoped imports assign roles only within the selected department.</li>
              <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />Initial password: last word of First Name without accents (first letter uppercase, remaining letters lowercase, up to 50 letters) + birth date ddMMyyyy + @. Example: Khoa05092003@.</li>
              <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />Invitation email is not sent automatically, including when a batch completes.</li>
            </ul>
          </div>
        </section>

        {currentBatch ? (
          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4">
              <div>
                <p className="text-xs text-muted-foreground">Batch #{currentBatch.id} · {currentBatch.originalFilename}</p>
                <h2 className="mt-1 text-lg font-semibold">2. Review rows</h2>
              </div>
              <StatusLabel value={currentBatch.status} />
            </div>
            <div className="grid grid-cols-2 gap-4 border-b px-5 py-4 sm:grid-cols-4">
              <Count label="Rows in file" value={currentBatch.totalRows} />
              <Count label="Ready to import" value={currentBatch.validRows} />
              <Count label="Rows with errors" value={currentBatch.invalidRows + currentBatch.failedRows} />
              <Count label="Processed" value={currentBatch.processedRows} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
              <p className="text-sm text-muted-foreground">
                {previewReady
                  ? currentBatch.invalidRows > 0
                    ? `Confirming imports ${currentBatch.validRows} valid rows; ${currentBatch.invalidRows} invalid rows will be skipped.`
                    : `Confirm to import ${currentBatch.validRows} valid rows.`
                  : "Users sign in with their initial password and must set a personal password. Initial passwords expire after the configured period (48 hours by default). A manual invitation remains available from Users."}
              </p>
              <div className="flex gap-2">
                {currentBatch.invalidRows + currentBatch.failedRows > 0 ? (
                  <Button type="button" variant="outline" size="sm" onClick={() => downloadErrors(currentBatch)}>
                    <Download className="mr-2 h-4 w-4" /> Error report
                  </Button>
                ) : null}
                {previewReady ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={currentBatch.validRows === 0 || confirmMutation.isPending}
                    onClick={() => confirmMutation.mutate(currentBatch.id)}
                  >
                    {confirmMutation.isPending ? "Confirming…" : "Confirm valid rows"}
                  </Button>
                ) : isWorking(currentBatch.status) ? (
                  <span className="inline-flex items-center text-sm text-muted-foreground"><RotateCw className="mr-2 h-4 w-4 animate-spin" />Updating progress</span>
                ) : null}
              </div>
            </div>
            <div className="max-h-[460px] overflow-auto">
              <table className="w-full min-w-[880px] text-left text-sm">
                <thead className="sticky top-0 border-b bg-background text-xs text-muted-foreground">
                  <tr><th className="px-5 py-3 font-medium">Excel row</th><th className="px-3 py-3 font-medium">Email</th><th className="px-3 py-3 font-medium">User Type</th><th className="px-3 py-3 font-medium">Department Codes</th><th className="px-3 py-3 font-medium">Account</th><th className="px-3 py-3 font-medium">Email at import</th><th className="px-3 py-3 font-medium">Validation / processing</th></tr>
                </thead>
                <tbody>
                  {rows.map((row) => <ImportRowView key={row.id} row={row} />)}
                  {rows.length === 0 ? <tr><td className="px-5 py-8 text-center text-muted-foreground" colSpan={7}>This batch has no row details.</td></tr> : null}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
            <div>
              <h2 className="text-base font-semibold">Recent imports</h2>
              <p className="mt-1 text-sm text-muted-foreground">Preview and processing history stays available after leaving this page.</p>
            </div>
            {historyQuery.isFetching ? <span className="text-xs text-muted-foreground">Refreshing…</span> : null}
          </div>
          {historyQuery.isError ? <p role="alert" className="p-5 text-sm text-destructive">Could not load import history.</p> : null}
          {!historyQuery.isLoading && history.length === 0 ? <p className="p-5 text-sm text-muted-foreground">No user imports yet.</p> : null}
          {history.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead className="border-b text-xs text-muted-foreground"><tr><th className="px-5 py-3 font-medium">Batch / file</th><th className="px-3 py-3 font-medium">Created</th><th className="px-3 py-3 font-medium">Rows</th><th className="px-3 py-3 font-medium">Status</th><th className="px-5 py-3 text-right font-medium">Progress</th></tr></thead>
                <tbody>
                  {history.map((batch) => (
                    <tr key={batch.id} className={`border-b last:border-0 ${selectedBatchId === batch.id ? "bg-muted/50" : ""}`}>
                      <td className="px-5 py-3"><button className="text-left font-medium hover:underline" onClick={() => setSelectedBatchId(batch.id)}>#{batch.id} · {batch.originalFilename}</button><div className="mt-1 text-xs text-muted-foreground">by {batch.actor}</div></td>
                      <td className="px-3 py-3 text-muted-foreground">{dateLabel(batch.createdAt)}</td>
                      <td className="px-3 py-3">{batch.totalRows}</td>
                      <td className="px-3 py-3"><StatusLabel value={batch.status} /></td>
                      <td className="px-5 py-3 text-right tabular-nums">{batch.processedRows}/{batch.validRows}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>

    </PageScaffold>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return <div><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{value}</p></div>;
}

function ImportRowView({ row }: { row: UserImportRow }) {
  const rowAccountState = row.status === "IMPORTED" ? "INVITED" : row.status === "FAILED" ? "FAILED" : "NOT CREATED";
  const detail = row.errors.map((error) => `${error.field}: ${error.message}`).join(" · ");
  return (
    <tr className="border-b last:border-0 align-top">
      <td className="px-5 py-3 tabular-nums text-muted-foreground">{row.rowNumber}</td>
      <td className="px-3 py-3 font-medium">{row.email || "—"}</td>
      <td className="px-3 py-3">{row.userType || "—"}</td>
      <td className="px-3 py-3">{row.departmentCodes?.length ? row.departmentCodes.join("; ") : "—"}</td>
      <td className="px-3 py-3"><StatusLabel value={rowAccountState} /></td>
      <td className="px-3 py-3">{row.invitationEmailStatus === "NOT_SENT" ? "Not sent" : <StatusLabel value={row.invitationEmailStatus} />}</td>
      <td className="max-w-md px-3 py-3 text-xs leading-5 text-muted-foreground">{detail || <StatusLabel value={row.status} />}</td>
    </tr>
  );
}
