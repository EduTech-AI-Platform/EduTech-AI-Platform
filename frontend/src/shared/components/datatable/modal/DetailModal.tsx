import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/shared/components/ui/sheet";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Separator } from "@/shared/components/ui/separator";
import { TooltipWrapper } from "@/shared/components/datatable/common/TooltipWrapper";
import { iconMap } from "@/shared/components/datatable/iconMap";
import { cn } from "@/shared/lib/utils";
import type { EntitySchema, FieldSchema } from "@/shared/types";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

interface DetailModalProps {
  open: boolean;
  onClose: (open: boolean) => void;
  schema: EntitySchema;
  row: any;
  relationOptions?: Record<string, any[]>;
  renderExtra?: (row: any, onClose?: () => void) => React.ReactNode;
}

export function DetailModal({
  open,
  onClose,
  schema,
  row,
  relationOptions = {},
  renderExtra,
}: DetailModalProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const isDraggingRef = useRef(false);

  useEffect(() => {
    if (!open) {
      setIsExpanded(false);
      setCustomWidth(null);
    }
  }, [open]);

  const handleToggleExpand = useCallback(() => {
    setCustomWidth(null);
    setIsExpanded((prev) => !prev);
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isDraggingRef.current = true;
    document.body.style.cursor = "ew-resize";
    document.body.style.userSelect = "none";

    const onMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const calculatedWidth = window.innerWidth - moveEvent.clientX;
      const minWidth = 480;
      const maxWidth = Math.floor(window.innerWidth * 0.95);
      const clamped = Math.max(minWidth, Math.min(maxWidth, calculatedWidth));
      setCustomWidth(clamped);
      setIsExpanded(clamped > 680);
    };

    const onMouseUp = () => {
      isDraggingRef.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }, []);

  if (!row) return null;

  const renderValue = (field: FieldSchema) => {
    const value = row[field.name];

    if (value === null || value === undefined) {
      return <span className="text-muted-foreground">—</span>;
    }

    if (field.type === "icon" || field.name === "icon") {
      const iconKey = value?.toString();
      const Icon =
        iconKey && iconKey in iconMap
          ? iconMap[iconKey as keyof typeof iconMap]
          : null;

      return (
        <>
          {Icon ? (
            <TooltipWrapper content={iconKey || "—"}>
              <span className="inline-flex items-center">
                <Icon className="h-4 w-4 text-muted-foreground" />
              </span>
            </TooltipWrapper>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </>
      );
    }

    if (field.name === "createdBy" || field.name === "updatedBy") {
      const users: any[] = relationOptions[field.name] ?? [];
      const matchedUser = users.find(
        (u) => u?.id?.toString() === value?.toString()
      );
      return matchedUser?.email ?? String(value);
    }

    switch (field.type) {
      case "boolean": {
        const labels = field.booleanLabels || { true: "Yes", false: "No" };
        const colorClass = value
          ? (labels.trueColor || "bg-green-500 text-white")
          : (labels.falseColor || "bg-red-400 text-white");
        return (
          <Badge className={colorClass}>
            {value ? labels.true : labels.false}
          </Badge>
        );
      }

      case "relation": {
        const rel = field.relation;
        if (!rel) return String(value);
        const options: any[] = relationOptions[field.name] ?? [];

        if (rel.multiple && Array.isArray(value)) {
          const matched = value
            .map((v: any) =>
              options.find(
                (opt) => opt[rel.valueField]?.toString() === v?.toString()
              )
            )
            .filter(Boolean);
          return matched.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {matched.map((m: any) => (
                <Badge key={m[rel.valueField]} variant="secondary" className="text-xs">
                  {m[rel.labelField]}
                </Badge>
              ))}
            </div>
          ) : (
            <span className="text-muted-foreground">—</span>
          );
        }

        const matched = options.find(
          (opt) => opt[rel.valueField]?.toString() === value?.toString()
        );
        return matched ? matched[rel.labelField] : String(value);
      }

      case "date": {
        try {
          const date = new Date(value);
          return date.toLocaleDateString("en-US", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          });
        } catch {
          return String(value);
        }
      }

      default: {
        if (Array.isArray(value)) {
          if (value.length === 0) {
            return <span className="text-muted-foreground">—</span>;
          }

          const firstItem = value[0];
          if (typeof firstItem === "object" && firstItem !== null) {
            if ("content" in firstItem && "correct" in firstItem) {
              return (
                <div className="flex flex-col gap-2 w-full">
                  {value.map((option: any, idx: number) => (
                    <div
                      key={option.id || idx}
                      className="flex items-start gap-2 p-2 rounded-md bg-muted/50"
                    >
                      <Badge
                        variant={option.correct ? "default" : "outline"}
                        className="shrink-0 mt-0.5"
                      >
                        {option.correct ? "✓" : String.fromCharCode(65 + idx)}
                      </Badge>
                      <span className="text-sm flex-1">{option.content}</span>
                    </div>
                  ))}
                </div>
              );
            }
            return (
              <div className="flex flex-col gap-1">
                {value.map((item: any, idx: number) => (
                  <Badge key={idx} variant="secondary" className="text-xs w-fit">
                    {JSON.stringify(item)}
                  </Badge>
                ))}
              </div>
            );
          }

          return (
            <div className="flex flex-wrap gap-1">
              {value.map((item: any, idx: number) => (
                <Badge key={idx} variant="secondary" className="text-xs">
                  {String(item)}
                </Badge>
              ))}
            </div>
          );
        }

        return String(value);
      }
    }
  };

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent
        side="right"
        style={customWidth ? { maxWidth: `${customWidth}px`, width: "100%" } : undefined}
        className={cn(
          "w-full transition-[max-width,width] duration-300 ease-in-out flex flex-col p-0 gap-0",
          !customWidth &&
            (isExpanded
              ? "sm:max-w-4xl md:max-w-5xl lg:max-w-6xl xl:max-w-[88vw]"
              : "sm:max-w-xl")
        )}
      >
        <div
          className="absolute -left-5 top-1/2 -translate-y-1/2 z-50 flex items-center cursor-ew-resize select-none group"
          onMouseDown={handleMouseDown}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleToggleExpand();
            }}
            title={
              isExpanded
                ? "Collapse to right"
                : "Expand to left"
            }
            aria-label={isExpanded ? "Collapse to right" : "Expand to left"}
            className={cn(
              "flex h-16 w-5 items-center justify-center rounded-l-lg border border-r-0 shadow-md transition-all",
              "bg-card/95 hover:bg-primary hover:text-primary-foreground border-border text-muted-foreground",
              isExpanded && "bg-primary/10 text-primary border-primary/40 font-semibold"
            )}
          >
            {isExpanded ? (
              <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            ) : (
              <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            )}
          </button>
        </div>

        <SheetHeader className="border-b px-5 py-3.5 flex flex-row items-center justify-between pr-12">
          <div className="flex items-center gap-3">
            <SheetTitle className="text-base font-semibold">Detail</SheetTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleToggleExpand}
              className="h-7 gap-1.5 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground border-border"
              title={isExpanded ? "Collapse to right" : "Expand to left"}
            >
              {isExpanded ? (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-primary" />
                  <span className="hidden sm:inline">Collapse</span>
                </>
              ) : (
                <>
                  <ChevronLeft className="h-3.5 w-3.5 text-primary" />
                  <span className="hidden sm:inline">Expand</span>
                </>
              )}
            </Button>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {renderExtra?.(row, () => onClose(false))}
          <div
            className={cn(
              "grid gap-3",
              isExpanded ? "grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3" : ""
            )}
          >
            {schema.fields
              .filter((f) => f.type !== "password")
              .map((field, index) => (
                <div key={field.name} className="space-y-1">
                  {index > 0 && !isExpanded && <Separator className="mb-2" />}
                  <div className="flex items-start gap-4 p-1.5 rounded-md hover:bg-muted/40 transition-colors">
                    <span className="text-sm font-medium text-muted-foreground min-w-[130px] shrink-0">
                      {field.label}
                    </span>
                    <div className="text-sm break-all flex-1 font-normal text-foreground">
                      {renderValue(field)}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
