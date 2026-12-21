import { expect, it } from "vitest";
import type { EntitySchema, FieldSchema } from "@/shared/types/common/datatable";
import { entityConfig } from "@/features/usermanagement/crud-configs/skill.config";
import { buildVoiceFieldsFromSchema } from "./schema-voice-fields.utils";
const field = (name: string, type: FieldSchema["type"] = "text", extra: Partial<FieldSchema> = {}): FieldSchema => ({ name, label: name, type, voice: true, ...extra });
it("maps only opt-in editable visible supported fields with prompts and constraints", () => {
  const schema: EntitySchema = { entityName: "skill", idField: "id", fields: [field("code", "text", { voice: false }), field("name", "text", { validation: { required: true, maxLength: 100 } }), field("description", "textarea", { voice: { prompt: "Describe skill" } }), field("hidden", "text", { visible: false }), field("locked", "text", { editable: false }), field("password", "password"), field("dynamic", "dynamic"), field("child", "text", { dynamicChild: { parentField: "x", sourceKey: "y" } }), field("status", "select", { options: [{ value: "A", label: "Active" }, { value: "D", label: "Disabled", disabled: true }] })] };
  const fields = buildVoiceFieldsFromSchema(schema);
  expect(fields.map(({ name, inputKind }) => [name, inputKind])).toEqual([["name", "short-text"], ["description", "long-text"], ["status", "enum"]]);
  expect(fields[0]).toMatchObject({ prompt: "Enter name", defaultMergeMode: "replace", required: true, maxLength: 100 });
  expect(fields[1]).toMatchObject({ prompt: "Describe skill", defaultMergeMode: "append" });
  expect(fields[2].options).toEqual([{ id: "A", label: "Active" }]);
});
it("uses only authoritative supplied relation catalogs and configured keys", () => {
  const schema: EntitySchema = { entityName: "skill", idField: "id", fields: [field("categoryId", "relation", { relation: { api: {}, valueField: "key", labelField: "title" } }), field("tags", "relation", { relation: { api: {}, valueField: "id", labelField: "name", multiple: true } })] };
  expect(buildVoiceFieldsFromSchema(schema, { categoryId: [{ key: 7, title: "Java" }, { key: {}, title: "Invalid" }], tags: [{ id: "a", name: "Backend" }] }).map(({ inputKind, options }) => ({ inputKind, options }))).toEqual([{ inputKind: "enum", options: [{ id: 7, label: "Java" }] }, { inputKind: "multi-catalog", options: [{ id: "a", label: "Backend" }] }]);
  expect(buildVoiceFieldsFromSchema(schema)).toEqual([]);
});

it("proves reuse on the real Skill schema without adding nonexistent description data", () => {
  expect(buildVoiceFieldsFromSchema(entityConfig.schema).map(field => field.name)).toEqual(["code", "name"]);
});
