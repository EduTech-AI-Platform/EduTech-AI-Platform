import type { EntityConfig, EntitySchema } from "@/shared/types";
import { deliveryTypeApi } from "../api/delivery-type.api";
import { DeliveryTypeCreatePage } from "../pages/delivery-type/DeliveryTypeCreatePage";
import { DeliveryTypeDetailPage } from "../pages/delivery-type/DeliveryTypeDetailPage";
import { DeliveryTypeEditPage } from "../pages/delivery-type/DeliveryTypeEditPage";

const deliveryTypeSchema: EntitySchema = {
  entityName: "delivery_type",
  idField: "id",
  fields: [
    {
      name: "code",
      label: "Code",
      type: "text",
      sortable: true,
      bold: true,
      editable: false,
      filterable: true,
      filterType: "text",
    },
    {
      name: "name",
      label: "Name",
      type: "text",
      sortable: true,
      bold: true,
      editable: false,
    },
    {
      name: "description",
      label: "Description",
      type: "textarea",
      width: 280,
      expandable: true,
      editable: false,
    },
    {
      name: "isActive",
      label: "Status",
      type: "boolean",
      editable: false,
      filterable: true,
      filterType: "boolean",
      booleanLabels: {
        true: "Active",
        false: "Inactive",
        trueColor: "bg-emerald-100 text-emerald-700",
        falseColor: "bg-rose-100 text-rose-700",
      },
    },
  ],
};

export const entityConfig: EntityConfig = {
  name: "Delivery Type",
  path: "/delivery-types",
  api: deliveryTypeApi,
  schema: deliveryTypeSchema,
  actionPages: {
    create: { path: "/delivery-types/create", component: DeliveryTypeCreatePage },
    edit: { path: "/delivery-types/:id/edit", component: DeliveryTypeEditPage },
    detail: { path: "/delivery-types/:id/detail", component: DeliveryTypeDetailPage },
  },
};
