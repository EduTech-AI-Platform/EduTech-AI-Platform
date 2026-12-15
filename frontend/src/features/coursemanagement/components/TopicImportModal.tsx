import { useState, useRef, type ChangeEvent, type DragEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  UploadCloud,
  FileSpreadsheet,
  X,
  CheckCircle2,
  Loader2,
  ArrowRight,
  AlertTriangle,
  Layers,
  Calendar,
  ClipboardCheck,
  BookOpen,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Label } from "@/shared/components/ui/label";
import { toast } from "sonner";
import { topicApi } from "../api/topic.api";
import type { TopicImportResponseDTO } from "../types/topic.types";

interface TopicImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImportSuccess?: (result: TopicImportResponseDTO) => void;
}

export function TopicImportModal({
  open,
  onOpenChange,
  onImportSuccess,
}: TopicImportModalProps) {
  const navigate = useNavigate();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [overwrite, setOverwrite] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [importResult, setImportResult] = useState<TopicImportResponseDTO | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = () => {
    setSelectedFile(null);
    setOverwrite(false);
    setIsDragging(false);
    setIsLoading(false);
    setImportResult(null);
  };

  const handleClose = (isOpen: boolean) => {
    if (!isLoading) {
      if (!isOpen) resetState();
      onOpenChange(isOpen);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      validateAndSetFile(file);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const validateAndSetFile = (file: File) => {
    const validExtensions = [".xlsx", ".xls"];
    const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    if (!validExtensions.includes(ext)) {
      toast.error("Invalid file format. Please select an Excel file (.xlsx).");
      return;
    }
    setSelectedFile(file);
    setImportResult(null);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      toast.error("Please select an Excel file to import.");
      return;
    }

    try {
      setIsLoading(true);
      const result = await topicApi.importSyllabus(selectedFile, overwrite);
      setImportResult(result);
      toast.success(
        `Syllabus ${result.code} (v${result.version}) imported successfully!`
      );
      onImportSuccess?.(result);
    } catch (error: any) {
      const msg = error?.response?.data?.message || "Import failed. Please check the Excel file structure.";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleViewDetail = () => {
    if (importResult?.topicId) {
      onOpenChange(false);
      resetState();
      navigate(`/topics/${importResult.topicId}/detail`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg p-6 rounded-2xl shadow-xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-indigo-600" />
            Import Topic Syllabus (Excel)
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Upload a FAMS syllabus Excel file (with Syllabus, Training Schedule, and Version Management sheets).
          </DialogDescription>
        </DialogHeader>

        {importResult ? (
          <div className="py-4 space-y-4">
            <div className="flex items-start gap-3 text-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-4 rounded-xl border border-emerald-200">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-base">
                  Topic imported successfully!
                </div>
                <div className="text-sm text-emerald-700 dark:text-emerald-300 mt-0.5">
                  <span className="font-bold">{importResult.code}</span> - {importResult.name} (v{importResult.version})
                </div>
              </div>
            </div>

            {/* Statistics summary */}
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 bg-muted/60 rounded-lg border flex items-center gap-2.5">
                <Layers className="h-4 w-4 text-indigo-600" />
                <div>
                  <div className="text-xs text-muted-foreground">Chapters</div>
                  <div className="font-bold text-foreground">{importResult.chapterCount} chapters</div>
                </div>
              </div>
              <div className="p-3 bg-muted/60 rounded-lg border flex items-center gap-2.5">
                <Calendar className="h-4 w-4 text-violet-600" />
                <div>
                  <div className="text-xs text-muted-foreground">Sessions</div>
                  <div className="font-bold text-foreground">{importResult.sessionCount} sessions</div>
                </div>
              </div>
              <div className="p-3 bg-muted/60 rounded-lg border flex items-center gap-2.5">
                <BookOpen className="h-4 w-4 text-blue-600" />
                <div>
                  <div className="text-xs text-muted-foreground">Activities</div>
                  <div className="font-bold text-foreground">{importResult.activityCount} activities</div>
                </div>
              </div>
              <div className="p-3 bg-muted/60 rounded-lg border flex items-center gap-2.5">
                <ClipboardCheck className="h-4 w-4 text-emerald-600" />
                <div>
                  <div className="text-xs text-muted-foreground">Assessments</div>
                  <div className="font-bold text-foreground">{importResult.assessmentCount} items</div>
                </div>
              </div>
            </div>

            {importResult.warnings && importResult.warnings.length > 0 && (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 rounded-lg text-xs space-y-1">
                <div className="font-semibold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5" /> Note:
                </div>
                {importResult.warnings.map((w, idx) => (
                  <div key={idx} className="text-amber-700 dark:text-amber-400 pl-5">
                    • {w}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="py-4 space-y-4">
            <div
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${isDragging
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/50 hover:bg-muted/30"
                }`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={handleFileChange}
              />
              <UploadCloud className="h-10 w-10 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm font-medium text-foreground">
                Click to select an Excel file or drag and drop it here
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Supported formats: .XLSX, .XLS (exported syllabus files)
              </p>
            </div>

            {selectedFile && (
              <div className="flex items-center justify-between p-3 bg-muted/60 border rounded-lg text-sm">
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <FileSpreadsheet className="h-4 w-4 text-primary shrink-0" />
                  <span className="truncate font-medium">{selectedFile.name}</span>
                  <span className="text-xs text-muted-foreground shrink-0">
                    ({(selectedFile.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
                {!isLoading && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 rounded-full hover:bg-destructive/10 hover:text-destructive"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                    }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            )}

            {/* Overwrite Checkbox */}
            <div className="flex items-start space-x-2.5 pt-1">
              <Checkbox
                id="overwrite-draft"
                checked={overwrite}
                onCheckedChange={(checked) => setOverwrite(checked === true)}
                className="mt-0.5"
              />
              <Label
                htmlFor="overwrite-draft"
                className="text-xs text-muted-foreground cursor-pointer font-normal leading-relaxed"
              >
                Allow overwriting an existing topic version in <span className="font-semibold text-foreground">Draft</span>.
              </Label>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleClose(false)}
            disabled={isLoading}
          >
            {importResult ? "Close" : "Cancel"}
          </Button>

          {importResult ? (
            <Button
              type="button"
              className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 font-medium"
              onClick={handleViewDetail}
            >
              <span>View topic details</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 font-medium"
              onClick={handleUpload}
              disabled={!selectedFile || isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Importing...
                </>
              ) : (
                "Import syllabus"
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
