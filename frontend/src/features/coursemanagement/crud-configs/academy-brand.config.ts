import { userApi } from "@/features/usermanagement/api";
import { academyBrandApi } from "../api/academy-brand.api";
import {
  auditableFieldsSchema,
  type EntityConfig,
  type EntitySchema,
  type FieldSchema,
} from "@/shared/types";

const academyBrandSchema: EntitySchema = {
  entityName: "academy_brand",
  idField: "id",
  fields: [
    {
      name: "code",
      label: "Brand Code",
      type: "text",
      sortable: true,
      bold: true,
      filterable: true,
      filterType: "text",
    },
    {
      name: "name",
      label: "Brand Name",
      type: "text",
      sortable: true,
      bold: true,
      filterable: true,
      filterType: "text",
    },
    ...(auditableFieldsSchema as FieldSchema[]),
  ],
};

export const entityConfig: EntityConfig = {
  name: "Academy Brand",
  path: "/academy-brand",
  api: academyBrandApi,
  auditUserApi: userApi,
  schema: academyBrandSchema,
  defaultSort: [{ field: "code", direction: "asc" }],
};
