import { useEffect, useMemo, useRef, useState } from "react";
import type { AxiosResponse } from "axios";
import dayjs from "dayjs";
import { ProTable } from "@/shared/components/datatable/ProTable";
import { useProTable } from "@/shared/components/datatable/hook/useProTable";
import type { EntitySchema, FileFormat, PageResponse, Pagination } from "@/shared/types";
import {
  DEFAULT_MANAGED_ENROLLMENT_STATUSES,
  MANAGED_ENROLLMENT_STATUS_OPTIONS,
  type ManagedEnrollmentStatus,
  type ManagedTrainee,
  type ManagedTraineeQuery,
} from "@/features/usermanagement/types/managed-trainee";

const ENROLLMENT_STATUS_FILTER = "enrollmentStatus";

interface ManagedTraineeTableProps {
  /** Cache scope, e.g. `me-12` or `instructor-3-12`. Remount the table (React key) when it changes. */
  scopeKey: string;
  /** Permission that grants read + export for this view (MY_TRAINEE_READ / INSTRUCTOR_TRAINEE_READ). */
  readPermission: string;
  fetchPage: (query: ManagedTraineeQuery) => Promise<PageResponse<ManagedTrainee>>;
  /** Must resolve to the raw axios response (blob + headers), as useProTable.exportFile expects. */
  exportFile: (format: FileFormat, query: ManagedTraineeQuery) => Promise<AxiosResponse<Blob>>;
}

const schemaFields: EntitySchema["fields"] = [
  // Widths (sum + checkbox/index columns = 780px) fit next to a w-72 sidebar on a 1440px screen.
  { name: "traineeCode", label: "Code", type: "text", sortable: true, bold: true, width: 105 },
  { name: "fullName", label: "Full Name", type: "text", sortable: true, bold: true, width: 150 },
  { name: "email", label: "Email", type: "text", sortable: true, width: 155 },
  { name: "fptAccount", label: "Account", type: "text", sortable: true, width: 100 },
  {
    name: ENROLLMENT_STATUS_FILTER,
    label: "Status",
    width: 100,
    type: "select",
    options: MANAGED_ENROLLMENT_STATUS_OPTIONS,
    sortable: true,
    filterable: true,
    filterType: "select",
    filterOptions: MANAGED_ENROLLMENT_STATUS_OPTIONS,
  },
  // LocalDate from the API is pre-formatted (see getPage): the shared "date" cell defaults to a
  // date-time format, which would show a time-zone shifted "07:00" for a date-only value.
  { name: "enrolledDate", label: "Enrolled", type: "text", sortable: true, width: 100 },
];

const toStatuses = (value: unknown): ManagedEnrollmentStatus[] | undefined => {
  if (value === undefined || value === null || value === "") return undefined;
  const values = Array.isArray(value) ? value : [value];
  return values.map((item) => String(item) as ManagedEnrollmentStatus);
};

/**
 * Read-only trainee list of one class, built on the shared ProTable (server-side paging, search,
 * sort, status filter, export). No create / edit / delete / import and no row actions.
 */
export function ManagedTraineeTable({ scopeKey, readPermission, fetchPage, exportFile }: ManagedTraineeTableProps) {
  const schema = useMemo<EntitySchema>(
    () => ({ entityName: `managed-trainees-${scopeKey}`, idField: "enrollmentId", fields: schemaFields }),
    [scopeKey],
  );

  // Export uses the same search / status filter as the last loaded page.
  const lastQueryRef = useRef<ManagedTraineeQuery>({});
  const [defaultsApplied, setDefaultsApplied] = useState(false);

  const tableApi = useMemo(
    () => ({
      getPage: (pagination: Pagination, search?: string, filters?: Record<string, unknown>) => {
        const query: ManagedTraineeQuery = {
          page: pagination.page,
          size: pagination.size,
          sort: pagination.sort,
          search,
          enrollmentStatuses: toStatuses(filters?.[ENROLLMENT_STATUS_FILTER]),
        };
        lastQueryRef.current = query;
        return fetchPage(query).then((page) => ({
          ...page,
          content: (page.content ?? []).map((row) => ({
            ...row,
            enrolledDate: row.enrolledDate ? dayjs(row.enrolledDate).format("DD/MM/YYYY") : null,
          })),
        }));
      },
      export: (format: FileFormat) => exportFile(format, lastQueryRef.current),
    }),
    [fetchPage, exportFile],
  );

  const table = useProTable(tableApi, schema, {
    permissionOverrides: {
      canRead: defaultsApplied,
      canCreate: false,
      canUpdate: false,
      canDelete: false,
      canImport: false,
      canExport: true,
    },
  });

  // Show the backend default (Active + Enrolled) as a visible, removable filter before the first load.
  useEffect(() => {
    table.setFilters({ [ENROLLMENT_STATUS_FILTER]: [...DEFAULT_MANAGED_ENROLLMENT_STATUSES] });
    setDefaultsApplied(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // useProTable derives permission keys from entityName; point them at the feature permission instead.
  // The display name ("Export Trainees") is also decoupled from the per-class cache key.
  const tableView = {
    ...table,
    schema: { ...table.schema, entityName: "trainees" },
    permission: {
      ...table.permission,
      keys: { ...table.permission.keys, read: readPermission, export: readPermission },
    },
  };

  return <ProTable table={tableView} hideActions autoPageSize={false} />;
}
