import { validateForm, focusFirstError, type FieldErrors } from "@/shared/validation/form-validation";
import { FormValidationSummary } from "@/shared/validation/FormValidationSummary";
import "@/shared/components/form/form-layout.css";
import { Button } from "@/shared/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, } from "@/shared/components/ui/sheet";
import { cn } from "@/shared/lib/utils";
import type { FieldSchema } from "@/shared/types";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FormFieldRenderer } from "./FormFieldRenderer";

const EMPTY_FIELD_ERRORS: FieldErrors = {};

type SectionField = {
  name: string;
  fullWidth?: boolean;
};

type FormSection = {
  title: string;
  description?: string;
  fields: SectionField[];
};

type FormLayout = {
  description: string;
  maxWidthClass: string;
  sections: FormSection[];
};

const sideMenuFormLayouts: Record<string, FormLayout> = {
  module: {
    description: "Configure menu structure, navigation route, and access control.",
    maxWidthClass: "sm:max-w-2xl",
    sections: [
      {
        title: "Basic Information",
        description: "Core details for this menu entry.",
        fields: [
          { name: "title" },
          { name: "moduleGroupId" },
        ],
      },
      {
        title: "Navigation And Access",
        description: "Define route and required permission to display this menu.",
        fields: [
          { name: "url" },
          { name: "requiredPermissionCode" },
        ],
      },
      {
        title: "Display Settings",
        description: "Control icon, order, and active status in sidebar.",
        fields: [
          { name: "icon" },
          { name: "displayOrder" },
          { name: "isActive", fullWidth: true },
        ],
      },
    ],
  },
  "module-group": {
    description: "Organize sidebar groups with clear naming and display order.",
    maxWidthClass: "sm:max-w-2xl",
    sections: [
      {
        title: "Group Information",
        description: "Main info shown in sidebar grouping.",
        fields: [
          { name: "name" },
          { name: "displayOrder" },
          { name: "description", fullWidth: true },
        ],
      },
      {
        title: "Visibility",
        description: "Enable or disable this group in navigation.",
        fields: [{ name: "isActive", fullWidth: true }],
      },
    ],
  },
};

interface FormModalProps {
  appearance?: "default" | "management";
  open: boolean;
  onClose: (open: boolean) => void;
  schema: any;
  onSubmit: (data: any) => void;
  initial?: any;
  prefill?: Record<string, unknown> | null;
  prefilledFields?: string[];
  title?: string;
  isSubmitting?: boolean;
  relationOptions?: Record<string, any[]>;
  fieldErrors?: Record<string, string[]>;
}

export function FormModal({
  appearance = "default",
  open,
  onClose,
  schema,
  onSubmit,
  initial,
  prefill,
  prefilledFields,
  title = "Form",
  isSubmitting = false,
  relationOptions = {},
  fieldErrors = EMPTY_FIELD_ERRORS,
}: FormModalProps) {
  const createPrefill = initial ? null : prefill;
  const rootRef = useRef<HTMLDivElement>(null);
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const [edited, setEdited] = useState<Set<string>>(new Set());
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

  useEffect(() => { setEdited(new Set()); if (Object.keys(fieldErrors).length) requestAnimationFrame(() => focusFirstError(rootRef.current, fieldErrors)); }, [fieldErrors]);
  useEffect(() => { setClientErrors({}); setEdited(new Set()); }, [open, initial, createPrefill]);
  const visibleErrors: FieldErrors = { ...Object.fromEntries(Object.entries(fieldErrors).filter(([name]) => !edited.has(name))), ...clientErrors };
  const [form, setForm] = useState<Record<string, any>>({});

  const fields: FieldSchema[] = schema.fields;
  const editableFields = useMemo(() => fields.filter(
    (field) => field.editable !== false && field.type !== "dynamic" && !field.dynamicChild
  ), [fields]);
  const activeLayout = sideMenuFormLayouts[schema.entityName as string];
  const editableFieldMap = new Map(
    editableFields.map((field) => [field.name, field])
  );

  useEffect(() => {
    if (!open) return;

    if (initial) {
      const next: Record<string, any> = {};

      editableFields.forEach((field) => {
        if (initial[field.name] !== undefined) {
          next[field.name] = initial[field.name];
          return;
        }

        if (field.type === "boolean") next[field.name] = false;
        else if (field.type === "relation" && field.relation?.multiple)
          next[field.name] = [];
        else if (field.type === "number") next[field.name] = "";
        else next[field.name] = "";
      });

      setForm(next);
    } else {
      const defaults: Record<string, unknown> = {};
      editableFields.forEach((f) => {
        const value = createPrefill && Object.hasOwn(createPrefill, f.name) ? createPrefill[f.name] : undefined;
        if (value !== undefined) defaults[f.name] = value;
        else if (f.defaultValue !== undefined) defaults[f.name] = f.defaultValue;
        else if (f.type === "boolean") defaults[f.name] = false;
        else if (f.type === "relation" && f.relation?.multiple)
          defaults[f.name] = [];
        else if (f.type === "number") defaults[f.name] = "";
        else defaults[f.name] = "";
      });
      setForm(defaults);
    }
  }, [open, initial, schema, editableFields, createPrefill]);

  const updateField = (name: string, value: any) => {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      editableFields.forEach((field) => {
        if (field.optionsDependsOn === name && field.name !== name) next[field.name] = "";
      });
      return next;
    });
    setEdited((prev) => new Set([...prev, name]));
    if (clientErrors[name]) {
      setClientErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const hasError = (fieldName: string) => !!visibleErrors[fieldName]?.length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const validationRules: Record<string, any> = {};
    schema.fields.forEach((field: FieldSchema) => {
      if (field.validation) {
        validationRules[field.name] = field.validation;
      }
    });

    const errors = validateForm(form, validationRules);

    if (Object.keys(errors).length > 0) {
      setClientErrors(errors);
      setEdited(new Set());
      focusFirstError(rootRef.current, errors);
      return;
    }

    setClientErrors({});
    onSubmit(form);
  };

  const hideFieldErrorText = Boolean(schema.hideFieldErrorText || schema.entityName === "enrollment");

  const renderField = (field: FieldSchema) => {
    const renderedField = (
      <FormFieldRenderer
        key={field.name}
        field={field}
        value={form[field.name]}
        errorClass={
          hasError(field.name)
            ? "border-destructive focus-visible:ring-destructive"
            : ""
        }
        fieldErrors={hideFieldErrorText ? undefined : visibleErrors[field.name]}
        relationOptions={relationOptions}
        formValues={form}
        currentEntityId={initial?.id}
        onChange={updateField}
      />
    );

    if (createPrefill?.[field.name] === undefined || !prefilledFields?.includes(field.name)) return renderedField;

    return (
      <div key={field.name} data-copilot-prefilled="true" className="ring-2 ring-primary/40 rounded-md p-1">
        {renderedField}
      </div>
    );
  };

  const configuredFieldNames = new Set(
    activeLayout?.sections.flatMap((section) =>
      section.fields.map((field) => field.name)
    ) ?? []
  );

  const remainingFields = editableFields.filter(
    (field) => !configuredFieldNames.has(field.name)
  );

  const resolvedTitle =
    activeLayout && (title === "Create" || title === "Edit")
      ? `${title} ${schema.entityName === "module" ? "Menu Item" : "Menu Group"}`
      : appearance === "management" && (title === "Create" || title === "Edit")
        ? `${title} ${String(schema.entityName).replace(/[-_]/g, " ").replace(/\b\w/g, letter => letter.toUpperCase())}`
        : title;

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent
        ref={rootRef}
        side="right"
        style={customWidth ? { maxWidth: `${customWidth}px`, width: "100%" } : undefined}
        className={cn(
          "w-full transition-[max-width,width] duration-300 ease-in-out flex flex-col p-0 gap-0",
          !customWidth &&
            (isExpanded
              ? "sm:max-w-4xl md:max-w-5xl lg:max-w-6xl xl:max-w-[88vw]"
              : (activeLayout?.maxWidthClass ?? "sm:max-w-xl")),
          appearance === "management" ? "um-form um-form-sheet" : ""
        )}
      >
        {/* Left-edge Arrow Pull Tab / Handle */}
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
            <div>
              <SheetTitle className="text-base font-semibold">{resolvedTitle}</SheetTitle>
              {activeLayout?.description ? (
                <SheetDescription>{activeLayout.description}</SheetDescription>
              ) : null}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleToggleExpand}
              className="h-7 gap-1.5 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground border-border shrink-0"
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

        <div className={`grid content-start auto-rows-min flex-1 gap-4 overflow-y-auto px-5 py-4 ${appearance === "management" ? "um-sheet-body" : ""}`}>
          <FormValidationSummary errors={visibleErrors} />
          {activeLayout ? (
            <>
              {activeLayout.sections.map((section) => {
                const sectionFields = section.fields
                  .map((item) => ({
                    ...item,
                    schema: editableFieldMap.get(item.name),
                  }))
                  .filter((item) => !!item.schema);

                if (!sectionFields.length) {
                  return null;
                }

                return (
                  <section
                    key={section.title}
                    className="grid gap-3 rounded-lg border border-border/80 bg-muted/20 p-3.5"
                  >
                    <div>
                      <h4 className="text-sm font-semibold">{section.title}</h4>
                      {section.description ? (
                        <p className="text-xs text-muted-foreground">
                          {section.description}
                        </p>
                      ) : null}
                    </div>

                    <div className={cn("grid gap-3", isExpanded ? "sm:grid-cols-2" : "grid-cols-1")}>
                      {sectionFields.map((field) => renderField(field.schema!))}
                    </div>
                  </section>
                );
              })}

              {remainingFields.length > 0 ? (
                <section className="grid gap-3 rounded-lg border border-border/80 bg-muted/20 p-3.5">
                  <div>
                    <h4 className="text-sm font-semibold">Other Settings</h4>
                  </div>
                  <div className={cn("grid gap-3", isExpanded ? "sm:grid-cols-2" : "grid-cols-1")}>
                    {remainingFields.map((field) => renderField(field))}
                  </div>
                </section>
              ) : null}
            </>
          ) : (
            <div className={cn("grid gap-3", isExpanded ? "sm:grid-cols-2 gap-x-6" : "grid-cols-1")}>
              {editableFields.map((field) => renderField(field))}
            </div>
          )}
        </div>

        <SheetFooter className="border-t px-5 py-3 sm:flex-row sm:justify-end gap-2 bg-background">
          <Button
            variant="outline"
            onClick={() => onClose(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
