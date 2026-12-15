import { useRef, useState } from "react";
import { FileText, Upload, X } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/shared/lib/utils";

const MAX_PDF_BYTES = 10 * 1024 * 1024;
const PDF_NAME = /\.pdf$/i;

async function* readFolder(directory: FileSystemDirectoryEntry): AsyncGenerator<File> {
  const reader = directory.createReader();
  while (true) {
    const entries = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (!entries.length) return;
    for (const entry of entries) {
      if (entry.isDirectory) {
        yield* readFolder(entry as FileSystemDirectoryEntry);
      } else if (entry.isFile && PDF_NAME.test(entry.name)) {
        yield await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
      }
    }
  }
}

interface PdfFilePickerProps {
  id: string;
  label: string;
  chooseLabel?: string;
  files: File[];
  onChange: (files: File[]) => void;
  onReadingChange?: (reading: boolean) => void;
  multiple?: boolean;
  maxFiles?: number;
  disabled?: boolean;
}

export function PdfFilePicker({
  id, label, chooseLabel = "Chọn tệp PDF", files, onChange, onReadingChange, multiple = false, maxFiles = 1, disabled = false,
}: PdfFilePickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const locked = disabled || reading;

  function select(selection: File[]) {
    if (disabled || !selection.length) return;
    const nextFiles = multiple ? [...files, ...selection] : selection;
    if (nextFiles.length > maxFiles) {
      setError(maxFiles ? `Có thể chọn tối đa ${maxFiles} tệp.` : "Lô đã đủ số lượng hồ sơ.");
      return;
    }
    const invalid = selection.find(file => !PDF_NAME.test(file.name) || file.size === 0 || file.size > MAX_PDF_BYTES);
    if (invalid) {
      setError(`${invalid.name}: chọn tệp PDF có dung lượng lớn hơn 0 và tối đa 10 MiB.`);
      return;
    }
    setError("");
    onChange(nextFiles);
  }

  function selectFolder(selection: File[]) {
    const pdfs = selection.filter(file => PDF_NAME.test(file.name));
    if (!pdfs.length) {
      setError("Thư mục này không có tệp PDF.");
      return;
    }
    select(pdfs);
  }

  async function drop(transfer: DataTransfer) {
    if (disabled || reading) return;
    const items = Array.from(transfer.items ?? [])
      .filter(item => item.kind === "file")
      .map(item => ({ entry: item.webkitGetAsEntry?.(), file: item.getAsFile() }));
    const folders = items.flatMap(({ entry }) => entry?.isDirectory ? [entry as FileSystemDirectoryEntry] : []);
    if (!folders.length) {
      select(Array.from(transfer.files));
      return;
    }
    if (!multiple) {
      setError("Ô này nhận một tệp PDF. Kéo thư mục CV vào ô Hồ sơ ứng viên để thêm nhiều tệp.");
      return;
    }

    setReading(true);
    onReadingChange?.(true);
    try {
      const selected = items.flatMap(({ entry, file }) => !entry?.isDirectory && file && PDF_NAME.test(file.name) ? [file] : []);
      for (const pickedFolder of folders) {
        for await (const file of readFolder(pickedFolder)) {
          selected.push(file);
          if (selected.length + files.length > maxFiles) {
            select(selected);
            return;
          }
        }
      }
      selectFolder(selected);
    } catch {
      setError("Không đọc được thư mục. Hãy thử chọn thư mục bằng nút bên dưới.");
    } finally {
      setReading(false);
      onReadingChange?.(false);
    }
  }

  function remove(index: number) {
    setError("");
    onChange(files.filter((_, itemIndex) => itemIndex !== index));
  }

  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div
        className={cn(
          "flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-3 py-4 text-center transition-colors",
          dragging ? "border-primary bg-primary/5" : "border-border bg-muted/30",
          disabled && "opacity-60",
        )}
        onDragOver={event => {
          event.preventDefault();
          if (!locked && event.dataTransfer.types.includes("Files")) setDragging(true);
        }}
        onDragLeave={event => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
        }}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          void drop(event.dataTransfer);
        }}
      >
        <Upload aria-hidden="true" className="size-5 text-muted-foreground" />
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" variant="outline" size="sm" disabled={locked || maxFiles === 0}
            onClick={() => input.current?.click()}>
            {files.length ? (multiple ? "Thêm CV PDF" : "Đổi tệp") : chooseLabel}
          </Button>
          {multiple && (
            <Button type="button" variant="outline" size="sm" disabled={locked || maxFiles === 0}
              onClick={() => folder.current?.click()}>
              {reading ? "Đang đọc thư mục…" : "Chọn thư mục CV"}
            </Button>
          )}
        </div>
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {multiple ? "Kéo thả nhiều PDF hoặc cả thư mục" : "Kéo thả một tệp PDF"} · Tối đa 10 MiB/tệp
        </p>
        {multiple && (
          <Input ref={folder} type="file" {...{ webkitdirectory: "" }} multiple
            disabled={locked || maxFiles === 0} className="sr-only" tabIndex={-1} aria-label="Thư mục CV PDF"
            onChange={event => {
              const selection = Array.from(event.currentTarget.files ?? []);
              if (selection.length) selectFolder(selection);
              event.currentTarget.value = "";
            }} />
        )}
        <Input id={id} ref={input} type="file" accept=".pdf,application/pdf" multiple={multiple}
          disabled={locked || maxFiles === 0} className="sr-only" tabIndex={-1}
          aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
          aria-invalid={!!error}
          onChange={event => {
            select(Array.from(event.currentTarget.files ?? []));
            event.currentTarget.value = "";
          }} />
      </div>
      {error && <p id={`${id}-error`} role="alert" className="break-words text-sm text-destructive">{error}</p>}
      {!!files.length && (
        <ul aria-label={`Tệp đã chọn cho ${label}`} className="max-h-36 space-y-1 overflow-y-auto">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`} className="flex items-center gap-2 rounded-md border bg-card px-2.5 py-1 text-sm">
              <FileText aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate" title={file.name}>{file.name}</span>
              <Button type="button" variant="ghost" size="icon"
                aria-label={`Bỏ chọn ${file.name}`} disabled={locked} className="size-8" onClick={() => remove(index)}>
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
