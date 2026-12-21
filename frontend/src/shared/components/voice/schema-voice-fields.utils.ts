import type { EntitySchema, FieldSchema } from "@/shared/types/common/datatable";
import type { VoiceCatalogOption, VoiceFieldKind, VoiceFieldSpec } from "./voice-field.types";

function option(id: unknown, label: unknown): VoiceCatalogOption[] {
  return (typeof id === "string" || typeof id === "number") && typeof label === "string" && !!label.trim()
    ? [{ id, label }] : [];
}

/** Only explicit form opt-ins and caller-supplied catalogs are eligible; never loads data. */
export function buildVoiceFieldsFromSchema(
  schema: EntitySchema,
  relationOptions: Record<string, Array<Record<string, unknown>>> = {},
): VoiceFieldSpec[] {
  return schema.fields.flatMap((field: FieldSchema): VoiceFieldSpec[] => {
    if (!field.voice || field.editable === false || field.visible === false || field.hidden || field.dynamicChild) return [];
    let inputKind: VoiceFieldKind;
    let options: VoiceCatalogOption[] | undefined;
    switch (field.type) {
      case "text": inputKind = "short-text"; break;
      case "textarea": inputKind = "long-text"; break;
      case "date": inputKind = "date"; break;
      case "number": inputKind = "number"; break;
      case "select":
        // Dependent choices require current form context, which this adapter does not receive.
        if (field.optionsDependsOn) return [];
        inputKind = "enum";
        options = field.options?.filter(item => !item.disabled).flatMap(item => option(item.value, item.label)) ?? [];
        break;
      case "relation": {
        const relation = field.relation;
        if (!relation) return [];
        inputKind = relation.multiple ? "multi-catalog" : "enum";
        options = (relationOptions[field.name] ?? []).flatMap(item => option(item[relation.valueField], item[relation.labelField]));
        break;
      }
      default: return [];
    }
    if (options && !options.length) return [];
    return [{
      name: field.name,
      label: field.label,
      prompt: typeof field.voice === "object" && field.voice.prompt ? field.voice.prompt : `Enter ${field.label}`,
      inputKind,
      defaultMergeMode: inputKind === "long-text" ? "append" : "replace",
      ...(field.validation?.required !== undefined ? { required: field.validation.required } : {}),
      ...(field.validation?.maxLength !== undefined ? { maxLength: field.validation.maxLength } : {}),
      ...(field.validation?.min !== undefined ? { min: field.validation.min } : {}),
      ...(field.validation?.max !== undefined ? { max: field.validation.max } : {}),
      ...(field.validation?.integer !== undefined ? { integer: field.validation.integer } : {}),
      ...(options ? { options } : {}),
    }];
  });
}
