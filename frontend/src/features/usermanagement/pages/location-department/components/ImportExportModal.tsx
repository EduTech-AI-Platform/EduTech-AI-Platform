import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Download, Upload, FileSpreadsheet, Loader2 } from "lucide-react";
import { departmentApi, locationApi } from "@/features/usermanagement/api";
import { toast } from "sonner";

interface ImportExportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function ImportExportModal({
  open,
  onOpenChange,
  onSuccess,
}: ImportExportModalProps) {
  const [exportingDept, setExportingDept] = useState(false);
  const [exportingLoc, setExportingLoc] = useState(false);
  const [importingDept, setImportingDept] = useState(false);
  const [importingLoc, setImportingLoc] = useState(false);

  const handleExport = async (type: "departments" | "locations") => {
    try {
      if (type === "departments") setExportingDept(true);
      else setExportingLoc(true);

      const api = type === "departments" ? departmentApi : locationApi;
      const response = await api.export("EXCEL");
      const rawData = (response as any)?.data ?? response;
      const blob = rawData instanceof Blob ? rawData : new Blob([rawData]);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${type}_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Đã xuất file Excel ${type} thành công!`);
    } catch {
      toast.error(`Không thể xuất file ${type}.`);
    } finally {
      if (type === "departments") setExportingDept(false);
      else setExportingLoc(false);
    }
  };

  const handleImport = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "departments" | "locations",
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      if (type === "departments") setImportingDept(true);
      else setImportingLoc(true);

      const api = type === "departments" ? departmentApi : locationApi;
      const res = await api.import(file);
      if (res && (res.failureCount === 0 || !res.errors || res.errors.length === 0)) {
        toast.success(`Import ${type} thành công! Đã xử lý ${res.successCount ?? 0} dòng.`);
      } else {
        toast.warning(
          `Import ${type} hoàn tất với một số cảnh báo. Thành công: ${res?.successCount ?? 0}, Thất bại: ${res?.failureCount ?? 0}.`,
        );
      }
      onSuccess?.();
      onOpenChange(false);
    } catch {
      toast.error(`Không thể nhập file ${type}. Vui lòng kiểm tra định dạng.`);
    } finally {
      if (type === "departments") setImportingDept(false);
      else setImportingLoc(false);
      e.target.value = "";
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-foreground" />
            <span>Import / Export Dữ liệu</span>
          </DialogTitle>
          <DialogDescription>
            Nhập hoặc xuất dữ liệu phòng ban và địa điểm định dạng Excel
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-3">
          {/* Departments Section */}
          <div className="border rounded-xl p-3.5 space-y-2.5 bg-muted/20">
            <h4 className="text-sm font-semibold text-foreground">Phòng ban (Departments)</h4>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => handleExport("departments")}
                disabled={exportingDept}
              >
                {exportingDept ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>Export Excel</span>
              </Button>

              <label className="inline-flex">
                <input
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  className="hidden"
                  onChange={(e) => handleImport(e, "departments")}
                  disabled={importingDept}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5 pointer-events-none"
                  disabled={importingDept}
                >
                  {importingDept ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  <span>Import Excel</span>
                </Button>
              </label>
            </div>
          </div>

          {/* Locations Section */}
          <div className="border rounded-xl p-3.5 space-y-2.5 bg-muted/20">
            <h4 className="text-sm font-semibold text-foreground">Địa điểm (Locations)</h4>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => handleExport("locations")}
                disabled={exportingLoc}
              >
                {exportingLoc ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>Export Excel</span>
              </Button>

              <label className="inline-flex">
                <input
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  className="hidden"
                  onChange={(e) => handleImport(e, "locations")}
                  disabled={importingLoc}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5 pointer-events-none"
                  disabled={importingLoc}
                >
                  {importingLoc ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  <span>Import Excel</span>
                </Button>
              </label>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
