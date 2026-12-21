import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Upload } from "lucide-react";
import { locationApi } from "@/features/usermanagement/api";
import { TooltipWrapper } from "@/shared/components/datatable/common/TooltipWrapper";
import { ExportModal } from "@/shared/components/datatable/dataio/ExportModal";
import { ImportModal } from "@/shared/components/datatable/dataio/ImportModal";
import { ImportResultModal } from "@/shared/components/datatable/dataio/ImportResultModal";
import { downloadBlob, getFilenameFromHeader } from "@/shared/components/datatable/util/dataio.utils";
import { Button } from "@/shared/components/ui/button";
import { usePermissions } from "@/shared/hooks/usePermissions";
import type { FileFormat, ImportResult } from "@/shared/types";

const extensions: Record<FileFormat, string> = { EXCEL: "xlsx", CSV: "csv", PDF: "pdf" };

export function LocationDataActions() {
  const { hasPermission } = usePermissions();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<"import" | "export" | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const canImport = hasPermission("LOCATION_IMPORT");
  const canExport = hasPermission("LOCATION_EXPORT");

  const importFile = async (file: File) => {
    try {
      return await locationApi.import(file);
    } finally {
      void queryClient.invalidateQueries({ queryKey: ["locations-all"] });
      void queryClient.invalidateQueries({ queryKey: ["relation"] });
    }
  };

  const exportFile = async (format: FileFormat) => {
    const { data, headers } = await locationApi.export(format);
    const filename = getFilenameFromHeader(headers["content-disposition"]);
    downloadBlob(data, filename ?? `locations.${extensions[format]}`);
  };

  return (
    <>
      {canImport && (
        <TooltipWrapper content="Import locations">
          <Button type="button" variant="outline" size="icon" className="size-7 rounded-lg"
            aria-label="Import locations" onClick={() => setDialog("import")}>
            <Upload className="size-4" />
          </Button>
        </TooltipWrapper>
      )}
      {canExport && (
        <TooltipWrapper content="Export locations">
          <Button type="button" variant="outline" size="icon" className="size-7 rounded-lg"
            aria-label="Export locations" onClick={() => setDialog("export")}>
            <Download className="size-4" />
          </Button>
        </TooltipWrapper>
      )}
      <ImportModal
        open={dialog === "import"}
        onOpenChange={(open) => setDialog(open ? "import" : null)}
        title="Import locations"
        description="Add locations from an Excel or CSV file. This applies to the location list."
        table={{ schema: { entityName: "location" }, importFile }}
        canImport={canImport}
        onImportSuccess={setResult}
      />
      <ExportModal
        open={dialog === "export"}
        onOpenChange={(open) => setDialog(open ? "export" : null)}
        title="Export locations"
        description="Choose a format to download the location list."
        table={{ exportFile }}
        canExport={canExport}
      />
      {canImport && result && (
        <ImportResultModal
          open
          onOpenChange={(open) => { if (!open) setResult(null); }}
          result={result}
          onBackToImport={() => {
            setResult(null);
            setDialog("import");
          }}
        />
      )}
    </>
  );
}
