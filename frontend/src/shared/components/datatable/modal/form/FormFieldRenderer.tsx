import { iconMap } from "@/shared/components/datatable/iconMap";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, } from "@/shared/components/ui/select";
import { Switch } from "@/shared/components/ui/switch";
import { Textarea } from "@/shared/components/ui/textarea";
import type { FieldSchema } from "@/shared/types";
import { buildTreeHierarchy, formatTreeOptionLabel, getDescendantIds, isHierarchicalData, } from "@/shared/utils/tree.utils";
import { FieldError } from "./FieldError";
import { MultiRelationSelect } from "./MultiRelationSelect";

interface FormFieldRendererProps {
  field: FieldSchema;
  value: any;
  errorClass: string;
  fieldErrors?: string[];
  relationOptions?: Record<string, any[]>;
  currentEntityId?: string | number;
  formValues?: Readonly<Record<string, unknown>>;
  onChange: (name: string, value: any) => void;
}

/**
 * Render input phù hợp cho từng loại field trong form.
 */
export function FormFieldRenderer({
  field,
  value,
  errorClass,
  fieldErrors,
  relationOptions = {},
  currentEntityId,
  formValues = {},
  onChange,
}: FormFieldRendererProps) {
  const disabled = field.editable === false || (field.readOnlyOnEdit === true && currentEntityId != null);
  const accessibility = { name: field.name, "aria-invalid": !!fieldErrors?.length, "aria-describedby": fieldErrors?.length ? `${field.name}-error` : undefined };
  const constraints = field.validation ? { required: field.validation.required, maxLength: field.validation.maxLength, minLength: field.validation.minLength, min: field.validation.min, max: field.validation.max } : {};
  switch (field.type) {
    case "boolean":
      return (
        <div data-form-boolean className="flex items-center justify-between gap-4 py-1">
          <Label htmlFor={field.name} className="flex-1">
            {field.label}
          </Label>
          <Switch {...accessibility}
            id={field.name}
            checked={!!value}
            disabled={disabled}
            onCheckedChange={(checked) => onChange(field.name, checked)}
          />
        </div>
      );

    case "dynamic":
      return null;

    case "icon":
    case "select": {
      const isIconField = field.type === "icon" || field.name === "icon";
      const allOptions = field.options || [];
      const parentValue = field.optionsDependsOn ? formValues[field.optionsDependsOn] : undefined;
      const options = field.optionsDependsOn
        ? allOptions.filter((option) => option.parentValue === parentValue)
        : allOptions;
      const selectedOption = options.find(
        (opt) => opt.value?.toString() === value?.toString()
      );

      const selectedIconKey = selectedOption?.value?.toString();
      const SelectedIcon =
        isIconField && selectedIconKey && selectedIconKey in iconMap
          ? iconMap[selectedIconKey as keyof typeof iconMap]
          : null;

      return (
        <div className="grid gap-2">
          <Label htmlFor={field.name}>{field.label}</Label>
          <Select
            disabled={disabled}
            value={value?.toString() || ""}
            onValueChange={(val) => onChange(field.name, val)}
          >
            <SelectTrigger {...accessibility} data-field-name={field.name} aria-required={field.validation?.required} id={field.name} className={errorClass}>
              <SelectValue
                placeholder={`Select ${field.label.toLowerCase()}...`}
              >
                {selectedOption ? (
                  <div className="flex items-center gap-2">
                    {SelectedIcon ? <SelectedIcon className="h-4 w-4" /> : null}
                    <span>{selectedOption.label}</span>
                  </div>
                ) : null}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {options.map((opt) => {
                const optionIconKey = opt.value?.toString();
                const OptionIcon =
                  isIconField && optionIconKey && optionIconKey in iconMap
                    ? iconMap[optionIconKey as keyof typeof iconMap]
                    : null;

                return (
                  <SelectItem key={opt.value} value={opt.value?.toString()} disabled={opt.disabled}>
                    <div className="flex items-center gap-2">
                      {OptionIcon ? <OptionIcon className="h-4 w-4" /> : null}
                      <span>{opt.label}</span>
                    </div>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          <FieldError id={`${field.name}-error`} errors={fieldErrors} />
        </div>
      );
    }

    case "relation": {
      const rel = field.relation;
      if (!rel) return null;
      const items: any[] = relationOptions[field.name] ?? [];

      // Multiple select with checkboxes
      if (rel.multiple) {
        return (
          <MultiRelationSelect
            field={field}
            rel={rel}
            items={items}
            value={value}
            errorClass={errorClass}
            onChange={(val) => onChange(field.name, val)}
            fieldErrors={fieldErrors}
          />
        );
      }

      // Single select
      const isHierarchical = isHierarchicalData(items);
      const isParentField = field.name.toLowerCase().includes("parent");
      const allowRoot = rel.allowRoot !== false;

      let displayOptions: Array<{ value: string; label: string; disabled?: boolean }> = [];
      if (isHierarchical) {
        const { flattenedNodes, nodeMap } = buildTreeHierarchy(items, rel.valueField, rel.labelField);
        const cyclicIds = currentEntityId ? getDescendantIds(currentEntityId, nodeMap) : new Set<string>();
        if (currentEntityId) cyclicIds.add(String(currentEntityId));

        displayOptions = flattenedNodes.map((node) => ({
          value: String(node.id),
          label: formatTreeOptionLabel(node.label, node.depth),
          disabled: cyclicIds.has(String(node.id)),
        }));
      } else {
        displayOptions = items.map((item) => ({
          value: item[rel.valueField]?.toString(),
          label: item[rel.labelField],
        }));
      }

      const selectValue =
        value == null || value === ""
          ? isParentField && allowRoot
            ? "__none__"
            : ""
          : String(value);

      return (
        <div className="grid gap-2">
          <Label htmlFor={field.name}>{field.label}</Label>
          <Select
            value={selectValue}
            onValueChange={(val) =>
              onChange(field.name, val === "__none__" ? null : val)
            }
          >
            <SelectTrigger {...accessibility} data-field-name={field.name} aria-required={field.validation?.required} id={field.name} className={errorClass}>
              <SelectValue
                placeholder={`Select ${field.label.toLowerCase()}...`}
              />
            </SelectTrigger>
            <SelectContent>
              {isParentField && allowRoot && (
                <SelectItem value="__none__">
                  -- None (top-level department) --
                </SelectItem>
              )}
              {displayOptions.map((opt) => (
                <SelectItem
                  key={opt.value}
                  value={opt.value}
                  disabled={opt.disabled}
                >
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError id={`${field.name}-error`} errors={fieldErrors} />
        </div>
      );
    }

    case "number":
      return (
        <div className="grid gap-2">
          <Label htmlFor={field.name}>{field.label}</Label>
          <Input {...accessibility} {...constraints}
            id={field.name}
            type="number"
            disabled={disabled}
            className={errorClass}
            value={value ?? ""}
            onChange={(e) =>
              onChange(
                field.name,
                e.target.value === "" ? "" : Number(e.target.value)
              )
            }
            placeholder={`Enter ${field.label.toLowerCase()}...`}
          />
          <FieldError id={`${field.name}-error`} errors={fieldErrors} />
        </div>
      );

    case "date":
      return (
        <div className="grid gap-2">
          <Label htmlFor={field.name}>{field.label}</Label>
          <Input {...accessibility} {...constraints}
            id={field.name}
            type="date"
            disabled={disabled}
            className={errorClass}
            value={value || ""}
            onChange={(e) => onChange(field.name, e.target.value)}
          />
          <FieldError id={`${field.name}-error`} errors={fieldErrors} />
        </div>
      );

    case "password":
      return (
        <div className="grid gap-2">
          <Label htmlFor={field.name}>{field.label}</Label>
          <Input {...accessibility} {...constraints}
            id={field.name}
            disabled={disabled}
            type="password"
            className={errorClass}
            value={value || ""}
            onChange={(e) => onChange(field.name, e.target.value)}
            placeholder={`Enter ${field.label.toLowerCase()}...`}
            autoComplete="new-password"
          />
          <FieldError id={`${field.name}-error`} errors={fieldErrors} />
        </div>
      );

    case "textarea":
      return (
        <div className="grid gap-2">
          <Label htmlFor={field.name}>{field.label}</Label>
          <Textarea {...accessibility} {...constraints}
            id={field.name}
            disabled={disabled}
            className={errorClass}
            value={value || ""}
            onChange={(e) => onChange(field.name, e.target.value)}
            placeholder={`Enter ${field.label.toLowerCase()}...`}
            rows={4}
          />
          <FieldError id={`${field.name}-error`} errors={fieldErrors} />
        </div>
      );

    case "text":
    default:
      return (
        <div className="grid gap-2">
          <Label htmlFor={field.name}>{field.label}</Label>
          <Input {...accessibility} {...constraints}
            id={field.name}
            disabled={disabled}
            className={errorClass}
            value={value || ""}
            onChange={(e) => onChange(field.name, e.target.value)}
            placeholder={`Enter ${field.label.toLowerCase()}...`}
          />
          <FieldError id={`${field.name}-error`} errors={fieldErrors} />
        </div>
      );
  }
}
