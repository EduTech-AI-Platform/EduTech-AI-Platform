import { TableCell } from "@/shared/components/ui/table";
import { Switch } from "@/shared/components/ui/switch";
import { BadgeList } from "@/shared/components/datatable/common/BadgeList";
import { TooltipWrapper } from "@/shared/components/datatable/common/TooltipWrapper";
import { TruncatedText } from "@/shared/components/datatable/common/TruncatedText";
import { iconMap } from "@/shared/components/datatable/iconMap";
import type { FieldSchema } from "@/shared/types";
import { OverflowBadges } from "./OverflowBadges";
import { formatDateValue } from "./dateFormat";

// Re-export for backward compatibility
export type { DateFormatKey } from "./dateFormat";
export { DATE_FORMAT_CYCLE, DATE_FORMAT_LABELS, formatDateValue } from "./dateFormat";
export { OverflowBadges } from "./OverflowBadges";

interface CellRendererProps {
  field: FieldSchema;
  value: any;
  relationOptions?: Record<string, any[]>;
  onBooleanToggle?: (fieldName: string, newValue: boolean) => void;
  disableBooleanToggle?: boolean;
  dateFormat?: import("./dateFormat").DateFormatKey;
}

export function CellRenderer({
  field,
  value,
  relationOptions = {},
  onBooleanToggle,
  disableBooleanToggle = false,
  dateFormat,
}: CellRendererProps) {
  if (field.type === "boolean") {
    const labels = field.booleanLabels || { true: "Yes", false: "No" };
    const label = value ? labels.true : labels.false;
    const disableToggle = field.editable === false || disableBooleanToggle || !onBooleanToggle || !!field.dynamicChild;

    return (
      <TableCell>
        <TooltipWrapper content={label}>
          <div className="inline-flex">
            <Switch
              checked={!!value}
              disabled={disableToggle}
              onCheckedChange={(checked) =>
                onBooleanToggle?.(field.name, checked)
              }
              className="data-[state=checked]:bg-primary data-[state=unchecked]:bg-primary/40"
            />
          </div>
        </TooltipWrapper>
      </TableCell>
    );
  }

  if (field.type === "icon" || field.name === "icon") {
    const iconKey = value?.toString();
    const Icon =
      iconKey && iconKey in iconMap
        ? iconMap[iconKey as keyof typeof iconMap]
        : null;

    return (
      <TableCell>
        {Icon ? (
          <TooltipWrapper content={iconKey || "—"}>
            <span className="inline-flex items-center">
              <Icon className="h-4 w-4 text-muted-foreground" />
            </span>
          </TooltipWrapper>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
    );
  }

  if (field.name === "createdBy" || field.name === "updatedBy") {
    const users: any[] = relationOptions[field.name] ?? [];
    const matchedUser = users.find(
      (u) => u?.id?.toString() === value?.toString()
    );
    const displayText = matchedUser?.email ?? String(value ?? "—");

    return (
      <TableCell>
        <TruncatedText content={displayText} bold={field.bold} />
      </TableCell>
    );
  }

  if (field.type === "relation" && field.relation) {
    const options: any[] = relationOptions[field.name] ?? [];
    const { valueField, labelField, multiple } = field.relation;

    if (multiple && Array.isArray(value)) {
      const matched = value
        .map((v: any) =>
          options.find((opt) => opt[valueField]?.toString() === v?.toString())
        )
        .filter(Boolean);
      return (
        <TableCell>
          {matched.length > 0 ? (
            field.relation.showAllInTable ? (
              <BadgeList items={matched} labelField={labelField} valueField={valueField} />
            ) : (
              <OverflowBadges
                items={matched}
                labelField={labelField}
                valueField={valueField}
              />
            )
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </TableCell>
      );
    }

    const matched = options.find(
      (opt) => opt[valueField]?.toString() === value?.toString()
    );
    const displayText = matched ? matched[labelField] : (value ?? "—");
    return (
      <TableCell>
        <TruncatedText content={String(displayText)} bold={field.bold} />
      </TableCell>
    );
  }

  // Handle arrays (like question options)
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return (
        <TableCell>
          <span className="text-muted-foreground">—</span>
        </TableCell>
      );
    }

    // Check if it's an array of objects (like question options)
    const firstItem = value[0];
    if (typeof firstItem === "object" && firstItem !== null) {
      // For question options, show count with tooltip of contents
      if ("content" in firstItem) {
        const optionsText = value
          .map((opt: any, idx: number) =>
            `${String.fromCharCode(65 + idx)}. ${opt.content}${opt.correct ? " ✓" : ""}`
          )
          .join("\n");

        return (
          <TableCell>
            <TooltipWrapper content={optionsText}>
              <span className="text-muted-foreground cursor-help">
                {value.length} option{value.length !== 1 ? "s" : ""}
              </span>
            </TooltipWrapper>
          </TableCell>
        );
      }
    }

    // Array of primitives
    return (
      <TableCell>
        <TruncatedText content={value.join(", ")} bold={field.bold} />
      </TableCell>
    );
  }

  // Select / Status field rendering with badges
  if ((field.type === "select" || field.options) && value !== undefined && value !== null && value !== "") {
    const matchedOption = field.options?.find(
      (opt) => String(opt.value) === String(value)
    );
    const label = matchedOption ? matchedOption.label : String(value);

    if (field.name.toLowerCase().includes("status")) {
      const valStr = String(value).toUpperCase();
      let badgeClass = "bg-primary/10 text-primary border-primary/20";
      if (valStr === "ACTIVE" || valStr.includes("ĐANG HỌC")) {
        badgeClass = "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
      } else if (valStr === "DEFERRED" || valStr.includes("BẢO LƯU")) {
        badgeClass = "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30";
      } else if (valStr === "PASSED" || valStr.includes("TỐT NGHIỆP")) {
        badgeClass = "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30";
      } else if (valStr === "DROPPED_OUT" || valStr === "FAILED" || valStr.includes("THÔI HỌC") || valStr.includes("KHÔNG ĐẠT")) {
        badgeClass = "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30";
      }

      return (
        <TableCell>
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${badgeClass}`}>
            {label}
          </span>
        </TableCell>
      );
    }

    return (
      <TableCell>
        <TruncatedText content={label} bold={field.bold} />
      </TableCell>
    );
  }

  const displayValue = value ?? "—";
  const displayStr =
    field.type === "date" && value
      ? formatDateValue(value, dateFormat)
      : String(displayValue);

  return (
    <TableCell>
      <TruncatedText content={displayStr} bold={field.bold} />
    </TableCell>
  );
}
