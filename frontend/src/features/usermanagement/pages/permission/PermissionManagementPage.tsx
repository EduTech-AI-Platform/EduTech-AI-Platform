import { entityConfig } from "@/features/usermanagement/crud-configs/permission.config";
import { permissionCatalogApi } from "@/features/usermanagement/api";
import { buildPermissionCatalogOptions } from "@/features/usermanagement/utils/permission-catalog.utils";
import { AutoCrudPage } from "@/shared/components/crud/AutoCrudPage";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

export default function PermissionManagementPage() {
  const catalogQuery = useQuery({
    queryKey: ["permission-catalog"],
    queryFn: () => permissionCatalogApi.getCatalog(),
    staleTime: 5 * 60 * 1000,
  });

  const modules = useMemo(
    () => catalogQuery.data ? buildPermissionCatalogOptions(catalogQuery.data).modules : [],
    [catalogQuery.data],
  );
  const moduleOptions = useMemo(
    () => [{ label: "Unassigned", value: "__UNASSIGNED__" }, ...modules],
    [modules],
  );
  const schema = useMemo(() => ({
    ...entityConfig.schema,
    fields: entityConfig.schema.fields.map((field) => {
      if (field.name === "moduleCode") {
        return { ...field, type: "select" as const, options: moduleOptions, filterOptions: moduleOptions };
      }
      return field;
    }),
  }), [moduleOptions]);
  const entity = useMemo(() => ({ ...entityConfig, schema }), [schema]);

  return (
    <>
      <AutoCrudPage entity={entity} />
      {catalogQuery.isError && (
        <div role="alert" className="m-6 rounded-md border border-destructive/40 p-4 text-sm">
          Could not load permission categories. The permission list is still available; module filters and assignments may be incomplete.
        </div>
      )}
    </>
  );
}
