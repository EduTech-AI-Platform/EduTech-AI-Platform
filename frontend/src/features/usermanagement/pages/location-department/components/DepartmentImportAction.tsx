import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { departmentApi } from "@/features/usermanagement/api";
import { PermissionGate } from "@/shared/components/PermissionGate";
import ActionButton from "@/shared/components/datatable/common/ActionButton";
import { ImportModal } from "@/shared/components/datatable/dataio/ImportModal";
import { ImportResultModal } from "@/shared/components/datatable/dataio/ImportResultModal";
import type { ImportResult } from "@/shared/types";

interface DepartmentImportActionProps {
  locationId: number;
  locationLabel: string;
  canImport: boolean;
}

export function DepartmentImportAction({ locationId, locationLabel, canImport }: DepartmentImportActionProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [resultOpen, setResultOpen] = useState(false);

  if (!canImport) return null;

  const importFile = async (file: File) => {
    try {
      return await departmentApi.importToLocation(file, locationId);
    } finally {
      // Refresh even when an import reports partially successful rows as an error.
      void queryClient.invalidateQueries({ queryKey: ["department"] });
      void queryClient.invalidateQueries({ queryKey: ["relation"] });
    }
  };

  return (
    <PermissionGate permission="DEPARTMENT_IMPORT">
      <ActionButton
        title="Import departments"
        tooltip={`Import departments into ${locationLabel} only`}
        icon={<Upload size={16} />}
        variant="secondary"
        onClick={() => setOpen(true)}
      />
      <ImportModal
        open={open}
        onOpenChange={setOpen}
        title={`Import departments into ${locationLabel}`}
        description={`Only imports into ${locationLabel}. Leave the Location column blank to use this location, or enter its location code. Rows with another location are rejected; valid rows can still be imported. Review the results for rejected rows.`}
        table={{ schema: { entityName: "department" }, importFile }}
        canImport={canImport}
        onImportSuccess={(importResult) => {
          setResult(importResult);
          setResultOpen(true);
        }}
      />
      <ImportResultModal
        open={resultOpen}
        onOpenChange={setResultOpen}
        result={result}
        onBackToImport={() => {
          setResultOpen(false);
          setOpen(true);
        }}
      />
    </PermissionGate>
  );
}
